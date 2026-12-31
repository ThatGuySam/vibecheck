// Emoji never cost or earn points, and the encoder has no emoji in its
// vocabulary. Remove emoji characters and Slack :shortcodes: before scoring.
// The training code has a matching copy; change both together.
export const clean = (t) =>
  t
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF]|\uFE0F|\u200D|\u20E3/gu, " ")
    .replace(/:[a-zA-Z][a-zA-Z0-9_+-]*:/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
