// The model weights are not in Git. This downloads the same file the live page
// sends to every visitor, and checks it is the one the eval numbers refer to.
import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"

const URL_ = "https://vibecheck.samcarlton.com/model/vibe.int8.onnx"
const SHA256 = "84ba3e525d366c1becca6c87f7ff9c911b8e9a800369d50c6a2ab354a8a26881"
const out = new URL("../web/public/model/vibe.int8.onnx", import.meta.url).pathname
const hash = (buf) => createHash("sha256").update(buf).digest("hex")

if (existsSync(out) && hash(readFileSync(out)) === SHA256) {
  console.log("model already present")
} else {
  const res = await fetch(URL_)
  if (!res.ok) throw new Error(`${URL_}: ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (hash(buf) !== SHA256) throw new Error("downloaded model does not match the expected hash")
  writeFileSync(out, buf)
  console.log(`saved ${(buf.length / 1e6).toFixed(1)} MB`)
}
