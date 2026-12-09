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
import { avatarColor, followLine, randomHandle } from "../data/fans";
import { GIFTS, giftById, randomGift, type Gift } from "../data/gifts";
import { ABOUT, ASK, HELLO, HYPE, JOIN, LAUGH_LINES, TWO_HER, extractName, fill, type Person, type PersonKind } from "../data/party";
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
  let source: "bank" | "gemini" | "claude" = settings.privateMode
    ? "bank"
    : settings.provider === "gemini" && settings.geminiKey ? "gemini" : settings.provider === "claude" && settings.apiKey ? "claude" : "bank";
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
  // People on camera with the streamer, named after the chat asks "who is she?".
  const people: Person[] = [];
  let asking: { kind: PersonKind; mark: number; until: number; lastLen: number; stable: number } | null = null;
  let mentionCursor = 0;
  let focus: Person | undefined; // the person mentioned last, talked about more for a while
  let peopleBoostUntil = 0;
  const usedLines = new Set<string>();

  // ---- elements ----
  const video = h("video.cam", { playsInline: true, muted: true, autoplay: true });
  // iOS only keeps the camera inside the page (instead of a native fullscreen player
  // that covers the app and eats every tap) if these are real attributes.
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.setAttribute("muted", "");
  video.disablePictureInPicture = true;
  const viewersEl = h("span", null, "0");
  const timerEl = h("span.timer", null, "00:00");
  const commentsEl = h("div.comments");
  const heartsEl = h("div.hearts");
  const giftBanner = h("div.gift-banner");
  const statusEl = h("div.live-status");
  const pinnedEl = h("div.pinned");
  const recBadge = h("span.rec-badge", { hidden: true }, icon("rec", 10), "REC");
  const say = h("input.say", { placeholder: "Escriu al xat…", enterKeyHint: "send" });

  let listening = settings.voice;
  const micBtn = h("button.iconbtn.mic", { "aria-label": "Escoltar la veu", onclick: () => toggleVoice() }, icon("mic"));
  micBtn.classList.toggle("off", !listening);
  function toggleVoice() {
    listening = !listening;
    store.saveSettings({ voice: listening });
    micBtn.classList.toggle("off", !listening);
    if (listening && speechSupported()) listener.start();
    else listener.stop();
  }

  // Secret panel: double-tap the video to show it. Nothing on screen gives it away.
  const nameInput = h("input.secret-name", { placeholder: "Nom", autocapitalize: "words", enterKeyHint: "done" });
  const listeningEl = h("small.secret-listening", { hidden: true }, "Escoltant el nom…");
  // What speech recognition understood, so you can tell if the voice is working.
  const heardEl = h("small.secret-heard", null, "");
  const secretBtn = (label: string, fn: () => void) =>
    h("button", { type: "button", onclick: () => { fn(); keepSecret(); } }, label);
  const addTyped = (kind: PersonKind) => {
    const name = extractName(nameInput.value, true);
    if (name) addPerson(name, kind);
    nameInput.value = "";
    nameInput.blur();
  };
  const secret = h(
    "div.secret",
    { hidden: true },
    secretBtn("Regals", giftRain),
    secretBtn("Espectadors", viewerSurge),
    secretBtn("Hype", hypeWave),
    secretBtn("Riure", laughWave),
    secretBtn("Qui és ella?", () => askWho("her")),
    secretBtn("Qui és ell?", () => askWho("him")),
    listeningEl,
    heardEl,
    h("div.secret-row", null, nameInput, secretBtn("ella", () => addTyped("her")), secretBtn("ell", () => addTyped("him"))),
  );
  listener.onUpdate = (text) => {
    heardEl.textContent = "He sentit: " + (text.length > 48 ? "…" + text.slice(-48) : text);
    micBtn.classList.add("hearing");
    clearTimeout(hearTimer);
    hearTimer = window.setTimeout(() => micBtn.classList.remove("hearing"), 600);
  };
  listener.onError = (code) => {
    heardEl.textContent =
      code === "not-allowed" || code === "service-not-allowed"
        ? "La veu no té permís: Configuració de l'iPhone > Privadesa > Reconeixement de veu."
        : `Error de veu: ${code}`;
  };
  let hearTimer = 0;
  let secretTimer = 0;
  function keepSecret() {
    clearTimeout(secretTimer);
    secretTimer = window.setTimeout(() => {
      if (document.activeElement !== nameInput) secret.hidden = true;
    }, 6000);
  }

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
        h("b", null, profile.handle),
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
    secret,
    h(
      "div.live-bottom",
      null,
      pinnedEl,
      commentsEl,
      h(
        "div.controls",
        null,
        say,
        settings.privateMode ? null : h("button.iconbtn", { "aria-label": "Gravar", onclick: () => !recorder && startRecording() }, icon("rec")),
        micBtn,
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
    if (asking) {
      const name = extractName(text, true);
      if (name) addPerson(name, asking.kind);
    }
    // Typed messages count as speech, so the fans react to them.
    typed += " " + text;
    listener.lastSpeechAt = Date.now();
    fetchMore(true);
  });

  let lastTap = 0;
  el.addEventListener("pointerup", (e) => {
    if ((e.target as HTMLElement).closest("button, input, .comment, .secret, .pinned")) return;
    const now = Date.now();
    if (now - lastTap < 350) {
      secret.hidden = !secret.hidden;
      if (!secret.hidden) keepSecret();
      lastTap = 0;
    } else lastTap = now;
  });
  nameInput.addEventListener("focus", () => clearTimeout(secretTimer));
  nameInput.addEventListener("blur", keepSecret);
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addTyped(asking?.kind ?? "her");
  });

  // ---- party: secret buttons and people on camera ----
  function chatLang(): "es" | "en" {
    return settings.lang === "mix" ? (Math.random() < 0.75 ? "en" : "es") : settings.lang;
  }

  function line(set: { es: string[]; en: string[] }, vars: { name?: string; a?: string; b?: string } = {}): string {
    const pool = set[chatLang()];
    let pick = pool[Math.floor(Math.random() * pool.length)];
    for (let i = 0; i < 6 && usedLines.has(pick + (vars.name ?? "")); i++) pick = pool[Math.floor(Math.random() * pool.length)];
    usedLines.add(pick + (vars.name ?? ""));
    return fill(pick, { ...vars, host: profile.name || profile.handle });
  }

  /** Several comments in quick succession, as if many people typed at once. */
  function wave(make: () => string, n: number, spacing = 350) {
    for (let i = 0; i < n; i++) {
      setTimeout(() => !ended && pushComment({ user: randomHandle(), text: make() }), i * spacing * (0.6 + Math.random() * 0.8));
    }
  }

  const GIFT_LINES = { es: ["para ti", "toma", "ahí va", "te lo mereces", "regalito"], en: ["for you", "take this", "here you go", "you deserve it", "lil gift"] };

  function giftRain() {
    const big = GIFTS.filter((g) => g.tier === 3);
    for (let i = 0; i < 9; i++) {
      setTimeout(() => {
        if (ended) return;
        const user = randomHandle();
        const gift = i === 8 ? big[Math.floor(Math.random() * big.length)] : randomGift();
        pushComment({ user, text: line(gift.tier === 3 ? HYPE : GIFT_LINES), gift });
        showGift(user, gift);
      }, i * 450);
    }
  }

  function viewerSurge() {
    audience.surge();
    viewersEl.textContent = formatCount(audience.viewers);
    wave(() => line(JOIN), 4);
  }

  function hypeWave() {
    hype = 1;
    burstHearts(18);
    wave(() => line(HYPE), 7, 280);
  }

  function laughWave() {
    wave(() => line(LAUGH_LINES), 6, 300);
  }

  function askWho(kind: PersonKind) {
    const len = transcript().length;
    asking = { kind, mark: len, until: Date.now() + 30_000, lastLen: 0, stable: 0 };
    listeningEl.hidden = false;
    wave(() => line(ASK[kind]), 4, 500);
  }

  function addPerson(name: string, kind: PersonKind) {
    asking = null;
    listeningEl.hidden = true;
    let p = people.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!p) {
      p = { name, kind, addedAt: Date.now() };
      people.push(p);
    }
    focus = p;
    peopleBoostUntil = Date.now() + 45_000;
    mentionCursor = transcript().length; // the name just said is not a new mention
    wave(() => line(HELLO[p.kind], { name: p.name }), 5, 400);
  }

  function aboutPeople(): string {
    const girls = people.filter((p) => p.kind === "her");
    if (girls.length >= 2 && Math.random() < 0.25) {
      const [a, b] = [...girls].sort(() => Math.random() - 0.5);
      return line(TWO_HER, { a: a.name, b: b.name });
    }
    const p = focus && Math.random() < 0.6 ? focus : people[Math.floor(Math.random() * people.length)];
    return line(ABOUT[p.kind], { name: p.name });
  }

  /** Once a second: catch the name after "who is she?" and notice when a known name is said. */
  function watchPeople() {
    const full = transcript();
    if (asking) {
      if (Date.now() > asking.until) {
        asking = null;
        listeningEl.hidden = true;
      } else {
        const said = full.slice(asking.mark);
        if (said.length === asking.lastLen) asking.stable++;
        else {
          asking.lastLen = said.length;
          asking.stable = 0;
        }
        // A bare "Laura" only counts once the recogniser has settled on it.
        const name = extractName(said, said.length > 0 && asking.stable >= 2);
        if (name) addPerson(name, asking.kind);
        else if (Math.random() < 0.1) pushComment({ user: randomHandle(), text: line(ASK[asking.kind]) });
      }
    }
    if (people.length && full.length > mentionCursor) {
      const fresh = full.slice(mentionCursor).toLowerCase();
      mentionCursor = full.length;
      const hit = people.find((p) => fresh.includes(p.name.toLowerCase()));
      if (hit) {
        focus = hit;
        peopleBoostUntil = Math.max(peopleBoostUntil, Date.now() + 20_000);
      }
    }
  }

  // ---- camera ----
  async function startCamera() {
    stopStream(stream);
    try {
      // The mic stream is only for recordings; in private mode speech recognition is enough.
      stream = await openCamera(facing, !settings.privateMode);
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
      people: people.map((p) => ({ name: p.name, kind: p.kind })),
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
    const signals = analyze(recent + (pinned ? " " + pinned : ""), listening ? Date.now() - listener.lastSpeechAt : 0);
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
    // With people on camera, some comments are about them by name (more right after they are named or mentioned).
    if (people.length && Math.random() < (Date.now() < peopleBoostUntil ? 0.45 : 0.2)) {
      pushComment({ user: randomHandle(), text: aboutPeople() });
      dripTimer = window.setTimeout(drip, (2600 / settings.commentRate) * (0.5 + Math.random()));
      return;
    }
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
    const talking = !listening || Date.now() - listener.lastSpeechAt < 8000;
    hype = Math.max(0, hype - 0.01);
    const likes = audience.tick(talking, hype);
    if (likes > 0 && Math.random() < 0.5) burstHearts(Math.min(4, 1 + Math.floor(likes / 10)));
    viewersEl.textContent = formatCount(audience.viewers);
    const s = Math.floor((Date.now() - startedAt) / 1000);
    timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    watchPeople();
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

  // ---- page pinned while live (see .in-live in styles.css) ----
  document.documentElement.classList.add("in-live");
  const unscroll = () => {
    if (document.activeElement instanceof HTMLInputElement) return;
    window.scrollTo(0, 0);
  };
  window.visualViewport?.addEventListener("resize", unscroll);
  window.visualViewport?.addEventListener("scroll", unscroll);
  el.addEventListener("focusout", () => setTimeout(unscroll, 60));

  // ---- screen and background ----
  let wakeLock: { release(): Promise<void> } | null = null;
  async function keepAwake() {
    try {
      const nav = navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
      wakeLock = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      // Not available (older iOS or low power mode): the screen may dim.
    }
  }
  async function onVisible() {
    if (document.visibilityState !== "visible" || ended) return;
    // iOS releases the wake lock and stops the camera when the app goes to the background.
    keepAwake();
    if (!stream || stream.getVideoTracks().every((t) => t.readyState === "ended")) await startCamera();
    else video.play().catch(() => {});
    if (listening && speechSupported()) listener.start();
    listener.lastSpeechAt = Date.now();
  }

  // ---- lifecycle ----
  async function begin() {
    bank = await BankEngine.load();
    listener.lastSpeechAt = Date.now(); // no "are you there?" comments in the first seconds
    await startCamera();
    if (!listening) {
      // Voice off: the chat runs on the secret panel and typed messages.
    } else if (speechSupported()) listener.start();
    else setStatus("Aquest navegador no té reconeixement de veu; escriu al xat perquè els fans reaccionin.");
    if (settings.record && !settings.privateMode) await startRecording();
    keepAwake();
    document.addEventListener("visibilitychange", onVisible);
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
    if (!settings.privateMode) store.addHistory(rec);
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
    clearTimeout(secretTimer);
    document.removeEventListener("visibilitychange", onVisible);
    document.documentElement.classList.remove("in-live");
    window.visualViewport?.removeEventListener("resize", unscroll);
    window.visualViewport?.removeEventListener("scroll", unscroll);
    wakeLock?.release().catch(() => {});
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
