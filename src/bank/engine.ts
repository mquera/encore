// Free, offline fan chat: reads what the streamer said, works out the topics and
// whether they greeted, asked something or went quiet, and picks matching
// comments from the bank.

import topicsData from "../data/topics.json";
import { randomGift } from "../data/gifts";
import { randomHandle } from "../data/fans";
import type { FanComment } from "../ai/schema";
import type { Lang, Mood } from "../lib/store";
import { localEntries, normalize, seedEntries, type BankEntry } from "./store";
import { BUILTIN } from "./builtin";

const TOPIC_WORDS = new Map<string, string>();
for (const [topic, words] of Object.entries(topicsData.topics)) {
  for (const w of words) TOPIC_WORDS.set(normalize(w), topic);
}

const QUESTION_START = /^(que|qué|como|cómo|por que|porque|cual|cuál|quien|quién|donde|dónde|cuando|cuándo|cuanto|cuántos?|what|how|why|who|where|when|which|do you|are you|have you|did you|can you|would you|què|com|per que|per què|quin|quina|qui|quan|quant|sabeu|sabéis|teniu|tenéis|us agrada|os gusta|te gusta|vosotros|vosaltres|you guys)\b/;
const QUESTION_ANY = /\?|\b(decidme|decime|contadme|tell me|let me know|guess|adivinad|endevineu|digueu|que opinais|que opinan|what do you think|que en penseu|votad|vote)\b/;
const GREETING = /\b(hola|holaa+|hello|hi|hey|buenas|bon dia|bona tarda|bona nit|buenos dias|buenas tardes|buenas noches|good morning|good evening|bienvenid[oa]s?|benvinguts?|welcome|que tal|com esteu|como estais|como estan|how are you)\b/;
const GOODBYE = /\b(adios|adeu|bye|me voy|marxo|chao|ciao|see you|hasta luego|fins aviat|nos vemos|ens veiem|good night everyone|me despido)\b/;
const LAUGH = /\b(jaja+|jeje+|haha+|xd+|lol|lmao)\b/;

export interface Signals {
  topics: string[];
  question: boolean;
  greeting: boolean;
  goodbye: boolean;
  laugh: boolean;
  silent: boolean;
}

export function analyze(recent: string, silentFor: number): Signals {
  const text = normalize(recent);
  const counts = new Map<string, number>();
  for (const word of text.split(" ")) {
    const t = TOPIC_WORDS.get(word);
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const topics = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  const lastSentence = text.split(/[.!?]/).filter(Boolean).pop() ?? "";
  const tail = text.split(" ").slice(-14).join(" ");
  return {
    topics,
    question: QUESTION_ANY.test(text) || QUESTION_START.test(lastSentence.trim()) || QUESTION_START.test(tail),
    greeting: GREETING.test(text),
    goodbye: GOODBYE.test(text),
    laugh: LAUGH.test(text),
    silent: silentFor > 12_000,
  };
}

type Pool = BankEntry[];

export class BankEngine {
  private byLang: Record<"es" | "en", { all: Pool; topic: Map<string, Pool>; intent: Map<string, Pool> }> = {
    es: { all: [], topic: new Map(), intent: new Map() },
    en: { all: [], topic: new Map(), intent: new Map() },
  };
  private used = new Set<string>();
  size = 0;

  static async load(): Promise<BankEngine> {
    const e = new BankEngine();
    const [seed, local] = await Promise.all([seedEntries(), localEntries()]);
    const seen = new Set<string>();
    for (const entry of [...local, ...seed, ...BUILTIN]) {
      const key = normalize(entry.t);
      if (!key || seen.has(key) || (entry.l !== "es" && entry.l !== "en")) continue;
      seen.add(key);
      e.add(entry);
    }
    e.size = seen.size;
    return e;
  }

  private add(entry: BankEntry) {
    const idx = this.byLang[entry.l];
    idx.all.push(entry);
    for (const k of entry.k) (idx.topic.get(k) ?? idx.topic.set(k, []).get(k)!).push(entry);
    (idx.intent.get(entry.i) ?? idx.intent.set(entry.i, []).get(entry.i)!).push(entry);
  }

  /** n comments for the current moment of the live. */
  pick(n: number, lang: Lang, mood: Mood, s: Signals, allowGifts: boolean): FanComment[] {
    const out: FanComment[] = [];
    for (let i = 0; i < n; i++) {
      const l: "es" | "en" = lang === "mix" ? (Math.random() < 0.75 ? "en" : "es") : lang;
      const entry = this.choose(l, mood, s);
      if (!entry) break;
      this.used.add(entry.t);
      out.push({
        user: randomHandle(),
        text: entry.t,
        lang: entry.l,
        intent: entry.i,
        topics: entry.k,
        gift: allowGifts && Math.random() < (entry.i === "compliment" ? 0.2 : 0.1) ? randomGift().id : "none",
        follows: Math.random() < (entry.i === "compliment" || entry.i === "agree" ? 0.15 : 0.06),
      });
    }
    return out;
  }

  private choose(l: "es" | "en", mood: Mood, s: Signals): BankEntry | undefined {
    const idx = this.byLang[l];
    const r = Math.random();
    let pool: Pool | undefined;

    if (s.greeting && r < 0.35) pool = idx.intent.get("greeting");
    else if (s.goodbye && r < 0.5) pool = idx.intent.get("goodbye");
    else if (s.silent && r < 0.5) pool = idx.intent.get("silence");
    else if (s.laugh && r < 0.25) pool = idx.intent.get("laugh");
    else if (s.question && r < 0.6) {
      // Answers about what they asked, otherwise any answer/opinion.
      const topical = s.topics.flatMap((t) => idx.topic.get(t) ?? []).filter((e) => ANSWERISH.has(e.i));
      pool = topical.length > 3 ? topical : [...(idx.intent.get("answer") ?? []), ...(idx.intent.get("agree") ?? []), ...(idx.intent.get("disagree") ?? [])];
    } else if (s.topics.length && r < 0.75) {
      const t = s.topics[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * s.topics.length)];
      pool = idx.topic.get(t);
    }

    if (!pool || pool.length < 2) pool = idx.topic.get("general") ?? idx.all;
    // Greetings, goodbyes and "are you there?" only fit their own moment.
    if (!(s.greeting || s.goodbye || s.silent)) {
      const neutral = pool.filter((e) => !CONTEXTUAL.has(e.i));
      if (neutral.length >= 2) pool = neutral;
    }
    pool = moodFilter(pool, mood);
    return pickUnused(pool, this.used) ?? pool[Math.floor(Math.random() * pool.length)];
  }
}

const ANSWERISH = new Set(["answer", "agree", "disagree", "reaction", "tease"]);
const CONTEXTUAL = new Set(["greeting", "goodbye", "silence"]);

function moodFilter(pool: Pool, mood: Mood): Pool {
  if (mood === "mixed") return pool;
  const keep = pool.filter((e) =>
    mood === "supportive" ? e.i !== "tease" && e.i !== "disagree" : Math.random() < (e.i === "compliment" ? 0.4 : 1),
  );
  return keep.length >= 2 ? keep : pool;
}

function pickUnused(pool: Pool, used: Set<string>): BankEntry | undefined {
  for (let tries = 0; tries < 12; tries++) {
    const e = pool[Math.floor(Math.random() * pool.length)];
    if (e && !used.has(e.t)) return e;
  }
  return undefined;
}
