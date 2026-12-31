// Flags, scales and examples. Grounded in the Techlahoma Code of Conduct
// Slack Policies, #ask-a-mod rulings, the Build in Tulsa founder guide and the
// Oct 2026 Expert AMA on networking.

import { COPY } from "./copy.js"

// label / why / fix per flag come from the copy deck
export const FLAG_INFO = COPY.flags

// Verdicts talk about likely replies, never about the person. Grades and the
// Fresh-o-meter are optional styles in the More drawer.
const STYLE = [
  { grade: "A", fresh: "Certified Okie-fresh", emoji: "🌟", freshEmoji: "🏅", tone: "great" },
  { grade: "B", fresh: "Fresh", emoji: "✨", freshEmoji: "🍅", tone: "good" },
  { grade: "C", fresh: "Fresh-ish", emoji: "🤔", freshEmoji: "🍅", tone: "mixed" },
  { grade: "D", fresh: "Going stale", emoji: "📭", freshEmoji: "🥫", tone: "bad" },
  { grade: "F", fresh: "Stale", emoji: "🦗", freshEmoji: "🥫", tone: "awful" },
]
export const BANDS = COPY.bands.map((b, i) =>
  Object.assign({ min: b.min, vibe: b.label }, STYLE[i]),
)

export const SAMPLES = [
  {
    label: "Job post, no pay",
    text: "🚀 We're HIRING a rockstar full-stack ninja!! Fast-paced startup, huge upside. DM me for details!",
  },
  {
    label: "Job post, done right",
    text: "Hiring: Senior Backend Engineer at Prairie Labs, remote (Oklahoma-based team), full-time, $140-165k + equity. Go and Postgres, small team of 6. Apply at example.com/jobs or ask me questions in thread.",
  },
  {
    label: "Pick your brain",
    text: "Hey I have an amazing app idea and need a technical cofounder to build the MVP. Can I pick your brain? Will share equity once we raise.",
  },
  {
    label: "Paid ask",
    text: "I'm a non-technical founder in Tulsa with a Bubble prototype that's hitting limits. I'd pay $150 for an hour with someone who has moved a Bubble app to real code, just to sanity-check my plan. Anyone up for it?",
  },
  {
    label: "Sales pitch",
    text: "Is your business leaving money on the table? Our AI-powered growth platform helps companies 10x their leads. Book a free demo today, spots are limited!",
  },
  {
    label: "Self-promo with disclosure",
    text: "Full disclosure, I made this: a free CLI that checks your Postgres migrations for locking problems before you deploy. It's open source and I'd love feedback from anyone running Rails or Django. github.com/example/pglock",
  },
  {
    label: "Good intro",
    text: "Hi all! I'm Dana, a data analyst in Norman moving into data engineering. Lately I've been learning dbt and Airflow. I'd love to find a study buddy or a meetup that covers the modern data stack.",
  },
  {
    label: "Specific question",
    text: "Anyone running Postgres logical replication between OKC and an AWS region? We're seeing lag spikes every few hours and pg_stat_replication doesn't show anything obvious. Happy to share our config.",
  },
]
