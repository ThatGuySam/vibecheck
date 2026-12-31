// Job-seeker coach, loaded into the main page only when a post reads like a
// "looking for work" post (or on /jobs). Plain rules, no model.
import {
  addField,
  analyzeJobPost,
  CHANNEL,
  EXAMPLE,
  OPTIONAL_LINES,
  TEMPLATE,
} from "./jobs-check.js"

const $ = (s) => document.querySelector(s)
const msg = $("#msg")

// check id -> [template label, line to add]
const LINES = {
  role: ["looking for", "Looking for: "],
  experience: ["experience", "Experience: "],
  location: ["location", "Location: "],
  work_style: ["remote", "Remote: "],
  skills: ["technologies", "Technologies: "],
  proof: ["résumé/cv", "Résumé/CV: "],
  contact: ["contact", "Contact: "],
  job_type: ["type", OPTIONAL_LINES.type],
  available: ["available", OPTIONAL_LINES.available],
  pay: ["pay or rate", OPTIONAL_LINES.pay],
}

const GROUPS = [
  ["required", "Needed before you post"],
  ["strong", "Worth fixing first"],
  ["nice", "Optional"],
]

export { TEMPLATE }

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`
const lineRe = (id) => new RegExp(`^\\s*[-*•]?\\s*${escapeRe(LINES[id][0])}:`, "im")
const hasLine = (id) => lineRe(id).test(msg.value)

// Edits go through the page's own input handler so the score, URL rules and
// saved draft all follow.
const edited = () => msg.dispatchEvent(new Event("input", { bubbles: true }))

function focusLine(id) {
  const [label, line] = LINES[id]
  const m = lineRe(id).exec(msg.value)
  let caret
  if (m) {
    const end = msg.value.indexOf("\n", m.index)
    caret = end === -1 ? msg.value.length : end
  } else {
    const r = addField(msg.value, label, line)
    msg.value = r.text
    caret = r.caret
    edited()
  }
  msg.focus()
  msg.setSelectionRange(caret, caret)
}

function lineButton(r) {
  if (!LINES[r.id]) return ""
  const label = hasLine(r.id) ? "Go to that line" : "Add the line"
  return `<button type="button" class="chip" data-line="${r.id}">${label}</button>`
}

function renderProgress(a) {
  const p = Math.round((a.done / a.total) * 100)
  let line
  if (a.ready) line = "Ready to post."
  else if (a.canPost)
    line = `Good enough to post. ${plural(a.strongOpen.length, "fix")} would help most.`
  else line = `${plural(a.requiredOpen.length, "thing")} needed before you post.`
  $("#progress").innerHTML =
    `<div class="bar" aria-hidden="true"><span style="--p:${p}%"></span></div><p><b>${a.done} of ${a.total}</b> checks · ${line}</p>`
}

function renderStep(a) {
  const box = $("#step")
  if (!a.next) {
    box.innerHTML = `<p class="note">Every check passes. Read it once out loud, then post it.</p>`
    return
  }
  const r = a.next
  const tag =
    r.severity === "required" ? "Needed" : r.severity === "strong" ? "Worth fixing" : "Optional"
  box.innerHTML = `<p class="tag" data-sev="${r.severity}">${tag}</p>
    <h2 class="step-title">${r.label}</h2>
    <p>${r.note || r.why}</p>
    <p><b>Try:</b> ${r.fix}</p>
    ${lineButton(r)}`
}

function renderActions(a) {
  const box = $("#actions")
  if (a.ready || a.canPost) {
    box.innerHTML = `<button type="button" id="go" class="primary">${a.ready ? "Copy post and open #jobs" : "Post anyway"}</button>
      <p class="small muted">Slack can't be filled in from a link. This copies your post, opens #jobs, and you paste it into the message box. ${CHANNEL.rule}</p>`
    return
  }
  box.innerHTML = `<button type="button" class="primary" disabled>Copy post and open #jobs</button>
    <p class="small muted">Unlocks when the ${plural(a.requiredOpen.length, "needed item")} above ${a.requiredOpen.length === 1 ? "is" : "are"} done.</p>`
}

function renderChecklist(a) {
  $("#checklist").innerHTML = GROUPS.map(([sev, title]) => {
    const rows = a.results
      .filter((r) => r.severity === sev)
      .map(
        (r) =>
          `<li class="${r.pass ? "ok" : "open"}"><span aria-hidden="true">${r.pass ? "✓" : "·"}</span> <span class="sr-only">${r.pass ? "Done:" : "To do:"}</span>${r.label}</li>`,
      )
      .join("")
    return `<h3>${title}</h3><ul class="checks">${rows}</ul>`
  }).join("")
}

// Returns the analysis so the page can decide whether to show the vibe score.
export function render() {
  const a = analyzeJobPost(msg.value)
  renderProgress(a)
  renderStep(a)
  renderActions(a)
  renderChecklist(a)
  return a
}

async function post() {
  const text = msg.value.trim()
  const copied = navigator.clipboard?.writeText(text)
  window.open(CHANNEL.url, "_blank", "noopener")
  try {
    await copied
    $("#actions .small").textContent = "Copied. Paste it into the #jobs message box."
  } catch {
    msg.select()
    $("#actions .small").textContent =
      "Couldn't copy. Your post is selected, so copy it, then paste it in #jobs."
  }
}

export function mount() {
  $("#coach").addEventListener("click", (e) => {
    const line = e.target.closest("[data-line]")
    if (line) focusLine(line.dataset.line)
    if (e.target.closest("#go")) post()
  })
  $("#example-post").addEventListener("click", () => {
    msg.value = EXAMPLE
    edited()
    msg.focus()
    msg.setSelectionRange(0, 0)
    scrollTo({ top: 0 })
    $("#coach .hint").textContent = "That's a made-up example. Change every line to your own."
  })
  $("#reset").addEventListener("click", () => {
    msg.value = TEMPLATE
    edited()
    msg.focus()
    msg.setSelectionRange(0, 0)
  })
}
