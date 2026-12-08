// Fills public/bank-seed.json (the comment bank shipped with the app) using the
// Gemini free tier. Run it as many days as you like; it stops by itself when the
// daily quota runs out and keeps everything collected so far.
//
//   npm run harvest                 50 requests (about 3.000 comments)
//   npm run harvest -- --rounds 200 --delay 13000 --model gemini-3.5-flash-lite
//
// The key comes from GEMINI_API_KEY or from a line GEMINI_API_KEY=... in .env

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { harvestOnce } from "../src/bank/harvest";
import { FanAIError } from "../src/ai/schema";
import { normalize, toEntry, type BankEntry } from "../src/bank/store";
import type { GeminiModelId } from "../src/lib/store";

const SEED = "public/bank-seed.json";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function apiKey(): string {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (existsSync(".env")) {
    const line = readFileSync(".env", "utf8").split(/\r?\n/).find((l) => l.startsWith("GEMINI_API_KEY="));
    if (line) return line.slice("GEMINI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  }
  console.error("Falta la clau: posa GEMINI_API_KEY=... al fitxer .env (no es puja a GitHub).");
  process.exit(1);
}

const rounds = Number(arg("rounds", "50"));
const delay = Number(arg("delay", "13000"));
const model = arg("model", "gemini-3.5-flash-lite") as GeminiModelId;
const key = apiKey();

const bank: BankEntry[] = existsSync(SEED) ? JSON.parse(readFileSync(SEED, "utf8")) : [];
const seen = new Set(bank.map((e) => normalize(e.t)));
console.log(`Banc actual: ${bank.length} comentaris. Faré fins a ${rounds} peticions amb ${model}.`);

let added = 0;
for (let i = 0; i < rounds; i++) {
  try {
    const comments = await harvestOnce(key, model, 60);
    let fresh = 0;
    for (const c of comments) {
      const k = normalize(c.text);
      if (!k || seen.has(k) || c.text.length > 160) continue;
      seen.add(k);
      bank.push(toEntry(c));
      fresh++;
    }
    added += fresh;
    writeFileSync(SEED, JSON.stringify(bank));
    console.log(`[${i + 1}/${rounds}] +${fresh} (total ${bank.length})`);
  } catch (error) {
    if (error instanceof FanAIError && (error.kind === "rate" || error.kind === "auth")) {
      console.log(`Aturat: ${error.message}`);
      break;
    }
    console.log(`[${i + 1}/${rounds}] error: ${error instanceof Error ? error.message : error}`);
  }
  if (i < rounds - 1) await new Promise((r) => setTimeout(r, delay));
}

console.log(`Fet. ${added} comentaris nous; el banc té ${bank.length}.`);
