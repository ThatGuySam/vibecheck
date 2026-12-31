// Eval for the job-seeker post coach (web/src/jobs-check.js). No model, no deps.
//   bun scripts/jobs-eval.mjs           run everything, exit 1 on any miss
//   bun scripts/jobs-eval.mjs --table   also print every check per post
//
// 1. Real posts, only when JOBS_REAL is set: each listed check must pass/fail as
//    labeled, and looksLikeJobSeeker must be true for seekers, false for hiring.
// 2. Synthetic probes: one-line inputs for detectors no real post exercises
//    (phone, address, placeholders, out-of-state). They are labeled synthetic and
//    prove a rule fires; they say nothing about how real posts score.
// 3. Template: the prefilled /jobs text must start with required checks failing
//    and must never report ready.

import { readdirSync, readFileSync } from "node:fs"
import { analyzeJobPost, EXAMPLE, looksLikeJobSeeker, TEMPLATE } from "../web/src/jobs-check.js"

const table = process.argv.includes("--table")
let failures = 0
let total = 0
const miss = (msg) => {
  failures++
  console.log(`  ✗ ${msg}`)
}

// Real posts are private. Point JOBS_REAL at a folder of them to check those too.
const realDir = process.env.JOBS_REAL
if (realDir) {
function rows(file) {
  return readFileSync(`${realDir}/${file}`, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
}

console.log("📬 Real posts")
for (const file of readdirSync(realDir).filter((f) => f.endsWith(".jsonl"))) {
  for (const r of rows(file)) {
    const seeker = looksLikeJobSeeker(r.text)
    total++
    if (seeker !== (r.kind === "seeker"))
      miss(`${r.id}: looksLikeJobSeeker=${seeker}, expected ${r.kind === "seeker"}`)
    if (r.kind !== "seeker") continue
    const a = analyzeJobPost(r.text)
    const by = Object.fromEntries(a.results.map((x) => [x.id, x.pass]))
    let ok = 0
    for (const id of r.pass || []) {
      total++
      if (by[id] !== true) miss(`${r.id}: ${id} should pass`)
      else ok++
    }
    for (const id of r.fail || []) {
      total++
      if (by[id] !== false) miss(`${r.id}: ${id} should fail`)
      else ok++
    }
    console.log(
      `  ${r.id}: ${ok}/${(r.pass || []).length + (r.fail || []).length} labeled checks as expected, ${a.done}/${a.total} pass, ready=${a.ready}`,
    )
    if (table) for (const x of a.results) console.log(`      ${x.pass ? "✓" : "·"} ${x.id}`)
  }
}

console.log("⚖️  Do strong HN entries outscore weak ones?")
{
  const hn = rows("hn_wlf_entries.jsonl")
  const score = (t) => {
    const a = analyzeJobPost(t)
    const core = a.results.filter((r) => r.severity !== "nice")
    return core.filter((r) => r.pass).length / core.length
  }
  const mean = (q) => {
    const xs = hn.filter((r) => r.quality === q).map((r) => score(r.text))
    return xs.reduce((a, b) => a + b, 0) / xs.length
  }
  const [s, w] = [mean("strong"), mean("weak")]
  total++
  console.log(
    `  strong ${s.toFixed(2)} vs weak ${w.toFixed(2)} (share of required+strong checks passed, 6 vs 6 real entries)`,
  )
  if (!(s > w)) miss("strong entries should score above weak ones")
  if (table)
    for (const r of hn) console.log(`      ${r.quality} ${r.id} ${score(r.text).toFixed(2)}`)
}

}

console.log("🧪 Synthetic probes")
const strong = (extra) =>
  `Looking for: Backend engineer\nExperience: 6 years, team lead\nLocation: Norman, OK\nRemote: hybrid is fine\nTechnologies: Python, Django, Postgres, AWS\nType: full-time\nRésumé/CV: https://example.invalid/me\nContact: DM me\n\nBuilt the billing service at a 40-person company and cut month-end close from 3 days to 4 hours. Moved the team from cron jobs to a real queue. ${extra || ""}`
const probes = [
  ["complete post is ready", strong(), { ready: true }],
  ["phone number fails pii", strong("Call 918-555-0142."), { fail: ["pii"], ready: false }],
  [
    "street address fails pii",
    strong("I live at 1420 W Main Street."),
    { fail: ["pii"], ready: false },
  ],
  [
    "[bracket] fails placeholder",
    strong("Based in [city]."),
    { fail: ["placeholder"], ready: false },
  ],
  [
    "blank template line fails placeholder",
    `${strong()}\nPay or rate: `,
    { fail: ["placeholder"] },
  ],
  ["buzzwords fail hype", strong("Passionate team player and rockstar."), { fail: ["hype"] }],
  [
    "out-of-state without remote fails location with a note",
    strong()
      .replace("Location: Norman, OK", "Location: Austin, TX")
      .replace("Remote: hybrid is fine", "Remote: "),
    { fail: ["location"], note: "location" },
  ],
  [
    "out-of-state but open to remote passes location",
    strong()
      .replace("Location: Norman, OK", "Location: Austin, TX")
      .replace("hybrid is fine", "remote is fine"),
    { pass: ["location"] },
  ],
  [
    "bare 'tech' words do not count as three tools",
    "Looking for DevOps work in Tulsa. Remote is fine. DM me.",
    { fail: ["skills"] },
  ],
  [
    "Slack emoji and caps are never penalized",
    strong("🚀 EXCITED to chat :wave:"),
    { pass: ["hype", "length"], ready: true },
  ],
]
for (const [name, text, want] of probes) {
  const a = analyzeJobPost(text)
  const by = Object.fromEntries(a.results.map((x) => [x.id, x]))
  let bad = null
  for (const id of want.pass || []) if (!by[id].pass) bad = `${id} should pass`
  for (const id of want.fail || []) if (by[id].pass) bad = `${id} should fail`
  if (want.ready !== undefined && a.ready !== want.ready)
    bad = `ready=${a.ready}, expected ${want.ready}`
  if (want.note && !by[want.note].note) bad = `${want.note} should carry a note`
  total++
  if (bad) miss(`${name}: ${bad}`)
  else console.log(`  ✓ ${name}`)
}

const seekProbes = [
  ["I'm looking for a remote backend role in Tulsa", true],
  ["Looking for a junior data analyst position near Norman", true],
  ["We are looking for someone to fill a senior role on our team", false],
  ["My client is looking for several engineers for a contract role", false],
]
for (const [t, want] of seekProbes) {
  total++
  if (looksLikeJobSeeker(t) !== want)
    miss(`looksLikeJobSeeker(${JSON.stringify(t)}) should be ${want}`)
  else console.log(`  ✓ seeker detection: ${t}`)
}

console.log("📝 Template")
{
  const ex = analyzeJobPost(EXAMPLE)
  total++
  if (!ex.ready)
    miss(`example post must be ready, open: ${ex.results.filter((r) => !r.pass).map((r) => r.id)}`)
  else console.log("  ✓ example post is ready")
  // Willing to relocate is neither required nor scored, filled or blank.
  const base = analyzeJobPost(EXAMPLE)
    .results.map((r) => r.pass)
    .join()
  for (const line of ["Willing to relocate: yes", "Willing to relocate: "]) {
    total++
    const r = analyzeJobPost(EXAMPLE.replace("Technologies:", `${line}\nTechnologies:`))
    if (r.results.map((x) => x.pass).join() !== base) miss(`"${line}" changed a result`)
    else console.log(`  ✓ "${line.trim()}" changes nothing`)
  }
  total++
  if (/relocate/i.test(TEMPLATE)) miss("template must not include relocate")
}
const t = analyzeJobPost(TEMPLATE)
total++
if (t.ready || t.canPost) miss("blank template must not be postable")
else
  console.log(`  ✓ blank template is not postable (${t.requiredOpen.map((r) => r.id).join(", ")})`)
total++
if (looksLikeJobSeeker(TEMPLATE)) miss("blank template should not read as a job-seeker post")
else console.log("  ✓ blank template does not read as a post")

console.log(
  failures ? `\n❌ ${failures} of ${total} checks missed` : `\n✅ all ${total} checks as expected`,
)
process.exit(failures ? 1 : 0)
