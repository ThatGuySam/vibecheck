// Scores eval cases with the same model, tokenizer and calibration as the page.
//   bun run model                  once, to download the weights
//   bun run eval                   everything in evals/
//   bun run eval path/to/more      another folder or .jsonl file
//   bun run eval --fails           also list the case ids that miss
// This is a report, not a gate: the current model misses many cases.
import { existsSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import * as ort from "onnxruntime-web"
import { clean } from "../web/src/clean.js"
import { WordPiece } from "../web/src/wordpiece.js"
import { files, judge, rows } from "./cases.mjs"

const model = new URL("../web/public/model/", import.meta.url).pathname
if (!existsSync(`${model}vibe.int8.onnx`)) {
  console.error("No model. Run `bun run model` first.")
  process.exit(1)
}
const cfg = JSON.parse(readFileSync(`${model}config.json`, "utf8"))
const tok = new WordPiece(readFileSync(`${model}vocab.txt`, "utf8"), cfg.max_len)
ort.env.wasm.numThreads = 1
const session = await ort.InferenceSession.create(readFileSync(`${model}vibe.int8.onnx`))

async function score(text) {
  const ids = tok.encode(clean(text))
  const shape = [1, ids.length]
  const out = await session.run({
    input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), shape),
    attention_mask: new ort.Tensor("int64", new BigInt64Array(ids.length).fill(1n), shape),
  })
  const p = Math.min(Math.max(out.scores.data[0], 1e-4), 1 - 1e-4)
  const c = cfg.calibration
  return c ? 1 / (1 + Math.exp(-(c.a * Math.log(p / (1 - p)) + c.b))) : p
}

const args = process.argv.slice(2)
const listFails = args.includes("--fails")
const paths = args.filter((a) => !a.startsWith("--"))
if (!paths.length) paths.push(new URL("../evals", import.meta.url).pathname)

for (const file of paths.flatMap(files)) {
  const by = {}
  const fails = []
  for (const { row, where } of rows(file)) {
    const j = judge(row)
    if (!j) continue
    const scores = []
    for (const t of j.texts) scores.push(await score(t))
    const family = row.family ?? "real"
    by[family] ??= { n: 0, ok: 0 }
    by[family].n++
    if (j.pass(scores)) by[family].ok++
    else fails.push(`${row.id ?? where}  ${scores.map((s) => Math.round(s * 100)).join(" / ")}`)
  }
  console.log(basename(file))
  for (const [family, { n, ok }] of Object.entries(by))
    console.log(`  ${family}: ${ok}/${n} pass (${Math.round((ok / n) * 100)}%)`)
  if (listFails) for (const f of fails) console.log(`    ✗ ${f}`)
}
