// Fan identities and the offline comment bank used when there is no API key
// or the AI call fails.

import type { Lang, Mood } from "../lib/store";

const FIRST = [
  "laia", "marc", "nuria", "pol", "jana", "arnau", "carla", "biel", "martina", "oriol",
  "lucia", "dani", "sara", "hugo", "irene", "alex", "noa", "leo", "emma", "pau",
  "mia", "nico", "vale", "joel", "aina", "teo", "zoe", "iker", "ona", "max",
];
const SUFFIX = ["", "_", ".", "x", "xx", "_oficial", "_vibes", "99", "07", "_bcn", "_mad", "_23", "lol", "_ok", "_fan"];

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

type Bank = Record<Mood, string[]>;

const BANK: Record<Lang, Bank & { greet: string[]; follow: string[] }> = {
  ca: {
    greet: ["hola {name}!!", "acabo d'arribar", "bona nit des de Girona", "holaaa", "salutacions des de Lleida", "primer cop que et veig"],
    follow: ["et segueixo ja", "nou seguidor aquí", "seguit!!"],
    supportive: [
      "m'encanta com parles", "quina energia!", "ets molt natural", "segueix així",
      "tens molt de carisma", "jajaja que bo", "això és contingut de qualitat", "t'estic escoltant",
      "quin bon rotllo", "estàs brillant avui", "m'has alegrat el dia", "més directes així si us plau",
    ],
    mixed: [
      "interessant", "i què més?", "no ho veig clar", "explica-ho millor", "ok ok", "hmm",
      "això ja ho havies dit", "jajaja", "doncs jo no hi estic d'acord", "i el so?",
    ],
    spicy: [
      "va, que t'adorms", "més ritme!!", "no em convences", "això és avorrit, sorprèn-me",
      "segur?", "no t'ho creus ni tu", "més volum", "canvia de tema",
    ],
  },
  es: {
    greet: ["hola {name}!!", "acabo de llegar", "saludos desde Madrid", "holaaa", "hola desde México", "primera vez que te veo"],
    follow: ["ya te sigo", "nuevo seguidor aquí", "seguido!!"],
    supportive: [
      "me encanta cómo hablas", "qué energía!", "eres muy natural", "sigue así",
      "tienes mucho carisma", "jajaja qué bueno", "esto es contenido de calidad", "te estoy escuchando",
      "qué buen rollo", "estás brillante hoy", "me alegraste el día", "más directos así porfa",
    ],
    mixed: [
      "interesante", "¿y qué más?", "no lo veo claro", "explícalo mejor", "ok ok", "mmm",
      "eso ya lo dijiste", "jajaja", "pues yo no estoy de acuerdo", "¿y el audio?",
    ],
    spicy: [
      "venga que te duermes", "más ritmo!!", "no me convences", "esto es aburrido, sorpréndeme",
      "¿seguro?", "no te lo crees ni tú", "más volumen", "cambia de tema",
    ],
  },
  en: {
    greet: ["hi {name}!!", "just got here", "hello from London", "heyyy", "hi from Texas", "first time catching your live"],
    follow: ["followed!", "new follower here", "just hit follow"],
    supportive: [
      "love how you talk", "the energy!", "you're so natural", "keep going",
      "so much charisma", "lmao that's good", "quality content", "listening",
      "great vibes", "you're glowing today", "made my day", "more lives like this pls",
    ],
    mixed: [
      "interesting", "and then?", "not sure about that", "explain more", "ok ok", "hmm",
      "you said that already", "lol", "i don't agree tbh", "audio ok?",
    ],
    spicy: [
      "wake up lol", "faster!!", "not convinced", "boring, surprise me",
      "sure?", "you don't even believe that", "louder", "change the topic",
    ],
  },
};

function pick<T>(a: T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

export function offlineComment(lang: Lang, mood: Mood, name: string): string {
  const b = BANK[lang];
  const r = Math.random();
  if (r < 0.12) return pick(b.greet).replace("{name}", name || "");
  if (mood === "supportive") return pick(r < 0.9 ? b.supportive : b.mixed);
  if (mood === "mixed") return pick(r < 0.55 ? b.supportive : b.mixed);
  return pick(r < 0.35 ? b.supportive : r < 0.65 ? b.mixed : b.spicy);
}

export function followLine(lang: Lang): string {
  return pick(BANK[lang].follow);
}
