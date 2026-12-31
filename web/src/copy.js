// Copy deck.
// Voice: talk about the post, not the person; describe how readers react; every reason has a fix.
export const COPY = {
  title: "Vibe Check",
  tagline: "Not getting replies? See how your post reads here.",
  placeholder: "Paste a post you sent or plan to send",
  hint: "Stays on your device.",
  example_button: "Try an example",
  meta_description:
    "Not getting replies in the Techlahoma Slack? Paste your post to see how it reads to members and what to change. Free. Runs on your device.",
  og_description:
    "Not getting replies in the Techlahoma Slack? See how your post reads and what to change.",
  bands: [
    {
      min: 0.85,
      label: "Likely to get replies",
    },
    {
      min: 0.7,
      label: "Should land well",
    },
    {
      min: 0.55,
      label: "Could go either way",
    },
    {
      min: 0.4,
      label: "Few replies likely",
    },
    {
      min: 0,
      label: "Likely to be ignored",
    },
  ],
  no_flags_good: "Reads clear and friendly. Good to post.",
  no_flags_low:
    "Something may hold this back, but no one cause stands out. Try adding who you are and what you need.",
  drag_title: "The line to fix first",
  drag_body: "Without this line, the score would be about {points} points higher.",
  flags: {
    salesy: {
      label: "Reads like a pitch",
      why: "Readers here tend to scroll past posts that ask them to buy, book or sign up.",
      fix: "Say what you made and why, mention it is yours, and ask for feedback. Posts about your own work fit in #self-promotion.",
    },
    hype: {
      label: "Sounds like an ad",
      why: 'Buzzwords, all caps and "limited spots" read as advertising, and people tune ads out.',
      fix: "Swap the hype for plain facts: what it is, when, and who it is for. A real deadline is fine if you give the date.",
    },
    extractive: {
      label: "Big ask, nothing offered",
      why: "Open-ended requests for free help get few takers. People reply when the ask is small and something comes back.",
      fix: "Ask for one small thing, like 15 minutes or one question, and offer something back: pay for the hour, buy the coffee, share what you learn.",
    },
    dm_pitch: {
      label: "Details kept in DMs",
      why: 'Readers want details before they reach out, so "DM me" posts often get skipped. Uninvited sales DMs break the Slack rules.',
      fix: "Put the key details in the post: what, where, pay or price. Then invite questions in the thread.",
    },
    vague: {
      label: "Missing key details",
      why: "Readers can't help with what they can't see. Posts with a clear, specific question get more answers.",
      fix: "Add who you are, what you tried, and the exact question. Ask it outright instead of asking if anyone can help.",
    },
    outsider: {
      label: "May not fit here",
      why: "Members reply to posts that fit the channel and Oklahoma. Out-of-state jobs and repeat posts across channels can get removed.",
      fix: "Post once in the channel that fits best. Jobs must be in Oklahoma or remote. An event gets up to three posts. Ask #ask-a-mod when unsure.",
    },
    hidden_comp: {
      label: "No pay listed",
      why: "This looks like a job post with no pay. Posts that list pay get more replies. Equity counts as compensation.",
      fix: "Add the pay: a cash range, equity, or both. Equity-only or volunteer is fine as long as you say so.",
    },
    ai_slop: {
      label: "Stock phrases",
      why: 'Stock phrases like "in today\'s fast-paced world" sound copied, so readers skim past the real point.',
      fix: "Cut the filler and write it the way you would say it to someone at a meetup.",
    },
  },
  how_it_works: [
    "A small language model, about 23 MB, runs in your browser. Your message is scored on your device. It is never sent anywhere or added to the page address.",
    "It learned from practice messages written to match the Techlahoma Slack policies, moderator guidance and posts by community leaders. It was then tested on real Techlahoma posts.",
    "The score is an estimate of how a post will land. It cannot promise replies. It is a sanity check, not a moderator. When you are unsure, ask in #ask-a-mod.",
  ],
}
