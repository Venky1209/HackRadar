// Goal search: free text -> filters + ranking, using a keyword/synonym map. No paid API.
// Every rule here also writes the human reason shown on the card, so results explain themselves.
import type { HackathonRow } from "@/lib/types";

const DAY = 86_400_000;

type Intent =
  | { kind: "hiring" }
  | { kind: "prize"; big: boolean }
  | { kind: "international" }
  | { kind: "india" }
  | { kind: "place"; label: string; pattern: RegExp }
  | { kind: "mode"; mode: "online" | "in-person" }
  | { kind: "theme"; label: string; pattern: RegExp }
  | { kind: "within"; label: string; days: number }
  | { kind: "students" };

export interface ParsedGoal {
  intents: Intent[];
  understood: string[]; // chips shown under the box: what we read from the text
  leftover: string[]; // words we did not map; they only boost, never filter
  sortByPrize: boolean;
}

export interface GoalMatch {
  hackathon: HackathonRow;
  score: number;
  reasons: string[];
}

// Order matters: longer phrases first, so "big cash" is read before "cash".
const PHRASES: Array<[RegExp, (m: RegExpMatchArray) => Intent]> = [
  [/\b(big|huge|large|massive|top) (cash|money|prize|prizes|pool|reward)s?\b/, () => ({ kind: "prize", big: true })],
  [/\b(placements?|ppo|pre[- ]?placement|internships?|intern|jobs?|hiring|career|interviews?|recruit\w*|offer)\b/, () => ({ kind: "hiring" })],
  [/\b(cash|money|prizes?|pool|rewards?|bounty|bounties|win big|paid)\b/, () => ({ kind: "prize", big: false })],
  [/\b(international|global|worldwide|abroad|foreign|overseas)\b/, () => ({ kind: "international" })],
  [/\b(india|indian|pan[- ]india)\b/, () => ({ kind: "india" })],
  [/\b(online|remote|virtual|from home|wfh)\b/, () => ({ kind: "mode", mode: "online" })],
  [/\b(offline|in[- ]person|on[- ]?site|on campus|physical|venue)\b/, () => ({ kind: "mode", mode: "in-person" })],
  [/\b(today|tonight|in 24 hours)\b/, () => ({ kind: "within", label: "closes today", days: 1 })],
  [/\b(closing soon|last chance|urgent|ending soon|this weekend|in 3 days)\b/, () => ({ kind: "within", label: "closes in 3 days", days: 3 })],
  [/\b(this week|next 7 days|in a week)\b/, () => ({ kind: "within", label: "closes this week", days: 7 })],
  [/\b(this month|next 30 days|in a month)\b/, () => ({ kind: "within", label: "closes this month", days: -1 })],
  [/\b(next month)\b/, () => ({ kind: "within", label: "closes by next month", days: -2 })],
  [/\b(students?|college|undergrad|beginners?|first hackathon|freshers?)\b/, () => ({ kind: "students" })],
];

const PLACES: Array<[string, RegExp]> = [
  ["Chennai", /\bchennai|madras\b/],
  ["Bengaluru", /\bbengaluru|bangalore|blr\b/],
  ["Delhi NCR", /\bdelhi|ncr|noida|gurugram|gurgaon\b/],
  ["Mumbai", /\bmumbai|bombay\b/],
  ["Hyderabad", /\bhyderabad\b/],
  ["Pune", /\bpune\b/],
  ["Kolkata", /\bkolkata|calcutta\b/],
  ["United States", /\busa|united states|america|\bus\b/],
  ["United Kingdom", /\buk|united kingdom|britain|london\b/],
  ["Canada", /\bcanada|toronto|vancouver\b/],
  ["Europe", /\beurope|eu\b/],
  ["Singapore", /\bsingapore\b/],
];

const EUROPE = /germany|france|spain|italy|netherlands|sweden|finland|austria|greece|hungary|estonia|united kingdom|ireland|poland|portugal|switzerland|belgium|denmark|norway/i;

const THEMES: Array<[string, RegExp, RegExp]> = [
  // [label, words in the query, words in the event]
  ["AI", /\b(ai|ml|machine learning|genai|gen ai|llms?|agents?|deep learning|data science)\b/, /\b(ai|a\.i\.|ml|machine learning|artificial intelligence|genai|llm|agent|deep learning|data science)\b/i],
  ["Web3", /\b(web3|blockchain|crypto|defi|ethereum|solana|nft)\b/, /\b(web3|blockchain|crypto|defi|ethereum|eth|solana|nft)\b/i],
  ["Security", /\b(security|cyber|ctf|hacking|infosec)\b/, /\b(security|cyber|ctf|ethical hacking|osint|forensic)\w*/i],
  ["Health", /\b(health|medical|healthcare|medtech|biotech)\b/, /\b(health|medical|healthcare|medtech|biotech|clinical)\w*/i],
  ["Fintech", /\b(fintech|finance|banking|payments?)\b/, /\b(fintech|finance|banking|payment)\w*/i],
  ["Climate", /\b(climate|sustainability|green|environment|energy)\b/, /\b(climate|sustainab|green|environment|energy)\w*/i],
  ["Games", /\b(games?|gaming|game jam|gamedev)\b/, /\b(game|gaming|gamedev)\w*/i],
  ["Hardware", /\b(hardware|iot|robots?|robotics|embedded|electronics|drones?)\b/, /\b(hardware|iot|internet of things|robot|embedded|electronic)\w*/i],
  ["Web", /\b(web|frontend|fullstack|full stack)\b/, /\b(web|frontend|full ?stack)\b/i],
  ["Mobile", /\b(mobile|android|ios|app dev)\b/, /\b(mobile|android|ios)\b/i],
  ["Education", /\b(edtech|education)\b/, /\b(edtech|education)\w*/i],
  ["Social good", /\b(social good|impact|ngo|civic)\b/, /\b(social good|impact|civic|ngo)\b/i],
];

const STOP = new Set(
  "a an the and or for to in on of with at by me my i im i'm want looking look find some any something that this hackathon hackathons hack event events which can please good best new".split(" "),
);

export function parseGoal(raw: string): ParsedGoal {
  let text = ` ${raw.toLowerCase().replace(/[^a-z0-9$₹\s'-]/g, " ")} `;
  const intents: Intent[] = [];
  const understood: string[] = [];

  const take = (pattern: RegExp) => {
    const match = text.match(pattern);
    if (match) text = text.replace(pattern, " ");
    return match;
  };

  for (const [pattern, make] of PHRASES) {
    const match = take(pattern);
    if (!match) continue;
    const intent = make(match);
    // "big cash" and "cash" both map to prize: keep only the first (stronger) one.
    if (intent.kind === "prize" && intents.some((i) => i.kind === "prize")) continue;
    if (intent.kind === "within" && intents.some((i) => i.kind === "within")) continue;
    intents.push(intent);
  }
  for (const [label, pattern] of PLACES) {
    if (take(pattern)) intents.push({ kind: "place", label, pattern });
  }
  for (const [label, queryPattern, eventPattern] of THEMES) {
    if (take(queryPattern)) intents.push({ kind: "theme", label, pattern: eventPattern });
  }

  for (const intent of intents) {
    switch (intent.kind) {
      case "hiring":
        understood.push("Hiring or internship signal");
        break;
      case "prize":
        understood.push(intent.big ? "Big prize, biggest first" : "Cash prize listed");
        break;
      case "international":
        understood.push("Open worldwide or abroad");
        break;
      case "india":
        understood.push("In India");
        break;
      case "place":
        understood.push(intent.label);
        break;
      case "mode":
        understood.push(intent.mode === "online" ? "Online" : "In person");
        break;
      case "theme":
        understood.push(`Theme: ${intent.label}`);
        break;
      case "within":
        understood.push(intent.label[0].toUpperCase() + intent.label.slice(1));
        break;
      case "students":
        understood.push("Students welcome (ranked up)");
        break;
    }
  }

  const leftover = text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOP.has(w));

  return { intents, understood, leftover, sortByPrize: intents.some((i) => i.kind === "prize") };
}

export function closesAt(h: HackathonRow) {
  return new Date(h.deadline || h.end_date).getTime();
}

export function daysLeft(h: HackathonRow, now = Date.now()) {
  return Math.max(0, Math.ceil((closesAt(h) - now) / DAY));
}

function closesLabel(days: number) {
  if (days <= 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `Closes in ${days} days`;
}

function haystack(h: HackathonRow) {
  return `${h.title} ${h.description} ${(h.themes || []).join(" ")} ${h.organiser ?? ""}`;
}

function withinLimit(days: number, now: number) {
  const date = new Date(now);
  if (days === -1) return new Date(date.getFullYear(), date.getMonth() + 1, 1).getTime();
  if (days === -2) return new Date(date.getFullYear(), date.getMonth() + 2, 1).getTime();
  return now + days * DAY;
}

const BIG_PRIZE_USD = 5000;

export function rankByGoal(rows: HackathonRow[], goal: ParsedGoal, now = Date.now()): GoalMatch[] {
  const matches: GoalMatch[] = [];

  for (const h of rows) {
    const reasons: string[] = [];
    let score = 0;
    let keep = true;
    const where = `${h.location} ${h.city ?? ""} ${h.country ?? ""}`.toLowerCase();

    for (const intent of goal.intents) {
      if (!keep) break;
      switch (intent.kind) {
        case "hiring":
          if (h.hiring_signal || h.ppo_possible) reasons.push(`Hiring: mentions ${h.hiring_signal ?? "internship or PPO"}`);
          else keep = false;
          break;
        case "prize": {
          const usd = h.prize_usd ?? 0;
          if (usd <= 0 || (intent.big && usd < BIG_PRIZE_USD)) keep = false;
          else reasons.push(`Prize ${h.prize_pool}${h.prize_currency && h.prize_currency !== "USD" ? ` (about $${usd.toLocaleString("en-US")})` : ""}`);
          break;
        }
        case "international":
          if (h.global) reasons.push("Online, open worldwide");
          else if (h.country && h.country !== "India") reasons.push(`Abroad: ${h.country}`);
          else keep = false;
          break;
        case "india":
          if (h.country === "India" || /india/i.test(where)) reasons.push(`In India${h.city ? `: ${h.city}` : ""}`);
          else keep = false;
          break;
        case "place": {
          const hit =
            intent.label === "Europe" ? EUROPE.test(h.country ?? "") : intent.pattern.test(where) || h.country === intent.label;
          if (hit) reasons.push(`In ${h.city && intent.label !== h.city ? `${h.city}, ` : ""}${intent.label}`);
          else keep = false;
          break;
        }
        case "mode":
          if (h.mode === intent.mode || h.mode === "hybrid") reasons.push(h.mode === "hybrid" ? "Hybrid" : intent.mode === "online" ? "Online" : "In person");
          else keep = false;
          break;
        case "theme":
          if (intent.pattern.test(haystack(h))) reasons.push(`Theme: ${intent.label}`);
          else keep = false;
          break;
        case "within":
          if (closesAt(h) < withinLimit(intent.days, now)) reasons.push(closesLabel(daysLeft(h, now)));
          else keep = false;
          break;
        case "students":
          if (h.students) {
            reasons.push("Students welcome");
            score += 2;
          }
          break;
      }
    }
    if (!keep) continue;

    // Unmapped words only lift matching events; they never hide anything.
    const text = haystack(h).toLowerCase();
    const hits = goal.leftover.filter((w) => text.includes(w.replace(/(es|s)$/, "")));
    if (hits.length) {
      score += hits.length * 3;
      reasons.push(`Mentions "${hits.join('", "')}"`);
    }

    if (!reasons.some((r) => r.startsWith("Closes"))) reasons.push(closesLabel(daysLeft(h, now)));
    matches.push({ hackathon: h, score, reasons });
  }

  return matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (goal.sortByPrize) return (b.hackathon.prize_usd ?? 0) - (a.hackathon.prize_usd ?? 0);
    return closesAt(a.hackathon) - closesAt(b.hackathon);
  });
}

// Never leave the user at zero: drop the least important filters one at a time and say which.
// Time and format go first; what the user is really after (hiring, prize, theme) goes last.
const DROP_ORDER: Intent["kind"][] = ["within", "mode", "students", "place", "india", "international", "prize", "theme", "hiring"];

export function searchGoal(rows: HackathonRow[], raw: string, now = Date.now()) {
  const goal = parseGoal(raw);
  let matches = rankByGoal(rows, goal, now);
  const dropped: string[] = [];
  let pairs = goal.intents.map((intent, i) => ({ intent, label: goal.understood[i] }));
  for (const kind of DROP_ORDER) {
    if (matches.length > 0 || pairs.length <= 1) break;
    const gone = pairs.filter((p) => p.intent.kind === kind);
    if (!gone.length) continue;
    pairs = pairs.filter((p) => p.intent.kind !== kind);
    dropped.push(...gone.map((p) => p.label));
    matches = rankByGoal(rows, { ...goal, intents: pairs.map((p) => p.intent) }, now);
  }
  return { goal, matches, dropped };
}

export const GOAL_EXAMPLES = ["placement", "big cash", "international", "AI online this month", "Chennai students", "web3 closing soon"];
