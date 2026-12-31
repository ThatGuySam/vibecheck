# Vibe Check

A static web page that scores a draft Techlahoma Slack post from 0 to 100 for how
it will probably land, and lists reasons with fixes. A small model runs in the
browser, so the draft stays on your device.

Live at https://vibecheck.samcarlton.com

<img src="docs/demo.gif" width="390" alt="Four invented posts pasted into Vibe Check: a vague job post scores 28 and a clear one 85; a sales pitch scores 23 and a disclosed self-promo 80.">

The score is an estimate, not a moderator, and it is often wrong. The most useful
help is an eval case that shows where: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
bun test              # checks the eval files; no model needed
bun run test          # the same, plus the job-post coach checks
bun run model         # downloads the 23 MB model from the live page
bun run eval          # scores evals/ with it
bun run build && bun run serve   # http://localhost:4321
bun run test:web      # headless browser check, needs Chromium (set CHROMIUM=path)
bun run demo          # re-records docs/demo.gif after a build; needs ffmpeg too
```

## Layout

| Path | What it is |
| --- | --- |
| `evals/` | Invented test posts with the expected verdict |
| `web/` | The page. `web/src/jobs-check.js` is the rule-based job-post coach |
| `scripts/` | Build, eval, model download and browser check |
| `test/` | Checks that run on every pull request |

Some things are not in this repository: tests made from real members' posts, the
training data and the training code.

## License

[MIT](LICENSE). The model weights are not part of this repository, so the
license does not cover them. `web/public/model/vocab.txt` comes from the base model,
[all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2),
which is Apache 2.0.

## Deploy

`bun run build` then `bunx wrangler deploy`. Only the owner of the
`vibecheck.samcarlton.com` domain can do this.
