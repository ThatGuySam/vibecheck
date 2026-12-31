// Build the static site into dist/. No bundler: plain ES modules + onnxruntime-web files.

import { createHash } from "node:crypto"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"

const root = new URL("..", import.meta.url).pathname
const dist = `${root}dist`
const model = `${root}web/public/model/vibe.int8.onnx`
if (!existsSync(model)) throw new Error("No model. Run `bun run model` first.")
const version = createHash("sha256").update(readFileSync(model)).digest("hex").slice(0, 10)

rmSync(dist, { recursive: true, force: true })
mkdirSync(`${dist}/ort`, { recursive: true })
cpSync(`${root}web/public`, dist, { recursive: true })
// "See a real post" links are optional. The live site's list holds links to real
// members' posts, so it lives outside this repository.
const exemplars = process.env.EXEMPLARS
if (exemplars) cpSync(exemplars, `${dist}/exemplars.json`)
else writeFileSync(`${dist}/exemplars.json`, "[]\n")
cpSync(`${root}web/src`, `${dist}/src`, { recursive: true })
const ort = `${root}node_modules/onnxruntime-web/dist`
for (const f of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.wasm"])
  cpSync(`${ort}/${f}`, `${dist}/ort/${f}`)
// The runtime's loader reserves shared memory with a 4 GB ceiling, which some
// iPhones refuse. Let app.js set the ceiling. The file is named after its
// content because browsers cache /ort/ for a week.
const ceiling = "maximum:65536,shared:!0"
const parts = readFileSync(`${ort}/ort-wasm-simd-threaded.mjs`, "utf8").split(ceiling)
if (parts.length !== 2)
  throw new Error(`onnxruntime-web changed: expected "${ceiling}" once, found ${parts.length - 1}`)
const loader = parts.join("maximum:globalThis.ortMaxPages||4096,shared:!0")
const loaderName = `ort-wasm-${createHash("sha256").update(loader).digest("hex").slice(0, 10)}.mjs`
writeFileSync(`${dist}/ort/${loaderName}`, loader)
const stamp = (p: string) =>
  writeFileSync(p, readFileSync(p, "utf8").replaceAll("__MODEL_VERSION__", version))
cpSync(`${root}web/index.html`, `${dist}/index.html`)
stamp(`${dist}/index.html`)
stamp(`${dist}/src/app.js`)
writeFileSync(
  `${dist}/src/app.js`,
  readFileSync(`${dist}/src/app.js`, "utf8").replace("__ORT_LOADER__", loaderName),
)
// /jobs is the same page; app.js reads the path and starts in job mode.
mkdirSync(`${dist}/jobs`, { recursive: true })
// Its job-mode wording goes into the HTML so the main page's text never flashes first.
const jobsPage = [
  ["<body>", '<body class="jobs">'],
  [">Not getting replies? See how your post reads here.</p>", ">Looking for work? Build a post people reply to.</p>"],
  ['<p id="hint" class="hint">', '<p id="hint" class="hint" hidden>'],
  ['<section id="coach" hidden ', '<section id="coach" '],
].reduce((html, [from, to]) => {
  if (!html.includes(from)) throw new Error(`/jobs: index.html no longer has ${from}`)
  return html.replace(from, to)
}, readFileSync(`${dist}/index.html`, "utf8"))
writeFileSync(`${dist}/jobs/index.html`, jobsPage)
writeFileSync(
  `${dist}/_headers`,
  `/model/*\n  Cache-Control: public, max-age=31536000, immutable\n/ort/*\n  Cache-Control: public, max-age=604800\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n`,
)
console.log(`built dist/ model=${version} (${(statSync(model).size / 1e6).toFixed(1)} MB)`)
