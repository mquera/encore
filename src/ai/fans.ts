// Generates batches of fan comments (and gifts) with Claude, based on what the
// streamer is saying and, optionally, a frame from the camera.
//
// The app runs only on the owner's phone, so the API key is entered in
// Settings, kept in localStorage and sent straight to the Anthropic API.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { GIFTS } from "../data/gifts";
import type { Lang, ModelId, Mood } from "../lib/store";

const GIFT_IDS = GIFTS.map((g) => g.id) as [string, ...string[]];

const Batch = z.object({
  comments: z.array(
    z.object({
      user: z.string().describe("lowercase username, 3-16 chars, may include _ . or digits"),
      text: z.string().describe("the chat message, usually 2-12 words"),
      gift: z.enum(["none", ...GIFT_IDS]).describe("a gift this fan sends with the comment, or none"),
      follows: z.boolean().describe("true if this fan starts following the streamer now"),
    }),
  ),
});

export type FanComment = z.infer<typeof Batch>["comments"][number];

export interface FanContext {
  apiKey: string;
  model: ModelId;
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
}

export class FanAIError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate" | "network" | "refusal" | "other",
  ) {
    super(message);
  }
}

const LANG_NAME: Record<Lang, string> = { ca: "Catalan", es: "Spanish (Spain)", en: "English" };

const MOOD_TEXT: Record<Mood, string> = {
  supportive: "The crowd is warm and encouraging. Most comments are positive, a few are curious questions.",
  mixed: "The crowd is a realistic mix: fans, curious people, a few skeptics who push back politely.",
  spicy: "The crowd is demanding and teasing, like a real tough live chat: playful roasting, impatience, challenges. Never hateful, never about appearance, no slurs.",
};

// Stable instructions go first so the prefix can be cached between calls.
const SYSTEM = `You write the live chat for a simulated livestream. The streamer knows every viewer is simulated; this is a practice and entertainment app.

Write messages the way real viewers type in a live chat on a phone: short, casual, lowercase is common, occasional slang, emoji-free (the app has no emoji font), some typos are fine. Each viewer is a different person with their own username and attitude.

What makes the chat feel alive:
- React to what the streamer just said: answer their questions, pick up on details, names and topics, ask follow-ups, joke about it.
- If the streamer asks the chat something, several viewers answer, and they disagree sometimes.
- If the streamer greets people or reads a comment out loud, viewers react to that.
- If a camera frame is attached, some comments notice what is visible (outfit, room, objects, what is on a screen in game mode). Be kind about people's appearance.
- If the streamer has been silent, viewers ask what is going on, chat among themselves or request a topic.
- Do not repeat recent messages. Vary length and tone. Avoid generic praise when there is something specific to react to.
- Keep everything suitable for a general audience.`;

let client: Anthropic | null = null;
let clientKey = "";

function getClient(apiKey: string): Anthropic {
  if (!client || clientKey !== apiKey) {
    // Personal, single-device app: the key belongs to the owner and stays on their phone.
    client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 30_000 });
    clientKey = apiKey;
  }
  return client;
}

function buildPrompt(c: FanContext): string {
  const lines = [
    `Language for all messages: ${LANG_NAME[c.lang]}.`,
    MOOD_TEXT[c.mood],
    `Streamer: ${c.streamerName || "the streamer"}. Live title: ${c.title || "(none)"}. Interests: ${c.interests.join(", ") || "(none)"}.`,
    `Current viewers: ${c.viewers.toLocaleString("en")}.`,
    c.gameMode
      ? "GAME MODE: the camera is pointed at a screen where the streamer is playing. React to the gameplay like a gaming chat (hype, tips, backseat gaming)."
      : "",
    c.transcriptEarlier ? `Earlier in the stream the streamer said (summary-length excerpt):\n"""${c.transcriptEarlier}"""` : "",
    `What the streamer said in the last moments:\n"""${c.transcriptRecent || "(silence)"}"""`,
    c.recentComments.length ? `Recent chat (do not repeat):\n${c.recentComments.map((t) => `- ${t}`).join("\n")}` : "",
    c.pinned ? `The streamer pinned this comment and is answering it, so several viewers react to the answer: "${c.pinned}"` : "",
    c.allowGifts
      ? `Gifts: about 1 in 6 messages comes with a gift. Small gifts (rose, heart, coffee) are common; star, crown, diamond are occasional; rocket and universe are rare and only when something great happens.`
      : `Gifts are off: set gift to "none" for every message.`,
    `About 1 in 8 viewers starts following when the streamer says something they like.`,
    `Write exactly ${c.count} chat messages.`,
  ];
  return lines.filter(Boolean).join("\n\n");
}

export async function generateFanComments(c: FanContext, signal?: AbortSignal): Promise<FanComment[]> {
  const anthropic = getClient(c.apiKey);

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (c.frameJpegBase64) {
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: c.frameJpegBase64 } });
  }
  content.push({ type: "text", text: buildPrompt(c) });

  // Haiku has no server-side refusal fallback; the other models opt into the default one.
  const fallback =
    c.model === "claude-haiku-5-5"
      ? {}
      : { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };

  try {
    const response = await anthropic.beta.messages.parse(
      {
        model: c.model,
        max_tokens: 4000,
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content }],
        // Live chat needs speed more than depth.
        output_config: { effort: "low", format: betaZodOutputFormat(Batch) },
        ...fallback,
      },
      { signal },
    );

    if (response.stop_reason === "refusal") {
      throw new FanAIError("Claude ha declinat generar aquests comentaris.", "refusal");
    }
    return response.parsed_output?.comments ?? [];
  } catch (error) {
    if (error instanceof FanAIError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new FanAIError("La clau de l'API no és vàlida.", "auth");
    } else if (error instanceof Anthropic.PermissionDeniedError) {
      throw new FanAIError("La clau no té permís per a aquest model.", "auth");
    } else if (error instanceof Anthropic.RateLimitError) {
      throw new FanAIError("Massa peticions, espera uns segons.", "rate");
    } else if (error instanceof Anthropic.APIConnectionError) {
      throw new FanAIError("Sense connexió amb l'API.", "network");
    } else if (error instanceof Anthropic.APIError) {
      throw new FanAIError(`Error de l'API (${error.status}): ${error.message}`, "other");
    }
    throw error;
  }
}

/** Cheap call used by Settings to check the key works. */
export async function testKey(apiKey: string, model: ModelId): Promise<string> {
  const anthropic = getClient(apiKey);
  try {
    const r = await anthropic.messages.create({
      model,
      max_tokens: 200,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Reply with just: OK" }],
    });
    const text = r.content.find((b) => b.type === "text");
    return text && text.type === "text" ? text.text.trim() : "OK";
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return "Clau no vàlida";
    if (error instanceof Anthropic.APIError) return `Error ${error.status}: ${error.message}`;
    return "Sense connexió";
  }
}
