// Records docs/demo.gif from the built page, using only its invented sample posts.
//   bun run model && bun run build && bun run demo     (needs Chromium and ffmpeg)

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { chromium } from "playwright-core"
import { SAMPLES } from "../web/src/content.js"

const port = 4331
const root = new URL("../dist", import.meta.url).pathname
const out = new URL("../docs/demo.gif", import.meta.url).pathname
const frames = mkdtempSync(`${tmpdir()}/vibecheck-demo-`)
const post = (label: string) => SAMPLES.find((s) => s.label === label).text
// Each pair shows a weak post, then a better one.
const posts = ["Job post, no pay", "Job post, done right", "Sales pitch", "Self-promo with disclosure"]

const server = Bun.serve({
  port,
  async fetch(req) {
    const path = new URL(req.url).pathname
    const file = Bun.file(`${root}${path === "/" ? "/index.html" : path}`)
    return new Response((await file.exists()) ? file : Bun.file(`${root}/index.html`))
  },
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
})
const shots: string[] = []
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 640 }, deviceScaleFactor: 2 })
  await page.goto(`http://localhost:${port}/`)
  await page.waitForSelector("body.ready", { timeout: 60000 })
  const shot = async (seconds: number) => {
    const file = `${frames}/${shots.length / 2}.png`
    await page.screenshot({ path: file })
    shots.push(`file '${file}'`, `duration ${seconds}`)
  }
  await shot(1.2)
  for (const label of posts) {
    await page.fill("#msg", post(label))
    await page.waitForSelector("#result:not([hidden]) .score .num")
    await page.waitForTimeout(800) // let the score and reasons settle
    console.log(label, await page.textContent("#score .num"))
    // Time to read the post, then the score: longer posts hold longer.
    await shot(Math.round(Math.max(7, 3 + post(label).split(/\s+/).length / 5)))
  }
  // ffmpeg's concat list needs the last file twice to honour its duration.
  mkdirSync(new URL("../docs", import.meta.url).pathname, { recursive: true })
  writeFileSync(`${frames}/list.txt`, `${[...shots, shots.at(-2)].join("\n")}\n`)
  const ffmpeg = Bun.spawnSync([
    "ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${frames}/list.txt`,
    "-vf", "scale=585:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse",
    "-loop", "0", "-fps_mode", "vfr", out,
  ])
  if (ffmpeg.exitCode) throw new Error(ffmpeg.stderr.toString())
  console.log(`saved docs/demo.gif (${(Bun.file(out).size / 1024).toFixed(0)} KB)`)
} finally {
  await browser.close()
  server.stop(true)
  rmSync(frames, { recursive: true, force: true })
}
