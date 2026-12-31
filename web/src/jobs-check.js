// Job-seeker post coach. Rule-based, no model, no network: it runs on the page
// and in Node (scripts/jobs-eval.mjs scores real posts with this same file).
//
// Template = the Hacker News "Who wants to be hired?" fields, plus the lines
// Techlahoma members asked about in #jobs.

export const CHANNEL = {
  id: "C122Z6KUL",
  name: "#jobs",
  url: "https://techlahoma.slack.com/archives/C122Z6KUL",
  rule: "Jobs posted must be in OK or remote.",
}

// Prefilled text for /jobs. Labels follow the HN template order and wording.
export const TEMPLATE = [
  "Looking for: ",
  "Experience: ",
  "Location: ",
  "Remote: ",
  "Technologies: ",
  "Résumé/CV: ",
  "Contact: ",
].join("\n")

// A filled-in sample for "Show me an example". The person and project are made
// up; it exists so candidates can see what finished lines look like, then
// replace every one. It must always score as ready (the eval checks this).
export const EXAMPLE = [
  "Looking for: Backend engineer, Python and Postgres",
  "Experience: 6 years, led a team of four",
  "Location: Norman, OK",
  "Remote: Hybrid or remote is fine",
  "Technologies: Python, Django, Postgres, AWS, Docker",
  "Type: Full-time",
  "Résumé/CV: https://example.com/your-name",
  "Contact: DM me here",
  "",
  "Built the billing service at a 40-person company and cut month-end close from 3 days to 4 hours. Moved the team from cron jobs to a real queue. I like small teams where I can own a system end to end.",
].join("\n")

// Lines a candidate can add with one click when a step asks for them.
export const OPTIONAL_LINES = {
  type: "Type: ",
  available: "Available: ",
  pay: "Pay or rate: ",
}

const MIN_TECH_TERMS = 3
const MIN_CHARS = 200
const MAX_CHARS = 1800

// ---------- text helpers ----------

const IGNORED_LABELS = ["willing to relocate", "relocate"]
const FIELD_LABELS = [
  "looking for",
  "role",
  "experience",
  "location",
  "remote",
  "willing to relocate",
  "relocate",
  "technologies",
  "stack",
  "tech",
  "skills",
  "résumé/cv",
  "resume/cv",
  "resume",
  "résumé",
  "cv",
  "portfolio",
  "email",
  "contact",
  "type",
  "available",
  "availability",
  "pay or rate",
  "pay",
  "rate",
  "links",
]

// "Label: value" lines. A label counts only when it is one the template uses,
// so "Note: I like Rust" in prose is not mistaken for a field.
export function parseFields(text) {
  const fields = {}
  const lines = text.split("\n")
  const labelOf = (line) => {
    const m = line.match(/^\s*[-*•]?\s*([^:\n]{2,24}):\s*(.*)$/)
    if (!m) return null
    const label = m[1].trim().toLowerCase()
    return FIELD_LABELS.includes(label) ? { label, value: m[2].trim() } : null
  }
  lines.forEach((line, i) => {
    const f = labelOf(line)
    if (!f) return
    let value = f.value
    // HN lists often put the value on the lines under the label.
    if (!value) {
      const rest = []
      for (let j = i + 1; j < lines.length && lines[j].trim() && !labelOf(lines[j]); j++)
        rest.push(lines[j].trim())
      value = rest.join(" ")
    }
    fields[f.label] = value
  })
  return fields
}

const field = (fields, ...labels) => {
  for (const l of labels) if (fields[l]) return fields[l]
  return ""
}

// Drop the template's own labels so "Remote: " alone never counts as saying
// anything: only what the person typed after the colon is evidence.
function body(text) {
  return text
    .split("\n")
    .map((line) => {
      const m = line.match(/^\s*[-*•]?\s*([^:\n]{2,24}):\s*(.*)$/)
      return m && FIELD_LABELS.includes(m[1].trim().toLowerCase()) ? m[2] : line
    })
    .join("\n")
}

const termRe = (t) =>
  new RegExp(`(?<![\\w])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i")

// ---------- vocab ----------

const TECH = [
  "react",
  "next.js",
  "nextjs",
  "vue",
  "angular",
  "svelte",
  "node",
  "node.js",
  "express",
  "typescript",
  "javascript",
  "html",
  "css",
  "tailwind",
  "python",
  "django",
  "flask",
  "fastapi",
  "java",
  "spring",
  "kotlin",
  "c#",
  ".net",
  "asp.net",
  "c++",
  "c",
  "go",
  "golang",
  "rust",
  "ruby",
  "rails",
  "php",
  "laravel",
  "wordpress",
  "swift",
  "swiftui",
  "ios",
  "android",
  "flutter",
  "react native",
  "sql",
  "postgres",
  "postgresql",
  "mysql",
  "sql server",
  "oracle",
  "mongodb",
  "redis",
  "graphql",
  "rest",
  "aws",
  "azure",
  "gcp",
  "docker",
  "kubernetes",
  "k8s",
  "terraform",
  "ansible",
  "linux",
  "bash",
  "git",
  "github actions",
  "ci/cd",
  "jenkins",
  "devops",
  "sre",
  "dbt",
  "airflow",
  "spark",
  "snowflake",
  "power bi",
  "tableau",
  "excel",
  "access",
  "gis",
  "figma",
  "sketch",
  "photoshop",
  "illustrator",
  "salesforce",
  "servicenow",
  "sharepoint",
  "power automate",
  "cobol",
  "rpg",
  "pytorch",
  "tensorflow",
  "langchain",
  "llm",
  "machine learning",
  "cybersecurity",
  "networking",
  "active directory",
  "okta",
  "selenium",
  "cypress",
  "playwright",
  "jest",
  "unity",
  "unreal",
  "godot",
]
const TECH_RES = TECH.map((t) => [t, termRe(t)])

const ROLE_RE =
  /\b(engineer(ing)?|developer|dev|programmer|designer|analyst|architect|administrator|admin|sre|devops|qa|tester|scientist|technician|specialist|consultant|manager|director|lead|writer|researcher|product|ux|ui|front-?end|back-?end|full[- ]?stack|data|cloud|platform|security|support|help ?desk|sysadmin|intern(ship)?)\b/i

const OK_PLACE_RE =
  /\b(oklahoma|okc|tulsa|norman|edmond|stillwater|broken arrow|moore|yukon|bartlesville|lawton|enid|ponca city|shawnee|claremore|owasso|bixby|jenks|muskogee|midwest city|del city|mustang|guthrie|sapulpa|durant|ada|okmulgee|chickasha|ardmore|mcalester|miami|elk city|woodward|altus)\b|\bOK\b/
const REMOTE_RE = /\b(remote(ly)?|work(ing)? from home|wfh|distributed)\b/i
const OTHER_STATE_RE =
  /,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/

const REMOTE_YES_RE = /^(yes|y|true|ok|okay|preferred|only|open|hybrid|fully|100%)/i
const WORK_STYLE_RE =
  /\b(remote(ly)?|hybrid|on-?site|in[- ]person|in[- ]office|brick and mortar|work(ing)? from home)\b/i
const JOB_TYPE_RE =
  /\b(full[- ]?time|part[- ]?time|\bpt\b|\bft\b|contract(or|ing)?|w-?2|1099|freelance|consulting|internship|co-?op|temp(orary)?|gig|fixed[- ]cost|direct hire)\b/i
const EXPERIENCE_RE =
  /\b(\d{1,2}\+?\s*(years?|yrs?)|(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty)\s+(plus\s+)?years?|almost \d+|nearly \d+|over \d+|recent(ly)? graduate[d]?|graduated|new grad|entry[- ]level|junior|mid[- ]level|senior|principal|staff|lead|bootcamp|career (change|switch|changer)|self[- ]taught|breaking into|transition(ing)? into)\b/i
const AVAILABLE_RE =
  /\b(available (immediately|now|today|starting|from|in|on)|immediately available|start(ing)?\s+(date|asap|in|on|immediately)|can start|notice period|two weeks'? notice|open to work now|currently (employed|working|between))\b/i
const PAY_RE =
  /(\$\s?\d|\b\d{2,3}\s?k\b|\b\d+\s?(\/|per|an)\s?(hr|hour|yr|year)\b|\b(salary|rate|compensation|pay)\b[^.\n]{0,30}\d|\bnegotiable\b)/i
const LINK_RE =
  /(https?:\/\/\S+|<https?:[^>]+>|\b(linkedin\.com|github\.com|gitlab\.com|dribbble\.com|behance\.net|read\.cv)\/?\S*|\b[a-z0-9-]+\.(com|dev|io|me|net|org|co|app|design|xyz)(\/\S*)?\b)/i
const CONTACT_RE =
  /(\bdm\b|\bdms\b|direct message|message me|\bpm me\b|ping me|reach out|get in touch|contact|email|e-mail|\bemail me\b|[\w.+-]+@[\w-]+\.[\w.]+|let me know|reply here|reply in (the )?thread|comment below|linkedin\.com)/i
const HYPE_RE =
  /\b(rock ?star|ninja|guru|wizard|passionate|hard[- ]working|team player|self[- ]starter|go-getter|synergy|detail[- ]oriented|results[- ]driven|fast learner|think outside the box|dynamic)\b/i

const OWNED_RE =
  /\b(built|shipped|launched|led|lead(?:ing)?|cut|reduced|improved|increased|saved|migrated|designed|wrote|created|developed|maintain(?:ed)?|contribut(?:ed|ions?)|patches|open[- ]source|deployed|automated|owned|ran|founded|taught|mentored)\b|\b\d+\s?(%|x)\b/i
const OPEN_ANY_RE =
  /\b(open to (anything|any |all )|anything (interesting|that)|any (job|opportunity|role) (at all|available)|whatever (you|comes)|not picky)\b/i
const PHONE_RE = /(\+?1[-.\s]?)?\(?\b\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/
const STREET_RE =
  /\b\d{2,5}\s+(?:[NSEW]\.?\s+)?[A-Za-z0-9.]+(?:\s+[A-Za-z0-9.]+){0,3}\s+(St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ln|Lane|Way|Ct|Court|Pkwy|Parkway|Cir|Circle)\b\.?/i
const PLACEHOLDER_RE =
  /(\[[^\]\n]{0,40}\]|<[^>\n]{1,40}>|\{[^}\n]{1,40}\}|\bTBD\b|\bXXX+\b|lorem ipsum|\byour (name|email|city|link)\b)/i

// ---------- checks ----------
// Order is the order a candidate should write the post. `detect` returns true
// when the post is fine on that point. `fix` is a concrete line to write.

export const CHECKS = [
  {
    id: "role",
    field: "looking for",
    severity: "required",
    label: "Name the role you want",
    why: "Readers can only help if they know the kind of work. “Any job” and “break into tech” get questions back instead of leads.",
    fix: "Write a title and a focus, like “Backend engineer, Python and Postgres” or “Product designer, B2B SaaS”.",
    detect: ({ text, fields }) => {
      const v = field(fields, "looking for", "role")
      return ROLE_RE.test(v || body(text))
    },
  },
  {
    id: "location",
    field: "location",
    severity: "required",
    label: "Say where you are, or that you're remote",
    why: "#jobs is for Oklahoma or remote roles. Hiring managers filter on this first.",
    fix: "Add your city or region: “Edmond, OK” or “Tulsa, open to remote”.",
    detect: ({ text, fields }) => {
      const v = field(fields, "location")
      const scope = v || body(text)
      if (OK_PLACE_RE.test(scope)) return true
      const r = field(fields, "remote")
      return REMOTE_RE.test(scope) || REMOTE_RE.test(r) || REMOTE_YES_RE.test(r)
    },
    failNote: ({ text, fields }) => {
      const v = field(fields, "location")
      if (v && OTHER_STATE_RE.test(v) && !REMOTE_RE.test(body(text)))
        return "That location is outside Oklahoma. This channel takes Oklahoma or remote roles, so say if you are open to remote work."
      return null
    },
  },
  {
    id: "experience",
    field: "experience",
    severity: "strong",
    label: "Give your level and years",
    why: "Seniority decides which jobs fit. Early-career and career-changers do better saying so plainly.",
    fix: "One line: “9 years, team lead” or “Recent UCO grad, 2 internships” or “Career changer from teaching, 1 year of React”.",
    detect: ({ text, fields }) => {
      const v = field(fields, "experience")
      return EXPERIENCE_RE.test(v || body(text))
    },
  },
  {
    id: "skills",
    field: "technologies",
    severity: "strong",
    label: "List the tools you use",
    why: "Recruiters search for specific tools. “Full stack” alone doesn't match anything.",
    fix: "List three or more, most used first: “TypeScript, React, Node, Postgres, AWS”.",
    detect: ({ text, fields }) => {
      const strip = (t) => t.replace(/https?:\/\/\S+/g, " ")
      const v = strip(field(fields, "technologies", "stack", "tech", "skills"))
      const scope = v.trim() || strip(body(text))
      if (v.trim()) {
        const items = v
          .split(/[,;/|•]/)
          .map((x) => x.trim())
          .filter(Boolean)
        if (items.length >= MIN_TECH_TERMS) return true
      }
      return TECH_RES.filter(([, re]) => re.test(scope)).length >= MIN_TECH_TERMS
    },
  },
  {
    id: "work_style",
    field: "remote",
    severity: "strong",
    label: "Say remote, hybrid or in person",
    why: "It is the second thing a hiring manager filters on, and the only way they know a hybrid role could work.",
    fix: "“Remote preferred, hybrid in OKC is fine” or “On-site in Tulsa only”.",
    detect: ({ text, fields }) => {
      const v = field(fields, "remote")
      return Boolean(v) || WORK_STYLE_RE.test(body(text))
    },
  },
  {
    id: "job_type",
    field: "type",
    severity: "strong",
    label: "Say full-time, contract or part-time",
    why: "Contract roles and full-time roles go to different people. Without it, readers guess or skip.",
    fix: "“Full-time or contract (W2 or 1099)”. Add the line with the button below.",
    detect: ({ text, fields }) => {
      const v = field(fields, "type")
      return Boolean(v) || JOB_TYPE_RE.test(body(text))
    },
  },
  {
    id: "proof",
    field: "résumé/cv",
    severity: "strong",
    label: "Link to your work",
    why: "A link is how a reader checks you are real. LinkedIn, GitHub, a portfolio or a one-page résumé all work.",
    fix: "Paste one or two links, best first: your portfolio or GitHub, then LinkedIn. Make sure each one opens when signed out.",
    detect: ({ text, fields }) => {
      const v = field(
        fields,
        "résumé/cv",
        "resume/cv",
        "resume",
        "résumé",
        "cv",
        "portfolio",
        "links",
      )
      return LINK_RE.test(v) || LINK_RE.test(body(text))
    },
  },
  {
    id: "contact",
    field: "contact",
    severity: "strong",
    label: "Make replying easy",
    why: "Say how to reach you. One clear route gets more replies than three vague ones.",
    fix: "“DM me here” or “Email: you@example.com”. Pick an email you are fine with the public seeing.",
    detect: ({ text, fields }) => {
      const v = field(fields, "contact", "email")
      return Boolean(v) || CONTACT_RE.test(body(text))
    },
  },
  {
    id: "available",
    field: "available",
    severity: "nice",
    label: "Say when you can start",
    why: "“Available now” or “two weeks' notice” saves a round of questions.",
    fix: "“Available immediately” or “Starting in January”. Add the line with the button below.",
    detect: ({ text, fields }) => {
      const v = field(fields, "available", "availability")
      return Boolean(v) || AVAILABLE_RE.test(body(text))
    },
  },
  {
    id: "pay",
    field: "pay or rate",
    severity: "nice",
    label: "Give a pay or rate range",
    why: "A number filters out jobs you would turn down and shows you know your market. It is optional.",
    fix: "“$60-75/hr contract” or “$110k+ full-time”. Skip it if you would rather talk first.",
    detect: ({ text, fields }) => {
      const v = field(fields, "pay or rate", "pay", "rate")
      return Boolean(v) || PAY_RE.test(body(text))
    },
  },
  {
    id: "owned_work",
    field: "",
    severity: "strong",
    label: "Name one thing you built or improved",
    why: "Hiring managers who shortlisted from these threads compared real work, not skill lists. One concrete contribution is what a reader remembers.",
    fix: "One sentence: what you did, for whom, and the result. “Cut month-end close from 3 days to 4 hours.”",
    detect: ({ text }) => OWNED_RE.test(body(text)),
  },
  {
    id: "focus",
    field: "looking for",
    severity: "nice",
    label: "Narrow “open to anything”",
    why: "A peer can only refer you for something specific. “Open to anything” leaves them nothing to say.",
    fix: "Name a primary role and one or two close alternatives: “Backend engineer, would consider platform work”.",
    detect: ({ text }) => !OPEN_ANY_RE.test(body(text)),
  },
  {
    id: "length",
    field: "",
    severity: "strong",
    label: "Aim for a short paragraph or a few lines",
    why: "Too thin and there's nothing to act on. Too long and nobody reads past the first lines.",
    fix: `Between about ${MIN_CHARS} and ${MAX_CHARS} characters. Lead with the role and where you are, then the details.`,
    detect: ({ text }) => {
      const n = body(text)
        .replace(/https?:\/\/\S+/g, "")
        .replace(/\s+/g, " ")
        .trim().length
      return n >= MIN_CHARS && n <= MAX_CHARS
    },
  },
  {
    id: "placeholder",
    field: "",
    severity: "required",
    label: "Fill in or delete every blank line",
    why: "Empty template lines and [brackets] look unfinished, and readers stop trusting the rest.",
    fix: "Fill each line, or delete the ones you don't need. Nothing in [brackets] or <angle brackets> should be left.",
    detect: ({ text }) => {
      if (PLACEHOLDER_RE.test(text)) return false
      // "Willing to relocate" is accepted but never required or scored: Techlahoma
      // wants people to stay, so an empty line there is not a blank to fix.
      const blank = Object.entries(parseFields(text)).some(
        ([label, v]) => !v && !IGNORED_LABELS.includes(label),
      )
      return !blank
    },
  },
  {
    id: "pii",
    field: "",
    severity: "required",
    label: "Take out home address and phone number",
    why: "Hundreds of people can read this channel, and scammers read it too. A name, a link and one contact route is enough.",
    fix: "Delete the street address and phone number. Say “DM me” or use an email you don't mind sharing publicly.",
    detect: ({ text }) => !(PHONE_RE.test(text) || STREET_RE.test(text)),
  },
  {
    id: "hype",
    field: "",
    severity: "nice",
    label: "Swap buzzwords for proof",
    why: "“Passionate”, “team player” and “ninja” read as filler. A shipped project or a number reads as fact.",
    fix: "Replace each one with something you did: “cut deploy time from 40 to 8 minutes”.",
    detect: ({ text }) => !HYPE_RE.test(text),
  },
]

export const REQUIRED = CHECKS.filter((c) => c.severity === "required")

// ---------- public API ----------

const SEEK_MODS =
  "(?:(?:remote|hybrid|on-?site|full[- ]?time|part[- ]?time|pt|contract|freelance|junior|senior|entry[- ]level|mid[- ]level|new|or|and|[/,])\\s*)*"
const SEEK_NOUN = "(?:work|jobs?|roles?|positions?|opportunit\\w+|gigs?|employment|internships?)\\b"
const JOB_SEEKER_RE = new RegExp(
  [
    // "looking for work", "looking for a remote or hybrid role", "looking for pt or full time"
    `looking for (?!someone|anyone|people|candidates|folks|several|a few|talent|developers|engineers)(?:an? |my next |my first |any |some )?${SEEK_MODS}(?:[\\w/+#.-]+\\s+){0,3}?${SEEK_NOUN}`,
    "looking for (?:pt|full[- ]?time|part[- ]?time|contract|remote)(?: or | and |[.,!])",
    "looking for any [\\w/ -]{0,40}(?:jobs?|roles?|work|positions?)",
    "open to (?:work|w-?2|contract|full[- ]?time|part[- ]?time|new (?:roles?|opportunit\\w+)|opportunit\\w+|offers)",
    "seeking (?:an? )?(?:new )?(?:job|role|position|opportunit\\w+|employment|work)",
    "available for hire|hire me|job search|job hunt(?:ing)?|between jobs|pushing my resume|break(?:ing)? into",
    "(?:my )?(?:role|position) (?:was|got) (?:eliminated|cut)|laid off",
    "(?:wanting|hoping|trying) to (?:break|get hired|land|find (?:a|work|my))",
    "looking to (?:break|move|transition|pivot|get hired)",
  ].join("|"),
  "i",
)

// True when the text reads like someone looking for work, or already uses the
// "Who wants to be hired?" fields.
export function looksLikeJobSeeker(text) {
  if (!text || text.length < 20) return false
  if (JOB_SEEKER_RE.test(text)) return true
  const f = parseFields(text)
  const hn = [
    "location",
    "remote",
    "technologies",
    "stack",
    "résumé/cv",
    "resume/cv",
    "resume",
    "email",
    "contact",
  ]
  return hn.filter((l) => f[l]).length >= 3
}

// Run every check. Returns each check with `pass` and any `note`, plus the
// verdict used by the page: ready = required and strong all pass.
export function analyzeJobPost(text) {
  const fields = parseFields(text)
  const ctx = { text, fields }
  const results = CHECKS.map((c) => {
    const pass = Boolean(text.trim()) && c.detect(ctx)
    return {
      id: c.id,
      field: c.field,
      severity: c.severity,
      label: c.label,
      why: c.why,
      fix: c.fix,
      pass,
      note: !pass && c.failNote ? c.failNote(ctx) : null,
    }
  })
  const open = (sev) => results.filter((r) => r.severity === sev && !r.pass)
  const requiredOpen = open("required")
  const strongOpen = open("strong")
  return {
    results,
    next:
      results.find((r) => !r.pass && r.severity !== "nice") || results.find((r) => !r.pass) || null,
    requiredOpen,
    strongOpen,
    niceOpen: open("nice"),
    canPost: requiredOpen.length === 0,
    ready: requiredOpen.length === 0 && strongOpen.length === 0,
    done: results.filter((r) => r.pass).length,
    total: results.length,
  }
}

// Add a template line when the field is not in the text yet. Returns the new
// text and the character range of the new line's value, for the caret.
export function addField(text, label, line) {
  const fields = parseFields(text)
  if (label && Object.hasOwn(fields, label.toLowerCase())) return { text, caret: null }
  const trimmed = text.replace(/\s+$/, "")
  const next = `${trimmed}${trimmed ? "\n" : ""}${line}`
  return { text: next, caret: next.length }
}
