// Minimal BERT uncased WordPiece tokenizer. Matches Hugging Face BertTokenizer
// (do_lower_case, strip_accents, tokenize_chinese_chars) for the MiniLM vocab.

const isWhitespace = (c) => c === " " || c === "\t" || c === "\n" || c === "\r" || /\p{Zs}/u.test(c)
const isControl = (c) => {
  if (c === "\t" || c === "\n" || c === "\r") return false
  return /\p{Cc}|\p{Cf}/u.test(c)
}
const isPunct = (c) => {
  const cp = c.codePointAt(0)
  if (
    (cp >= 33 && cp <= 47) ||
    (cp >= 58 && cp <= 64) ||
    (cp >= 91 && cp <= 96) ||
    (cp >= 123 && cp <= 126)
  )
    return true
  return /\p{P}/u.test(c)
}
const isCJK = (cp) =>
  (cp >= 0x4e00 && cp <= 0x9fff) ||
  (cp >= 0x3400 && cp <= 0x4dbf) ||
  (cp >= 0x20000 && cp <= 0x2a6df) ||
  (cp >= 0x2a700 && cp <= 0x2b73f) ||
  (cp >= 0x2b740 && cp <= 0x2b81f) ||
  (cp >= 0x2b820 && cp <= 0x2ceaf) ||
  (cp >= 0xf900 && cp <= 0xfaff) ||
  (cp >= 0x2f800 && cp <= 0x2fa1f)

export class WordPiece {
  constructor(vocabText, maxLen = 160) {
    this.vocab = new Map()
    vocabText.split("\n").forEach((t, i) => {
      if (t.length) this.vocab.set(t, i)
    })
    this.maxLen = maxLen
    this.cls = this.vocab.get("[CLS]")
    this.sep = this.vocab.get("[SEP]")
    this.unk = this.vocab.get("[UNK]")
    this.pad = this.vocab.get("[PAD]")
  }

  basic(text) {
    let out = ""
    for (const c of text) {
      const cp = c.codePointAt(0)
      if (cp === 0 || cp === 0xfffd || isControl(c)) continue
      if (isCJK(cp)) out += ` ${c} `
      else out += isWhitespace(c) ? " " : c
    }
    const tokens = []
    for (let w of out.trim().split(/ +/)) {
      if (!w) continue
      w = w
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Mn}/gu, "")
      let cur = ""
      for (const c of w) {
        if (isPunct(c)) {
          if (cur) tokens.push(cur)
          tokens.push(c)
          cur = ""
        } else cur += c
      }
      if (cur) tokens.push(cur)
    }
    return tokens
  }

  wordpiece(word) {
    const chars = [...word]
    if (chars.length > 100) return [this.unk]
    const ids = []
    let start = 0
    while (start < chars.length) {
      let end = chars.length
      let found = null
      while (start < end) {
        let sub = chars.slice(start, end).join("")
        if (start > 0) sub = "##" + sub
        const id = this.vocab.get(sub)
        if (id !== undefined) {
          found = id
          break
        }
        end--
      }
      if (found === null) return [this.unk]
      ids.push(found)
      start = end
    }
    return ids
  }

  encode(text) {
    const ids = [this.cls]
    for (const w of this.basic(text)) {
      for (const id of this.wordpiece(w)) {
        if (ids.length >= this.maxLen - 1) break
        ids.push(id)
      }
    }
    ids.push(this.sep)
    return ids
  }
}
