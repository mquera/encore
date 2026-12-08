// Fan identities.

const FIRST = [
  "laia", "marc", "nuria", "pol", "jana", "carla", "lucia", "dani", "sara", "hugo",
  "irene", "alex", "noa", "leo", "emma", "mia", "nico", "vale", "joel", "teo",
  "zoe", "iker", "max", "sofi", "mateo", "jake", "emily", "liam", "olivia", "noah",
  "ava", "ethan", "chloe", "ryan", "grace", "diego", "camila", "santi", "vale", "pablo",
];
const SUFFIX = ["", "_", ".", "x", "xx", "_oficial", "_vibes", "99", "07", "_mx", "_mad", "_23", "lol", "_ok", "_fan", "_uk", "_tx"];

export function randomHandle(): string {
  const f = FIRST[Math.floor(Math.random() * FIRST.length)];
  const s = SUFFIX[Math.floor(Math.random() * SUFFIX.length)];
  const n = Math.random() < 0.4 ? String(Math.floor(Math.random() * 999)) : "";
  return `${f}${s}${n}`;
}

export function avatarColor(handle: string): string {
  let h = 0;
  for (const c of handle) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 70% 55%)`;
}

const FOLLOW = {
  es: ["ya te sigo", "nuevo seguidor aquí", "seguido!!"],
  en: ["followed!", "new follower here", "just hit follow"],
};

export function followLine(lang: "es" | "en"): string {
  const a = FOLLOW[lang];
  return a[Math.floor(Math.random() * a.length)];
}
