import { clean } from "./clean.js"
import { BANDS, FLAG_INFO, SAMPLES } from "./content.js"
import { COPY } from "./copy.js"
import { looksLikeJobSeeker, TEMPLATE } from "./jobs-check.js"
import { WordPiece } from "./wordpiece.js"

const MODEL_VERSION = "__MODEL_VERSION__" // replaced at build time
const $ = (s) => document.querySelector(s)
const params = new URLSearchParams(location.search)
const ON_JOBS = /^\/jobs(\/|$)/.test(location.pathname) // /jobs = this page, pre-filled for job seekers
const DRAFT_KEY = "vibe-jobs-draft" // job posts stay on this device, never in the URL

// The most memory the model may grow to, in 64 KiB pages: 256 MB, then 192 MB.
// The runtime's own 4 GB ceiling is refused on some iPhones ("Out of memory").
// The heaviest check uses about 144 MB.
const MEMORY_PAGES = [4096, 3072]
let ort = null
let starts = 0

const state = {
  session: null,
  tok: null,
  cfg: null,
  view: params.get("view") || "vibe",
  exemplars: [],
  job: ON_JOBS,
  coach: null,
}

// ---------- loading ----------
async function fetchCached(url, onProgress) {
  const cache = "caches" in self ? await caches.open(`vibe-${MODEL_VERSION}`) : null
  if (cache) {
    const hit = await cache.match(url)
    if (hit) return hit.arrayBuffer()
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const total = Number(res.headers.get("content-length")) || 0
  const reader = res.body.getReader()
  const chunks = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    onProgress?.(got, total)
  }
  const buf = new Uint8Array(got)
  let o = 0
  for (const c of chunks) {
    buf.set(c, o)
    o += c.length
  }
  if (cache)
    cache
      .put(
        url,
        new Response(buf, { headers: { "content-type": "application/octet-stream" } }),
      )
      .catch(() => {})
  return buf.buffer
}

async function startSession(model) {
  let failure
  for (const pages of MEMORY_PAGES) {
    try {
      globalThis.ortMaxPages = pages
      // The runtime remembers a failed start, so each new try imports a fresh copy.
      ort = await import(`/ort/ort.wasm.min.mjs${starts++ ? `?start=${starts}` : ""}`)
      ort.env.wasm.wasmPaths = {
        mjs: "/ort/__ORT_LOADER__",
        wasm: "/ort/ort-wasm-simd-threaded.wasm",
      }
      ort.env.wasm.numThreads = 1
      state.session = await ort.InferenceSession.create(model, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      })
      await run(["warm up"])
      return
    } catch (e) {
      state.session = null
      failure = e
    }
  }
  throw failure
}

function start() {
  load()
    .then(update)
    .catch((e) => {
      const status = $("#status")
      status.textContent = `Couldn't load the model (${e.message}). `
      const retry = document.createElement("button")
      retry.type = "button"
      retry.className = "link"
      retry.textContent = "Try again"
      retry.addEventListener("click", () => {
        status.textContent = "Loading the vibe model…"
        start()
      })
      status.append(retry)
    })
}

async function load() {
  const status = $("#status")
  const [cfg, vocab] = await Promise.all([
    fetch(`/model/config.json?v=${MODEL_VERSION}`).then((r) => r.json()),
    fetch(`/model/vocab.txt?v=${MODEL_VERSION}`).then((r) => r.text()),
  ])
  state.cfg = cfg
  state.tok = new WordPiece(vocab, cfg.max_len)
  const model = await fetchCached(`/model/vibe.int8.onnx?v=${MODEL_VERSION}`, (got, total) => {
    const mb = (got / 1e6).toFixed(1)
    status.textContent = total
      ? `Loading the vibe model… ${Math.round((got / total) * 100)}%`
      : `Loading the vibe model… ${mb} MB`
  })
  status.textContent = "Warming up…"
  await startSession(model)
  status.textContent = ""
  document.body.classList.add("ready")
  fetch("/exemplars.json")
    .then((r) => (r.ok ? r.json() : []))
    .then((x) => (state.exemplars = x))
    .catch(() => {})
}

// ---------- inference ----------

async function run(texts) {
  const enc = texts.map((t) => state.tok.encode(clean(t)))
  const T = Math.max(...enc.map((e) => e.length))
  const ids = new BigInt64Array(enc.length * T)
  const mask = new BigInt64Array(enc.length * T)
  enc.forEach((e, i) => {
    e.forEach((id, j) => {
      ids[i * T + j] = BigInt(id)
      mask[i * T + j] = 1n
    })
  })
  const out = await state.session.run({
    input_ids: new ort.Tensor("int64", ids, [enc.length, T]),
    attention_mask: new ort.Tensor("int64", mask, [enc.length, T]),
  })
  const d = out.scores.data
  const k = 1 + state.cfg.flags.length
  return texts.map((_, i) => {
    const row = Array.from(d.slice(i * k, (i + 1) * k))
    const cal = state.cfg.calibration
    if (cal) {
      // same 2-parameter calibration as train/calibrate.py
      const p = Math.min(Math.max(row[0], 1e-4), 1 - 1e-4)
      row[0] = 1 / (1 + Math.exp(-(cal.a * Math.log(p / (1 - p)) + cal.b)))
    }
    const flags = {}
    state.cfg.flags.forEach((f, j) => {
      flags[f] = row[j + 1]
    })
    return { vibe: row[0], flags }
  })
}

function sentences(text) {
  const parts = text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [text]
  return parts.map((s) => s.trim()).filter((s) => s.length > 2)
}

// A "line to fix" must be a real sentence: at least four words once emoji
// codes, emoji and links are set aside. An emoji is never the problem.
const wordCount = (s) =>
  s
    .replace(/:[a-z0-9_+-]+:/gi, " ")
    .replace(/https?:\/\/\S+|<[^>]+>/g, " ")
    .replace(/[^\p{L}\p{N}'’ ]/gu, " ")
    .split(/\s+/)
    .filter(Boolean).length

async function analyze(text) {
  const sents = sentences(text)
  const variants = [text]
  if (sents.length > 1 && sents.length <= 12)
    for (const s of sents) variants.push(text.replace(s, " ").trim())
  const t0 = performance.now()
  const res = await run(variants)
  const ms = performance.now() - t0
  const main = res[0]
  let drag = null
  res.slice(1).forEach((r, i) => {
    const gain = r.vibe - main.vibe
    if (gain >= 0.08 && wordCount(sents[i]) >= 4 && (!drag || gain > drag.gain))
      drag = { sentence: sents[i], gain }
  })
  // Only point at a line when the post actually needs work.
  if (main.vibe >= 0.7) drag = null
  return { ...main, drag, ms }
}

// ---------- rendering ----------
const band = (v) => BANDS.find((b) => v >= b.min)
const pct = (v) => Math.round(v * 100)
const THRESH = 0.5

function topFlags(flags, vibe = 1) {
  const sorted = Object.entries(flags).sort((a, b) => b[1] - a[1])
  const strong = sorted.filter(([, p]) => p >= THRESH)
  // A low score with no confident flag: still show the likeliest reasons.
  if (!strong.length && vibe < 0.55) return sorted.filter(([, p]) => p >= 0.2).slice(0, 2)
  return strong
}

// The verdict is the band label alone; reasons sit in the rows below.
const headline = (r) => band(r.vibe).vibe

function renderScore(r) {
  const b = band(r.vibe)
  const p = pct(r.vibe)
  const el = $("#score")
  el.dataset.tone = b.tone
  const views = {
    vibe: `<div class="big">${b.emoji}</div><div class="num">${p}<small>/100</small></div>`,
    grade: `<div class="big grade">${b.grade}</div><div class="num">${p}<small>/100</small></div>`,
    fresh: `<div class="big">${b.freshEmoji}</div><div class="num">${p}%<small> fresh</small></div>`,
    meter: `<div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><div class="fill" style="--p:${p}%"></div><div class="tick" style="--p:${p}%"></div></div><div class="num">${p}<small>/100</small></div>`,
  }
  const label = state.view === "fresh" ? b.fresh : headline(r)
  el.innerHTML = `${views[state.view] || views.vibe}<div class="label">${label}</div>`
}

const openReasons = new Set() // keeps a reason open while the user keeps typing

function renderFlags(r) {
  const flags = topFlags(r.flags, r.vibe).slice(0, 3)
  const box = $("#reasons")
  const row = (key, title, body) =>
    `<details class="reason" data-key="${key}"${openReasons.has(key) ? " open" : ""}><summary>${title}</summary>${body}</details>`
  let html = flags
    .map(([f]) => {
      const info = FLAG_INFO[f]
      return row(
        f,
        info.label,
        `<p>${info.why}</p><p><b>Try:</b> ${info.fix}</p>${exemplarLink(f)}`,
      )
    })
    .join("")
  if (r.drag)
    html += row(
      "drag",
      COPY.drag_title,
      `<p>“${escapeHtml(r.drag.sentence)}”</p><p>${COPY.drag_body.replace("{points}", pct(r.drag.gain))}</p>`,
    )
  if (!html) html = `<p class="note">${r.vibe >= 0.7 ? COPY.no_flags_good : COPY.no_flags_low}</p>`
  box.innerHTML = html
  box.querySelectorAll("details").forEach((d) => {
    d.addEventListener("toggle", () => {
      if (d.open) openReasons.add(d.dataset.key)
      else openReasons.delete(d.dataset.key)
    })
  })
  $("#timing").textContent = `This check took ${Math.round(r.ms)} ms.`
}

function exemplarLink(flag) {
  const ex = state.exemplars.find((e) => e.fixes?.includes(flag))
  if (!ex) return ""
  return `<p><a href="${ex.permalink}" target="_blank" rel="noopener">See a real post that does this well</a> <span class="muted">(Slack members only)</span></p>`
}

function escapeHtml(s) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  )
}

// ---------- wiring ----------
let timer = null
let seq = 0
// Job mode loads the coach on demand: /jobs starts in it, and any post that
// reads like a job-seeker post switches to it.
async function syncJobMode(text) {
  state.job = ON_JOBS || (text ? state.job || looksLikeJobSeeker(text) : false)
  document.body.classList.toggle("jobs", state.job)
  $("#coach").hidden = !state.job
  $(".sub").textContent = state.job
    ? "Looking for work? Build a post people reply to."
    : "Not getting replies? See how your post reads here."
  if (!state.job) return null
  if (!state.coach) {
    state.coach = import("./jobs-coach.js?v=__MODEL_VERSION__").then((m) => {
      m.mount()
      return m
    })
  }
  const coach = await state.coach
  try {
    localStorage.setItem(DRAFT_KEY, $("#msg").value)
  } catch {}
  return coach.render()
}

async function update() {
  const text = $("#msg").value.trim()
  const result = $("#result")
  $("#hint").hidden = Boolean(text)
  grow()
  const job = await syncJobMode(text)
  // A half-filled template is not worth scoring; wait until it can be posted.
  if (!text || (job && !job.canPost)) {
    result.hidden = true
    return
  }
  if (!state.session) return
  const my = ++seq
  const r = await analyze(text)
  if (my !== seq) return
  result.hidden = false
  renderScore(r)
  renderFlags(r)
  state.last = r
}

function grow() {
  const m = $("#msg")
  m.style.height = "auto"
  m.style.height = `${Math.min(m.scrollHeight + 4, innerHeight * 0.5)}px`
}

function useSample(i) {
  const msg = $("#msg")
  msg.value = SAMPLES[i].text
  document.querySelector(".more").open = false
  scrollTo({
    top: 0,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  })
  update()
  syncUrl()
}

function setView(v) {
  state.view = v
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.view === v))
  })
  if (state.last) renderScore(state.last)
  syncUrl()
}

// The draft never goes into the address: the server, browser history and shared
// links would all see it. Old ?m= links still fill the box, then lose the text.
function syncUrl() {
  const u = new URL(location.href)
  u.searchParams.delete("m")
  if (state.view !== "vibe") u.searchParams.set("view", state.view)
  else u.searchParams.delete("view")
  history.replaceState(null, "", u)
}

function init() {
  const msg = $("#msg")
  let draft = ""
  if (ON_JOBS)
    try {
      draft = localStorage.getItem(DRAFT_KEY) || ""
    } catch {}
  msg.value = params.get("m") || (ON_JOBS ? (draft.trim() ? draft : TEMPLATE) : "")
  msg.addEventListener("input", () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      update()
      syncUrl()
    }, 120)
  })
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.addEventListener("click", () => setView(b.dataset.view))
  })
  setView(state.view)
  $("#samples").innerHTML = SAMPLES.map(
    (s, i) => `<button type="button" class="chip" data-sample="${i}">${s.label}</button>`,
  ).join("")
  document.querySelectorAll("[data-sample]").forEach((b) => {
    b.addEventListener("click", () => useSample(Number(b.dataset.sample)))
  })
  let next = 0
  $("#example").addEventListener("click", () => useSample(next++ % SAMPLES.length))
  $("#hint").hidden = Boolean(msg.value.trim())
  grow()
  $("#share").addEventListener("click", async () => {
    syncUrl()
    try {
      if (navigator.share)
        await navigator.share({ title: "Techlahoma Vibe Check", url: location.href })
      else {
        await navigator.clipboard.writeText(location.href)
        $("#share").textContent = "Link copied"
        setTimeout(() => ($("#share").textContent = "Share this page"), 1500)
      }
    } catch {}
  })
  start()
}

init()
