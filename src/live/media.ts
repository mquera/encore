// Camera, microphone and speech recognition.

export type Facing = "user" | "environment";

export async function openCamera(facing: Facing, withAudio = true): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    // 1280x720 is a native camera format on iPhone; iOS rotates it to portrait by itself.
    video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: withAudio ? { echoCancellation: true, noiseSuppression: true } : false,
  });
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** Small JPEG of the current video frame, for the fans' "eyes". */
export function grabFrame(video: HTMLVideoElement, maxSide = 512): string | undefined {
  if (!video.videoWidth) return undefined;
  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext("2d")!.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7).split(",")[1];
}

// --- Speech recognition (Safari exposes it as webkitSpeechRecognition) ---

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}

const LOCALE = { ca: "ca-ES", es: "es-ES", en: "en-US" } as const;

export function speechSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * Keeps a running transcript. iOS stops recognition every so often, so it
 * restarts itself until stop() is called.
 */
export class Listener {
  private rec: Recognition | null = null;
  private running = false;
  private finalText = "";
  private interim = "";
  lastSpeechAt = 0;
  onUpdate: (text: string) => void = () => {};
  onError: (code: string) => void = () => {};

  constructor(private lang: keyof typeof LOCALE) {}

  start() {
    const w = window as unknown as Record<string, new () => Recognition>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    if (this.running && this.rec) {
      try {
        this.rec.start();
      } catch {
        // still running
      }
      return;
    }
    this.running = true;
    const rec = new Ctor();
    rec.lang = LOCALE[this.lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) this.finalText += " " + r[0].transcript.trim();
        else interim += r[0].transcript;
      }
      this.interim = interim;
      this.lastSpeechAt = Date.now();
      this.onUpdate(this.text);
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") this.onError(e.error);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") this.running = false;
    };
    rec.onend = () => {
      if (this.running) setTimeout(() => this.running && rec.start(), 250);
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {
      // already started
    }
  }

  stop() {
    this.running = false;
    try {
      this.rec?.stop();
    } catch {
      // ignore
    }
  }

  get text(): string {
    return (this.finalText + " " + this.interim).trim();
  }
}
