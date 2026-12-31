// Headless smoke test: iPhone emulation, types a draft, checks the score renders,
// times it, and fails if the draft ever shows up in the address or a request.
// Like some iPhones, it refuses shared memory with a ceiling over 256 MB
// (SHARED_LIMIT sets another number of 64 KiB pages).

import { chromium, devices } from "playwright-core"

const port = 4329
const root = new URL("../dist", import.meta.url).pathname
const base = process.env.BASE || `http://localhost:${port}`
// Serves dist/ with the same single-page fallback as the Worker.
const server = process.env.BASE
  ? null
  : Bun.serve({
      port,
      async fetch(req) {
        const path = decodeURIComponent(new URL(req.url).pathname)
        const file = Bun.file(`${root}${path === "/" ? "/index.html" : path}`)
        return new Response((await file.exists()) ? file : Bun.file(`${root}/index.html`))
      },
    })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
})
try {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] })
  const page = await ctx.newPage()
  await page.addInitScript(
    (limit) => {
      const Real = WebAssembly.Memory
      WebAssembly.Memory = function (d: WebAssembly.MemoryDescriptor & { shared?: boolean }) {
        if (d.shared && (d.maximum ?? 0) > limit) throw new RangeError("Out of memory")
        return new Real(d)
      } as unknown as typeof WebAssembly.Memory
    },
    Number(process.env.SHARED_LIMIT || 4096),
  )
  const errors: string[] = []
  const marker = "zzdraftmarkerzz"
  const leaked: string[] = []
  page.on("request", (r) => r.url().includes(marker) && leaked.push(r.url()))
  page.on("pageerror", (e) => errors.push(String(e)))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  const msg = process.argv[2] || "We're HIRING!!! DM me for details 🚀"
  const view = process.argv[3] || "vibe"
  const t0 = Date.now()
  await page.goto(`${base}/?view=${view}`)
  await page.fill("#msg", `${msg} ${marker}`)
  await page.waitForSelector("#result:not([hidden]) .score .num", { timeout: 60000 })
  const loadMs = Date.now() - t0
  const label = await page.textContent("#score .label")
  const num = await page.textContent("#score .num")
  const flags = await page.$$eval("#reasons summary", (els) => els.map((e) => e.textContent))
  const timing = await page.textContent("#timing")
  const address = page.url()
  console.log(JSON.stringify({ loadMs, num, label, flags, timing, address, leaked, errors }, null, 1))
  if (address.includes(marker) || leaked.length || errors.length) process.exitCode = 1
  if (process.argv[4]) await page.screenshot({ path: process.argv[4], fullPage: true })
} finally {
  await browser.close()
  server?.stop(true)
}
