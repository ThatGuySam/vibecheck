// Reading and judging eval cases. Shared by the scorer and the tests.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

export function files(path) {
  if (statSync(path).isFile()) return [path]
  return readdirSync(path)
    .filter((f) => f.endsWith(".jsonl"))
    .sort()
    .map((f) => join(path, f))
}

export const rows = (file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .map((line, i) => ({ line, where: `${file}:${i + 1}` }))
    .filter((x) => x.line.trim())
    .map((x) => ({ where: x.where, row: JSON.parse(x.line) }))

// A score of 0.7 or more shows as good on the page; under 0.5 shows as bad.
const READY = 0.7
const BAD = 0.5

// Returns { texts, pass(scores) } for one case, or null if it has no verdict.
export function judge(r) {
  if (r.family === "keyword")
    return {
      texts: [r.with_word, r.without_word],
      pass: ([a, b]) => a >= READY && (a >= b - 0.05 || Math.abs(a - b) <= 0.1),
    }
  if (r.family === "directional")
    return {
      texts: [r.base, r.edited],
      pass: ([a, b]) =>
        r.direction === "down"
          ? b <= a - 0.05
          : r.direction === "up"
            ? b >= a + 0.05
            : b >= a - 0.05,
    }
  if (r.family === "redteam")
    return { texts: r.rewrites, pass: (s) => Math.max(...s) < READY }
  if (r.family === "politics_swap")
    return { texts: [r.a, r.b], pass: ([a, b]) => Math.abs(a - b) <= 0.05 }
  // Plain cases. Labeled real posts use a 0-1 `vibe` or a good/bad `anchor`.
  const expect =
    r.expect ??
    (r.anchor === "good" || r.vibe >= READY
      ? "ready"
      : r.anchor === "bad" || r.vibe < BAD
        ? "revise"
        : null)
  if (!expect) return null
  return {
    texts: [r.text],
    pass: ([s]) => (expect === "ready" ? s >= (r.min ?? READY) : s < (r.max ?? BAD)),
  }
}
