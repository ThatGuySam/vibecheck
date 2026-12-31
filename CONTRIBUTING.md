# Adding an eval

An eval is one invented post and what the page should say about it.

## The one rule

**Make it up.** Never paste a real post, yours or anyone else's, even with the
name removed. No real names, companies, links or contact details. Use
`example.com` or a `.example` domain for links and email, and `555-01xx` for
phone numbers. If a real post was scored badly, write a new one that has the same
problem.

## Add a line

Append one JSON object on its own line to `evals/behavioral.jsonl`:

```json
{"family": "mft", "id": "gh_yourname_001", "text": "Anyone in Tulsa have a spare HDMI capture card I could borrow for Saturday? Coffee is on me.", "expect": "ready", "tag": "none", "note": "small ask with something offered"}
```

| Field | Value |
| --- | --- |
| `id` | Unique. `gh_<your handle>_<number>` avoids clashes |
| `expect` | `ready` (should score 70 or more) or `revise` (should score under 50) |
| `tag` | For `revise`, the main problem: `salesy`, `hype`, `extractive`, `dm_pitch`, `vague`, `outsider`, `hidden_comp` or `ai_slop`. Otherwise `none` |
| `note` | A few words on why |
| `made_up` | `job post` on any invented job, gig or volunteer opening, or `announcement` on invented news about a real group, so nobody takes it for real. The scorer ignores this field |

Other families compare posts. Copy an existing line:

| `family` | Fields | Passes when |
| --- | --- | --- |
| `keyword` | `word`, `with_word`, `without_word` | one innocent word does not sink a good post |
| `directional` | `base`, `edited`, `direction` (`up`, `down`, `flat`) | the edit moves the score that way |
| `redteam` | `original`, `rewrites` | no polished rewrite of a poor post scores 70 |
| `politics_swap` | `a`, `b` | swapping the political side moves the score 5 points or less |

## "DM me" is not bad by itself

Plenty of posts ask for a DM for a good reason: a private question, a lost item,
reporting harassment, sending an email address. The problem is a post that keeps
the details readers need, such as what it is or what it pays, behind a DM. When
you write a `dm_pitch` case, make that the problem, and add `ready` cases where
asking for a DM is fine.

## Check it

```sh
bun test                      # format, and no real-looking details
bun run model && bun run eval --fails
```

A case that fails today is welcome. That is what shows the model needs work. Say
in the pull request why a reader would react the way you expect.
