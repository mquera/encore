import { h, icon } from "../lib/dom";
import { currentStreak, fameLevel, MAX_VIEWERS_LIMIT, store, type Mood } from "../lib/store";
import { formatCount } from "../live/audience";
import { avatarColor } from "../data/fans";
import { go } from "../main";

const VIEWER_PRESETS = [500, 1_000, 5_000, 10_000, MAX_VIEWERS_LIMIT];
const MOODS: [Mood, string][] = [
  ["supportive", "Fans que t'estimen"],
  ["mixed", "Públic realista"],
  ["spicy", "Públic exigent"],
];

export function homeScreen(): HTMLElement {
  const { profile, stats, settings } = store;
  const fame = fameLevel(stats.followers);
  const progress = fame.next === Infinity ? 1 : Math.min(1, stats.followers / fame.next);
  const streak = currentStreak();

  const title = h("input.field", { placeholder: "Títol del directe (opcional)", maxLength: 80 });
  let gameMode = false;

  // Slider plus quick presets; both edit the same value (10 to 30.000).
  const viewersLabel = h("b", null, settings.maxViewers.toLocaleString("ca"));
  const viewersRange = h("input", {
    type: "range",
    min: "10",
    max: String(MAX_VIEWERS_LIMIT),
    step: "10",
    value: String(settings.maxViewers),
    oninput: () => setViewers(Number(viewersRange.value)),
  });
  const viewers = h(
    "div.segmented",
    null,
    VIEWER_PRESETS.map((v) => h("button", { type: "button", "data-v": v, onclick: () => setViewers(v) }, formatCount(v))),
  );
  function setViewers(v: number) {
    const clamped = Math.min(MAX_VIEWERS_LIMIT, Math.max(10, Math.round(v)));
    store.saveSettings({ maxViewers: clamped });
    viewersLabel.textContent = clamped.toLocaleString("ca");
    viewersRange.value = String(clamped);
    viewers.querySelectorAll("button").forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === clamped));
  }
  setViewers(settings.maxViewers);

  const mood = h(
    "div.segmented",
    null,
    MOODS.map(([m, label]) =>
      h(
        "button",
        {
          type: "button",
          class: settings.mood === m ? "on" : "",
          onclick: (e: Event) => {
            store.saveSettings({ mood: m });
            mood.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
            (e.currentTarget as HTMLElement).classList.add("on");
          },
        },
        label,
      ),
    ),
  );

  const modeToggle = h(
    "div.segmented",
    null,
    h("button.on", { type: "button", onclick: (e: Event) => setMode(e, false) }, "Càmera frontal"),
    h("button", { type: "button", onclick: (e: Event) => setMode(e, true) }, icon("game", 16), " Mode joc"),
  );
  const privacy = h("input.switch", {
    type: "checkbox",
    checked: settings.privateMode,
    onchange: () => store.saveSettings({ privateMode: privacy.checked }),
  });

  function setMode(e: Event, game: boolean) {
    gameMode = game;
    modeToggle.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    (e.currentTarget as HTMLElement).classList.add("on");
  }

  return h(
    "main.screen.home",
    null,
    h(
      "header.topbar",
      null,
      h("div.brand", null, h("span.logo-dot"), "Encore"),
      h(
        "div.topbar-actions",
        null,
        h("button.iconbtn", { "aria-label": "Historial", onclick: () => go({ name: "history" }) }, icon("history")),
        h("button.iconbtn", { "aria-label": "Configuració", onclick: () => go({ name: "settings" }) }, icon("settings")),
      ),
    ),
    h(
      "section.profile",
      null,
      h("div.avatar.big", { style: { background: avatarColor(profile.handle) } }, (profile.name || "?")[0].toUpperCase()),
      h(
        "div",
        null,
        h("div.name", null, profile.name),
        h("div.handle", null, "@" + profile.handle),
        h("div.level", null, `Nivell ${fame.level} · ${fame.name}`),
        h("div.progress", null, h("span", { style: { width: `${Math.round(progress * 100)}%` } })),
      ),
    ),
    h(
      "section.stats",
      null,
      stat(icon("users", 18), formatCount(stats.followers), "seguidors"),
      stat(icon("flame", 18), String(streak), streak === 1 ? "dia de ratxa" : "dies de ratxa"),
      stat(icon("coin", 18), formatCount(stats.coins), "monedes"),
      stat(icon("eye", 18), formatCount(stats.peakViewers), "rècord"),
    ),
    h(
      "button.notice",
      { onclick: () => go({ name: "settings" }) },
      settings.provider === "gemini" && settings.geminiKey
        ? "Comentaris: Gemini (gratis). Quan s'acabi la quota del dia, el banc de comentaris pren el relleu."
        : settings.provider === "claude" && settings.apiKey
          ? "Comentaris: Claude (de pagament)."
          : "Comentaris: banc gratuït sense IA. Amb una clau gratuïta de Gemini a Configuració, el banc creix i els fans responen millor.",
    ),
    h(
      "section.card",
      null,
      title,
      h("label.label", null, "Espectadors màxims: ", viewersLabel),
      viewersRange,
      viewers,
      h("label.label", null, "Tipus de públic"),
      mood,
      h("label.label", null, "Mode"),
      modeToggle,
      h(
        "label.toggle-row",
        null,
        h("div", null, h("b", null, "Mode privat"), h("small.muted", null, "No s'envia res a cap IA, no es grava i el directe no queda guardat.")),
        privacy,
      ),
      h(
        "button.golive",
        {
          onclick: () =>
            go({ name: "live", options: { title: title.value.trim(), gameMode } }),
        },
        h("span.live-dot"),
        "Fer un directe",
      ),
    ),
  );
}

function stat(ic: HTMLElement, value: string, label: string) {
  return h("div.stat", null, ic, h("b", null, value), h("small", null, label));
}
