// Guards for pull requests that add eval cases. No model and no private data.
import { expect, test } from "bun:test"
import { files, judge, rows } from "../scripts/cases.mjs"

const all = files(new URL("../evals", import.meta.url).pathname).flatMap(rows)

const NEEDS = {
  mft: ["text"],
  keyword: ["with_word", "without_word", "word"],
  directional: ["base", "edited", "direction"],
  redteam: ["original", "rewrites"],
  politics_swap: ["a", "b"],
}

test("every case has a known family and its fields", () => {
  const bad = all
    .filter(({ row }) => !row.id || !NEEDS[row.family]?.every((k) => row[k]?.length))
    .map((x) => x.where)
  expect(bad).toEqual([])
})

test("verdicts and directions are spelled correctly", () => {
  const bad = all
    .filter(
      ({ row }) =>
        (row.family === "mft" && !["ready", "revise"].includes(row.expect)) ||
        (row.family === "directional" && !["up", "down", "flat"].includes(row.direction)),
    )
    .map((x) => x.where)
  expect(bad).toEqual([])
  expect(all.filter(({ row }) => !judge(row))).toEqual([])
})

test("ids are unique", () => {
  const ids = all.map(({ row }) => row.id)
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
})

// Cases must be invented. These catch the usual signs of a pasted real post.
const textOf = (row) =>
  Object.values(row)
    .flat()
    .filter((v) => typeof v === "string")
    .join("\n")
const RESERVED = /(^|\.)(example(\.(com|net|org|edu))?|test|invalid)$/i
const OUR_HOSTS = ["vibecheck.samcarlton.com"]
const hosts = (t) =>
  [
    ...t.matchAll(/(?:https?:\/\/|www\.)([a-z0-9.-]+[a-z0-9])/gi),
    ...t.matchAll(/[\w.+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi),
    ...t.matchAll(/\b((?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|co|ai|app|ly|me))(?=\/)/gi),
  ].map((m) => m[1].toLowerCase())
const FORBIDDEN = {
  "a link or address outside example domains": (t) =>
    hosts(t).some((h) => !RESERVED.test(h) && !OUR_HOSTS.includes(h)),
  "a Slack link or member id": (t) => /slack\.com\/|<[@#][UWC][A-Z0-9]{6,}|\bU0[A-Z0-9]{8,}\b/.test(t),
  "a phone number (use 555-01xx)": (t) =>
    [...t.matchAll(/\b\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g)].some((m) => !/555[-. ]01\d\d$/.test(m[0])),
  "something shaped like a secret": (t) =>
    /\b(sk-[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16})/.test(t),
}

for (const [what, found] of Object.entries(FORBIDDEN))
  test(`no case holds ${what}`, () => {
    expect(all.filter(({ row }) => found(textOf(row))).map((x) => x.where)).toEqual([])
  })
