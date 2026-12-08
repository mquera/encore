// The live screen: camera, simulated audience, AI chat, gifts, recording.

import { h, icon } from "../lib/dom";
import { bumpStreak, store, type LiveRecord } from "../lib/store";
import { openCamera, stopStream, grabFrame, Listener, speechSupported, type Facing } from "../live/media";
import { Audience, formatCount } from "../live/audience";
import { Recorder, recordingSupported } from "../live/recorder";
import { FanAIError, type FanComment, type FanContext } from "../ai/schema";
import { claudeComments } from "../ai/claude";
import { geminiComments } from "../ai/gemini";
import { BankEngine, analyze } from "../bank/engine";
import { saveToBank } from "../bank/store";
import { avatarColor, followLine } from "../data/fans";
import { giftById, type Gift } from "../data/gifts";
import { saveVideo } from "../lib/videos";
import { go } from "../main";

export interface LiveOptions {
  title: string;
  gameMode: boolean;
}

interface ShownComment {
  user: string;
  text: string;
  gift?: Gift;
  system?: boolean;
}

export function liveScreen(opts: LiveOptions) {
  const { settings, profile } = store;
  const startedAt = Date.now();
  const id = String(startedAt);

  // ---- state ----
  let stream: MediaStream | null = null;
  let facing: Facing = opts.gameMode ? "environment" : "user";
  const audience = new Audience(settings.maxViewers);
  const listener = new Listener(settings.speechLang);
  const queue: FanComment[] = [];
  const shown: ShownComment[] = [];
  let pinned: string | undefined;
  let inFlight: AbortController | null = null;
  let lastRequestAt = 0;
  let bank: BankEngine | null = null;
  // Which source feeds the chat; drops to the free bank if the AI key is missing or fails.
  let source: "bank" | "gemini" | "claude" =
    settings.provider === "gemini" && settings.geminiKey ? "gemini" : settings.provider === "claude" && settings.apiKey ? "claude" : "bank";
  let transcriptCursor = 0; // chars of transcript already "heard" by the fans
  let coins = 0;
  let newFollowers = 0;
  let commentsCount = 0;
  const gifters = new Map<string, number>();
  let hype = 0;
  let recorder: Recorder | null = null;
  let compositor: Compositor | null = null;
  let ended = false;
  let typed = ""; // messages the streamer typed instead of saying

  // ---- elements ----
  const video = h("video.cam", { playsInline: true, muted: true, autoplay: true });
  const viewersEl = h("span", null, "0");
  const timerEl = h("span.timer", null, "00:00");
  const commentsEl = h("div.comments");
  const heartsEl = h("div.hearts");
  const giftBanner = h("div.gift-banner");
  const statusEl = h("div.live-status");
  const pinnedEl = h("div.pinned");
  const recBadge = h("span.rec-badge", { hidden: true }, icon("rec", 10), "REC");
  const say = h("input.say", { placeholder: "Escriu al xat…", enterKeyHint: "send" });

  const el = h(
    "main.live",
    null,
    video,
    h("div.shade-top"),
    h("div.shade-bottom"),
    h(
      "header.live-top",
      null,
      h(
        "div.host",
        null,
        h("div.avatar", { style: { background: avatarColor(profile.handle) } }, (profile.name || "?")[0].toUpperCase()),
        h("div", null, h("b", null, profile.handle), h("small", null, `${formatCount(store.stats.followers)} seguidors`)),
      ),
      h("div.live-pill", null, h("span.live-label", null, "LIVE"), timerEl),
      h("div.viewers", null, icon("eye", 16), viewersEl),
      recBadge,
      h("button.iconbtn.close", { "aria-label": "Acabar", onclick: () => end() }, icon("x")),
    ),
    opts.title ? h("div.live-title", null, opts.title) : null,
    statusEl,
    giftBanner,
    heartsEl,
    h(
      "div.live-bottom",
      null,
      pinnedEl,
      commentsEl,
      h(
        "div.controls",
        null,
        say,
        h("button.iconbtn", { "aria-label": "Gravar", onclick: () => !recorder && startRecording() }, icon("rec")),
        h("button.iconbtn", { "aria-label": "Girar càmera", onclick: () => flip() }, icon("flip")),
        h("button.iconbtn", { "aria-label": "Enviar cor", onclick: () => burstHearts(6) }, icon("heart")),
      ),
    ),
  );

  say.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !say.value.trim()) return;
    const text = say.value.trim();
    say.value = "";
    say.blur();
    pushComment({ user: profile.handle, text, system: true });
    // Typed messages count as speech, so the fans react to them.
    typed += " " + text;
    listener.lastSpeechAt = Date.now();
    fetchMore(true);
  });

  // ---- camera ----
  async function startCamera() {
    stopStream(stream);
    try {
      stream = await openCamera(facing);
      video.srcObject = stream;
      video.classList.toggle("mirror", facing === "user");
      await video.play().catch(() => {});
    } catch {
      setStatus("No s'ha pogut obrir la càmera. Revisa els permisos de Safari per a aquesta web.");
    }
  }
  async function flip() {
    facing = facing === "user" ? "environment" : "user";
    const wasRecording = Boolean(recorder);
    await startCamera();
    if (wasRecording) setStatus("Has girat la càmera: la gravació continua.");
  }

  function setStatus(text: string) {
    statusEl.textContent = text;
    statusEl.hidden = !text;
  }

  // ---- chat ----
  function pushComment(c: ShownComment) {
    shown.push(c);
    if (shown.length > 60) shown.shift();
    if (!c.system) commentsCount++;
    const row = h(
      "div.comment",
      {
        class: c.system ? "comment me" : c.gift ? "comment gifted" : "comment",
        onclick: () => {
          if (c.system) return;
          pinned = `${c.user}: ${c.text}`;
          pinnedEl.replaceChildren(icon("pin", 14), h("b", null, c.user), " ", c.text);
          pinnedEl.classList.add("on");
          fetchMore(true);
        },
      },
      h("span.cavatar", { style: { background: avatarColor(c.user) } }, c.user[0]?.toUpperCase() ?? "?"),
      h("span.cbody", null, h("b", null, c.user), " ", c.text, c.gift ? h("span.cgift", { html: c.gift.icon }) : null),
    );
    commentsEl.append(row);
    while (commentsEl.children.length > 8) commentsEl.firstElementChild?.remove();
  }

  function showGift(user: string, gift: Gift) {
    coins += gift.value;
    gifters.set(user, (gifters.get(user) ?? 0) + gift.value);
    hype = Math.min(1, hype + gift.tier * 0.1);
    const banner = h(
      "div.gift",
      { class: `gift tier${gift.tier}` },
      h("span.gift-icon", { html: gift.icon }),
      h("div", null, h("b", null, user), h("small", null, `ha enviat ${gift.name}`)),
      h("span.gift-value", null, `+${gift.value}`),
    );
    giftBanner.append(banner);
    setTimeout(() => banner.remove(), gift.tier === 3 ? 5000 : 3200);
    if (gift.tier === 3) {
      const big = h("div.gift-burst", { html: gift.icon });
      el.append(big);
      setTimeout(() => big.remove(), 2600);
    }
    burstHearts(gift.tier * 3);
  }

  function burstHearts(n: number) {
    for (let i = 0; i < n; i++) {
      const heart = icon("heart", 26);
      heart.className = "float-heart";
      heart.style.left = `${Math.random() * 40}px`;
      heart.style.color = `hsl(${330 + Math.random() * 40} 90% 60%)`;
      heart.style.animationDelay = `${Math.random() * 0.6}s`;
      heartsEl.append(heart);
      setTimeout(() => heart.remove(), 3000);
    }
  }

  // ---- AI ----
  function transcript(): string {
    return (listener.text + " " + typed).trim();
  }

  function batchSize(): number {
    const base = 4 + settings.commentRate * 2;
    return Math.round(base * (0.6 + Math.min(1, Math.log10(Math.max(10, audience.viewers)) / 5)));
  }

  async function fetchMore(urgent = false) {
    if (ended) return;
    const now = Date.now();
    if (inFlight && !urgent) return;
    if (!urgent && now - lastRequestAt < (source === "bank" ? 1500 : 3500)) return;
    lastRequestAt = now;

    const full = transcript();
    const recent = full.slice(Math.max(0, transcriptCursor - 200)).slice(-1500);
    transcriptCursor = full.length;

    if (source === "bank") {
      fillFromBank(recent, urgent);
      return;
    }

    inFlight?.abort();
    const ctrl = new AbortController();
    inFlight = ctrl;
    const useVision = settings.vision && (opts.gameMode || Math.random() < 0.35);
    const ctx: FanContext = {
      lang: settings.lang,
      mood: settings.mood,
      streamerName: profile.name,
      title: opts.title,
      interests: profile.interests,
      transcriptRecent: recent,
      transcriptEarlier: full.length > 1500 ? full.slice(0, full.length - 1500).slice(-1200) : "",
      recentComments: shown.slice(-15).map((c) => `${c.user}: ${c.text}`),
      pinned,
      viewers: audience.viewers,
      count: batchSize(),
      allowGifts: settings.gifts,
      gameMode: opts.gameMode,
      frameJpegBase64: useVision ? grabFrame(video) : undefined,
    };

    try {
      const comments =
        source === "gemini"
          ? await geminiComments(settings.geminiKey, settings.geminiModel, ctx, ctrl.signal)
          : await claudeComments(settings.apiKey, settings.model, ctx, ctrl.signal);
      if (ended || ctrl.signal.aborted) return;
      if (urgent) queue.length = 0; // fresher reactions replace the stale backlog
      queue.push(...comments);
      saveToBank(comments); // every AI comment is kept for the free mode
      pinned = undefined;
      setStatus("");
    } catch (error) {
      if (ctrl.signal.aborted) return;
      const msg = error instanceof FanAIError ? error.message : "Error desconegut amb l'IA.";
      // Bad key or no quota left: use the free bank for the rest of the live.
      if (error instanceof FanAIError && (error.kind === "auth" || error.kind === "rate")) source = "bank";
      setStatus(`${msg} Continuo amb el banc de comentaris.`);
      fillFromBank(recent, urgent);
    } finally {
      if (inFlight === ctrl) inFlight = null;
    }
  }

  function fillFromBank(recent: string, urgent: boolean) {
    if (!bank) return;
    const signals = analyze(recent + (pinned ? " " + pinned : ""), Date.now() - listener.lastSpeechAt);
    // Small batches so the chat follows each new sentence.
    const n = Math.max(3, Math.round(batchSize() / 3));
    if (urgent) queue.length = 0;
    queue.push(...bank.pick(n, settings.lang, settings.mood, signals, settings.gifts));
    pinned = undefined;
  }

  // ---- loops ----
  let dripTimer = 0;
  function drip() {
    if (ended) return;
    const next = queue.shift();
    if (next) {
      const gift = next.gift !== "none" && settings.gifts ? giftById(next.gift) : undefined;
      pushComment({ user: next.user, text: next.text, gift });
      if (gift) showGift(next.user, gift);
      if (next.follows) {
        newFollowers++;
        if (Math.random() < 0.3) pushComment({ user: next.user, text: followLine(next.lang) });
      }
    }
    if (queue.length < 3) fetchMore();
    // Busier chat with more viewers and a higher comment rate.
    const base = 2600 / settings.commentRate;
    const crowd = Math.max(0.35, 1 - Math.log10(Math.max(10, audience.viewers)) / 8);
    dripTimer = window.setTimeout(drip, base * crowd * (0.5 + Math.random()));
  }

  const secondTimer = window.setInterval(() => {
    const talking = Date.now() - listener.lastSpeechAt < 8000;
    hype = Math.max(0, hype - 0.01);
    const likes = audience.tick(talking, hype);
    if (likes > 0 && Math.random() < 0.5) burstHearts(Math.min(4, 1 + Math.floor(likes / 10)));
    viewersEl.textContent = formatCount(audience.viewers);
    const s = Math.floor((Date.now() - startedAt) / 1000);
    timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    // When the streamer has said something new, ask for fresh reactions.
    if (transcript().length - transcriptCursor > (source === "bank" ? 25 : 60)) fetchMore();
  }, 1000);

  // ---- recording ----
  async function startRecording() {
    if (!recordingSupported()) {
      setStatus("Aquest navegador no pot gravar el directe.");
      return;
    }
    compositor = new Compositor(video, () => ({
      viewers: formatCount(audience.viewers),
      time: timerEl.textContent ?? "",
      handle: profile.handle,
      comments: shown.slice(-6),
      mirror: facing === "user",
    }));
    recorder = new Recorder(compositor.canvas, stream?.getAudioTracks()[0]);
    recorder.start();
    recBadge.hidden = false;
  }

  // ---- lifecycle ----
  async function begin() {
    bank = await BankEngine.load();
    listener.lastSpeechAt = Date.now(); // no "are you there?" comments in the first seconds
    await startCamera();
    if (speechSupported()) listener.start();
    else setStatus("Aquest navegador no té reconeixement de veu; escriu al xat perquè els fans reaccionin.");
    if (settings.record) await startRecording();
    pushComment({ user: "encore", text: "Estàs en directe. Saluda el teu públic!", system: true });
    fetchMore(true);
    drip();
  }

  async function end() {
    if (ended) return;
    ended = true;
    dispose();
    let hasVideo = false;
    if (recorder) {
      const blob = await recorder.stop();
      hasVideo = blob.size > 0 && (await saveVideo(id, blob));
    }
    compositor?.stop();
    stopStream(stream);

    const seconds = Math.round((Date.now() - startedAt) / 1000);
    const top = [...gifters.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const rec: LiveRecord = {
      id,
      startedAt,
      seconds,
      title: opts.title,
      peakViewers: audience.peak,
      likes: audience.likes,
      comments: commentsCount,
      coins,
      newFollowers,
      topGifter: top,
      hasVideo,
    };
    store.addHistory(rec);
    const s = store.stats;
    store.saveStats({
      followers: s.followers + newFollowers,
      coins: s.coins + coins,
      totalLives: s.totalLives + 1,
      totalSeconds: s.totalSeconds + seconds,
      peakViewers: Math.max(s.peakViewers, audience.peak),
    });
    if (seconds >= 30) bumpStreak();
    go({ name: "summary", summary: { record: rec, transcript: transcript() } });
  }

  function dispose() {
    ended = true;
    clearInterval(secondTimer);
    clearTimeout(dripTimer);
    inFlight?.abort();
    listener.stop();
    if (!recorder) {
      compositor?.stop();
      stopStream(stream);
    }
  }

  begin();
  return { el, dispose: () => { if (!ended) { dispose(); stopStream(stream); compositor?.stop(); } } };
}

// Draws camera + overlay onto a canvas so the recording looks like the live.
class Compositor {
  canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private raf = 0;

  constructor(
    private video: HTMLVideoElement,
    private overlay: () => { viewers: string; time: string; handle: string; comments: ShownComment[]; mirror: boolean },
  ) {
    this.canvas.width = 720;
    this.canvas.height = 1280;
    const loop = () => {
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  private draw() {
    const { ctx, canvas, video } = this;
    const o = this.overlay();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (video.videoWidth) {
      const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
      const w = video.videoWidth * scale;
      const hgt = video.videoHeight * scale;
      ctx.save();
      if (o.mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - hgt) / 2, w, hgt);
      ctx.restore();
    }
    // top bar
    ctx.font = "600 26px -apple-system, system-ui, sans-serif";
    ctx.fillStyle = "#ff2e63";
    roundRect(ctx, 24, 40, 84, 40, 10);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText("LIVE", 36, 69);
    ctx.fillText(o.time, 122, 69);
    ctx.fillStyle = "rgba(0,0,0,.45)";
    roundRect(ctx, canvas.width - 170, 40, 146, 40, 20);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(o.viewers, canvas.width - 150, 69);
    ctx.fillText("@" + o.handle, 24, 120);
    // comments
    ctx.font = "500 24px -apple-system, system-ui, sans-serif";
    let y = canvas.height - 60 - o.comments.length * 46;
    for (const c of o.comments) {
      const text = `${c.user}: ${c.text}`;
      const w = Math.min(canvas.width - 48, ctx.measureText(text).width + 28);
      ctx.fillStyle = c.gift ? "rgba(255,46,99,.55)" : "rgba(0,0,0,.4)";
      roundRect(ctx, 24, y, w, 38, 19);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(text, 38, y + 27, canvas.width - 76);
      y += 46;
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
