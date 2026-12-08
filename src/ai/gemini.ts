// Fan comments with Gemini (free tier, needs a Google AI Studio API key).
// The free tier has a small daily quota, so the live falls back to the comment
// bank when it runs out.

import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { z } from "zod";
import type { GeminiModelId } from "../lib/store";
import { Batch, buildPrompt, FanAIError, SYSTEM, type FanComment, type FanContext } from "./schema";

const JSON_SCHEMA = z.toJSONSchema(Batch);

let client: GoogleGenAI | null = null;
let clientKey = "";

function getClient(apiKey: string): GoogleGenAI {
  if (!client || clientKey !== apiKey) {
    client = new GoogleGenAI({ apiKey });
    clientKey = apiKey;
  }
  return client;
}

export async function geminiComments(
  apiKey: string,
  model: GeminiModelId,
  c: FanContext,
  signal?: AbortSignal,
): Promise<FanComment[]> {
  const parts: Part[] = [];
  if (c.frameJpegBase64) parts.push({ inlineData: { mimeType: "image/jpeg", data: c.frameJpegBase64 } });
  parts.push({ text: buildPrompt(c) });
  return generate(apiKey, model, parts, signal);
}

/** Used by the bank filler too: any prompt that should return a Batch. */
export async function generate(apiKey: string, model: GeminiModelId, parts: Part[], signal?: AbortSignal): Promise<FanComment[]> {
  try {
    const response = await getClient(apiKey).models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: SYSTEM,
        responseMimeType: "application/json",
        responseJsonSchema: JSON_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: signal,
      },
    });
    const parsed = Batch.safeParse(JSON.parse(response.text ?? "{}"));
    return parsed.success ? parsed.data.comments : [];
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400 && /api key/i.test(error.message)) throw new FanAIError("La clau de Gemini no és vàlida.", "auth");
      if (error.status === 401 || error.status === 403) throw new FanAIError("La clau de Gemini no és vàlida.", "auth");
      if (error.status === 429) throw new FanAIError("S'ha acabat la quota gratuïta de Gemini per ara.", "rate");
      throw new FanAIError(`Error de Gemini (${error.status})`, "other");
    }
    if (error instanceof SyntaxError) return [];
    if (signal?.aborted) throw error;
    throw new FanAIError("Sense connexió amb Gemini.", "network");
  }
}

export async function testGeminiKey(apiKey: string, model: GeminiModelId): Promise<string> {
  try {
    const r = await getClient(apiKey).models.generateContent({
      model,
      contents: "Reply with just: OK",
      config: { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } },
    });
    return r.text?.trim() || "OK";
  } catch (error) {
    if (error instanceof ApiError) return error.status === 429 ? "Clau bona, però la quota d'avui s'ha acabat" : `Error ${error.status}: ${error.message.slice(0, 120)}`;
    return "Sense connexió";
  }
}
