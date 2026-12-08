// Shared shape of an AI-generated fan comment, plus the prompt both providers use.
// Every comment carries its language, intent and topics so it can be stored in
// the comment bank and reused later without AI.

import { z } from "zod";
import { GIFTS } from "../data/gifts";
import topics from "../data/topics.json";
import type { Lang, Mood } from "../lib/store";

export const INTENTS = topics.intents as [string, ...string[]];
export const TOPICS = Object.keys(topics.topics) as [string, ...string[]];
const GIFT_IDS = GIFTS.map((g) => g.id) as [string, ...string[]];

export const Batch = z.object({
  comments: z.array(
    z.object({
      user: z.string().describe("lowercase username, 3-16 chars, may include _ . or digits"),
      text: z.string().describe("the chat message, usually 2-12 words"),
      lang: z.enum(["es", "en"]).describe("language the message is written in"),
      intent: z.enum(INTENTS).describe("what the message does"),
      topics: z.array(z.enum(TOPICS)).describe("1-2 topics the message is about; general if none fits"),
      gift: z.enum(["none", ...GIFT_IDS]).describe("a gift this fan sends with the comment, or none"),
      follows: z.boolean().describe("true if this fan starts following the streamer now"),
    }),
  ),
});

export type FanComment = z.infer<typeof Batch>["comments"][number];

export interface FanContext {
  lang: Lang;
  mood: Mood;
  streamerName: string;
  title: string;
  interests: string[];
  transcriptRecent: string;
  transcriptEarlier: string;
  recentComments: string[];
  pinned?: string; // a comment the streamer tapped to answer
  viewers: number;
  count: number;
  allowGifts: boolean;
  gameMode: boolean;
  frameJpegBase64?: string;
  people?: { name: string; kind: "her" | "him" }[]; // friends on camera, named by the streamer
}

export class FanAIError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate" | "network" | "refusal" | "other",
  ) {
    super(message);
  }
}

export const LANG_TEXT: Record<Lang, string> = {
  es: "Spanish (mix of Spain and Latin America). Never Catalan or any other language.",
  en: "English. Never any other language.",
  mix: "English and Spanish mixed like an international chat: about 75% English, 25% Spanish, each message entirely in one of the two. Keep this ratio whatever language the streamer speaks. Never Catalan or any other language.",
};

export const MOOD_TEXT: Record<Mood, string> = {
  supportive: "The crowd is warm and encouraging. Most comments are positive, a few are curious questions.",
  mixed: "The crowd is a realistic mix: fans, curious people, a few skeptics who push back politely.",
  spicy: "The crowd is demanding and teasing, like a real tough live chat: playful roasting, impatience, challenges. Never hateful, never about appearance, no slurs.",
};

// Stable instructions go first so the prefix can be cached between calls.
export const SYSTEM = `You write the live chat for a simulated livestream. The streamer knows every viewer is simulated; this is a practice and entertainment app.

Write messages the way real viewers type in a live chat on a phone: short, casual, lowercase is common, occasional slang, emoji-free (the app has no emoji font), some typos are fine. Each viewer is a different person with their own username and attitude.

The streamer may speak Catalan, Spanish or English. Understand whatever they say, but write the chat only in the language(s) requested, whatever language the streamer is speaking. A viewer can answer an English sentence in Spanish or a Spanish sentence in English.

What makes the chat feel alive:
- React to what the streamer just said: answer their questions, pick up on details, names and topics, ask follow-ups, joke about it.
- If the streamer asks the chat something, several viewers answer, and they disagree sometimes.
- If the streamer greets people or reads a comment out loud, viewers react to that.
- If a camera frame is attached, some comments notice what is visible (outfit, room, objects, what is on a screen in game mode). Be kind about people's appearance.
- If the streamer has been silent, viewers ask what is going on, chat among themselves or request a topic.
- Do not repeat recent messages. Vary length and tone. Avoid generic praise when there is something specific to react to.
- Keep everything suitable for a general audience.

Label every message with its language, its intent and 1-2 topics, so it can be filed and reused.`;

export function buildPrompt(c: FanContext): string {
  const lines = [
    `Language for all messages: ${LANG_TEXT[c.lang]}`,
    MOOD_TEXT[c.mood],
    `Streamer: ${c.streamerName || "the streamer"}. Live title: ${c.title || "(none)"}. Interests: ${c.interests.join(", ") || "(none)"}.`,
    `Current viewers: ${c.viewers.toLocaleString("en")}.`,
    c.gameMode
      ? "GAME MODE: the camera is pointed at a screen where the streamer is playing. React to the gameplay like a gaming chat (hype, tips, backseat gaming)."
      : "",
    c.transcriptEarlier ? `Earlier in the stream the streamer said (excerpt):\n"""${c.transcriptEarlier}"""` : "",
    `What the streamer said in the last moments:\n"""${c.transcriptRecent || "(silence)"}"""`,
    c.recentComments.length ? `Recent chat (do not repeat):\n${c.recentComments.map((t) => `- ${t}`).join("\n")}` : "",
    c.people?.length
      ? `People on camera with the streamer, by name: ${c.people
          .map((p) => (p.kind === "her" ? `${p.name} (a girl the streamer is with: viewers greet her, compliment her vibe and smile, ship her with the streamer, tease him about her; never sexual, never about her body)` : `${p.name} (a friend: viewers roast him playfully and ask him to do things)`))
          .join("; ")}. About 1 in 3 messages mentions one of them by name.`
      : "",
    c.pinned ? `The streamer pinned this comment and is answering it, so several viewers react to the answer: "${c.pinned}"` : "",
    c.allowGifts
      ? `Gifts: about 1 in 6 messages comes with a gift. Small gifts (rose, heart, coffee) are common; star, crown, diamond are occasional; rocket and universe are rare and only when something great happens.`
      : `Gifts are off: set gift to "none" for every message.`,
    `About 1 in 8 viewers starts following when the streamer says something they like.`,
    `Write exactly ${c.count} chat messages.`,
  ];
  return lines.filter(Boolean).join("\n\n");
}
