// Fan comments with Claude (paid, needs an Anthropic API key).
//
// The app runs only on the owner's phone, so the API key is entered in
// Settings, kept in localStorage and sent straight to the Anthropic API.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { ModelId } from "../lib/store";
import { Batch, buildPrompt, FanAIError, SYSTEM, type FanComment, type FanContext } from "./schema";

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

export async function claudeComments(apiKey: string, model: ModelId, c: FanContext, signal?: AbortSignal): Promise<FanComment[]> {
  const anthropic = getClient(apiKey);

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (c.frameJpegBase64) {
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: c.frameJpegBase64 } });
  }
  content.push({ type: "text", text: buildPrompt(c) });

  // Haiku has no server-side refusal fallback; the other models opt into the default one.
  const fallback =
    model === "claude-haiku-5-5"
      ? {}
      : { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };

  try {
    const response = await anthropic.beta.messages.parse(
      {
        model,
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
      throw new FanAIError("La clau de Claude no és vàlida.", "auth");
    } else if (error instanceof Anthropic.PermissionDeniedError) {
      throw new FanAIError("La clau no té permís per a aquest model.", "auth");
    } else if (error instanceof Anthropic.RateLimitError) {
      throw new FanAIError("Massa peticions a Claude, espera uns segons.", "rate");
    } else if (error instanceof Anthropic.APIConnectionError) {
      throw new FanAIError("Sense connexió amb Claude.", "network");
    } else if (error instanceof Anthropic.APIError) {
      throw new FanAIError(`Error de Claude (${error.status}): ${error.message}`, "other");
    }
    throw error;
  }
}

/** Cheap call used by Settings to check the key works. */
export async function testClaudeKey(apiKey: string, model: ModelId): Promise<string> {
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
