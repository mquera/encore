// Fills the comment bank with Gemini: each request asks for a large batch of
// reusable comments for one situation (language x mood x topic x what the
// streamer is doing). Used by the Settings button and by `npm run harvest`.

import type { Part } from "@google/genai";
import { generate } from "../ai/gemini";
import { MOOD_TEXT, TOPICS, type FanComment } from "../ai/schema";
import type { GeminiModelId, Mood } from "../lib/store";

const SITUATIONS = [
  "is talking about {topic}",
  "asks the chat a question about {topic}",
  "tells a funny story about {topic}",
  "gives a strong opinion about {topic}",
  "just started the live and greets everyone",
  "has been silent for a while",
  "is saying goodbye and ending the live",
  "reads a comment out loud and thanks the viewer",
  "is a bit nervous and says it's their first time doing this",
] as const;

const MOODS: Mood[] = ["supportive", "mixed", "spicy"];

export interface Scenario {
  lang: "es" | "en";
  mood: Mood;
  topic: string;
  situation: string;
}

export function randomScenario(): Scenario {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
  const topic = pick(TOPICS.filter((t) => t !== "general"));
  return { lang: Math.random() < 0.75 ? "en" : "es", mood: pick(MOODS), topic, situation: pick(SITUATIONS) };
}

export function scenarioPrompt(s: Scenario, count: number): string {
  const situation = s.situation.replace("{topic}", s.topic.replace("_", " "));
  return [
    `Write ${count} different live chat messages for this moment of a livestream: the streamer ${situation}.`,
    `Language: ${s.lang === "es" ? "Spanish (mix of Spain and Latin America)" : "English"} only.`,
    MOOD_TEXT[s.mood],
    `These messages go into a bank and will be reused in other lives whenever a streamer is in this same situation. So they must make sense without knowing the exact words the streamer said: react to the topic and the situation, not to invented details. No streamer names.`,
    `Cover many intents: greetings, short reactions, laughs, questions to the streamer, answers to a question, agreeing, disagreeing, compliments, teasing, requests. Mix very short (1-3 words) and longer (up to 15 words) messages. No two messages alike.`,
    `Label each one with its language, intent and topics (use "${s.topic}" when it is about that, "general" when it fits any stream). Set gift to "none" and follows to false.`,
  ].join("\n\n");
}

export async function harvestOnce(apiKey: string, model: GeminiModelId, count = 60, signal?: AbortSignal): Promise<FanComment[]> {
  const parts: Part[] = [{ text: scenarioPrompt(randomScenario(), count) }];
  return generate(apiKey, model, parts, signal);
}
