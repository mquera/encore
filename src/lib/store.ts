// Local persistence for settings, profile and progress. Everything lives on the
// device: there is no account and no server.

export type ModelId = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5";
export type GeminiModelId = "gemini-3.5-flash-lite" | "gemini-3.8-flash";
/** Where fan comments come from. "bank" is free and offline. */
export type Provider = "bank" | "gemini" | "claude";
/** Language the fans write in. */
export type Lang = "es" | "en" | "mix";
/** Language the streamer speaks, for speech recognition. */
export type SpeechLang = "ca" | "es" | "en";
export type Mood = "supportive" | "mixed" | "spicy";

export interface Settings {
  provider: Provider;
  geminiKey: string;
  geminiModel: GeminiModelId;
  apiKey: string; // Anthropic
  model: ModelId;
  lang: Lang;
  speechLang: SpeechLang;
  maxViewers: number; // cap for the simulated audience, chosen before each live
  commentRate: number; // 1 (calm) .. 5 (chaotic)
  gifts: boolean; // "AI gifting"
  mood: Mood;
  vision: boolean; // send a camera frame so fans react to what they see
  record: boolean; // record every live automatically
  privateMode: boolean; // free bank only, no recording, nothing saved about the live
  voice: boolean; // listen to the streamer so the fans react to what they say
}

export interface Profile {
  name: string;
  handle: string;
  interests: string[];
  onboarded: boolean;
}

export interface Stats {
  followers: number;
  coins: number;
  totalLives: number;
  totalSeconds: number;
  peakViewers: number;
  streak: number;
  lastLiveDay: string; // YYYY-MM-DD
}

export interface LiveRecord {
  id: string;
  startedAt: number;
  seconds: number;
  title: string;
  peakViewers: number;
  likes: number;
  comments: number;
  coins: number;
  newFollowers: number;
  topGifter?: string;
  hasVideo: boolean;
}

const KEYS = {
  settings: "encore.settings",
  profile: "encore.profile",
  stats: "encore.stats",
  history: "encore.history",
};

export const DEFAULT_SETTINGS: Settings = {
  provider: "bank",
  geminiKey: "",
  geminiModel: "gemini-3.5-flash-lite", // free tier, highest daily allowance of the Flash family
  apiKey: "",
  model: "claude-haiku-5-5", // fastest, so the chat keeps up with what you say
  lang: "mix",
  speechLang: "es",
  maxViewers: 5_000,
  commentRate: 3,
  gifts: true,
  mood: "supportive",
  vision: true,
  record: false,
  privateMode: true,
  voice: true,
};

export const MAX_VIEWERS_LIMIT = 30_000;

const DEFAULT_PROFILE: Profile = { name: "", handle: "", interests: [], onboarded: false };

const DEFAULT_STATS: Stats = {
  followers: 0,
  coins: 0,
  totalLives: 0,
  totalSeconds: 0,
  peakViewers: 0,
  streak: 0,
  lastLiveDay: "",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the app keeps working in memory.
  }
}

export const store = {
  settings: (() => {
    const s = read(KEYS.settings, DEFAULT_SETTINGS);
    s.maxViewers = Math.min(MAX_VIEWERS_LIMIT, Math.max(10, s.maxViewers));
    // Fans no longer write in Catalan; keep it only as the speech language.
    if ((s.lang as string) === "ca") s.lang = "es";
    // The mixed chat became 75% English / 25% Spanish and the default; move everyone to it once.
    if (!localStorage.getItem("encore.lang75")) {
      s.lang = "mix";
      write(KEYS.settings, s);
      write("encore.lang75", true);
    }
    if (!["bank", "gemini", "claude"].includes(s.provider)) s.provider = s.apiKey ? "claude" : "bank";
    return s;
  })(),
  profile: read(KEYS.profile, DEFAULT_PROFILE),
  stats: read(KEYS.stats, DEFAULT_STATS),
  history: (() => {
    try {
      return JSON.parse(localStorage.getItem(KEYS.history) ?? "[]") as LiveRecord[];
    } catch {
      return [] as LiveRecord[];
    }
  })(),

  saveSettings(patch: Partial<Settings>) {
    Object.assign(this.settings, patch);
    write(KEYS.settings, this.settings);
  },
  saveProfile(patch: Partial<Profile>) {
    Object.assign(this.profile, patch);
    write(KEYS.profile, this.profile);
  },
  saveStats(patch: Partial<Stats>) {
    Object.assign(this.stats, patch);
    write(KEYS.stats, this.stats);
  },
  addHistory(rec: LiveRecord) {
    this.history.unshift(rec);
    this.history = this.history.slice(0, 200);
    write(KEYS.history, this.history);
  },
  removeHistory(id: string) {
    this.history = this.history.filter((r) => r.id !== id);
    write(KEYS.history, this.history);
  },
};

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Streak goes up once per calendar day with a live, and resets after a missed day. */
export function bumpStreak() {
  const t = today();
  const s = store.stats;
  if (s.lastLiveDay === t) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
  store.saveStats({ streak: s.lastLiveDay === yesterday ? s.streak + 1 : 1, lastLiveDay: t });
}

/** Shown on load: if the last live was before yesterday the streak is lost. */
export function currentStreak(): number {
  const s = store.stats;
  if (!s.lastLiveDay) return 0;
  const last = new Date(s.lastLiveDay + "T00:00:00");
  const diff = Math.round((new Date(today() + "T00:00:00").getTime() - last.getTime()) / 86_400_000);
  return diff <= 1 ? s.streak : 0;
}

export function fameLevel(followers: number): { level: number; name: string; next: number } {
  const tiers = [
    [0, "Novell"],
    [100, "Promesa"],
    [1_000, "Creador"],
    [10_000, "Estrella"],
    [100_000, "Icona"],
    [1_000_000, "Llegenda"],
  ] as const;
  let i = 0;
  while (i + 1 < tiers.length && followers >= tiers[i + 1][0]) i++;
  return { level: i + 1, name: tiers[i][1], next: tiers[i + 1]?.[0] ?? Infinity };
}
