import { h, icon } from "../lib/dom";
import { DEFAULT_SETTINGS, store, type Lang, type ModelId } from "../lib/store";
import { testKey } from "../ai/fans";
import { deleteVideo } from "../lib/videos";
import { go } from "../main";

const MODELS: [ModelId, string][] = [
  ["claude-opus-5-5", "Claude Opus 5.5 (millors reaccions)"],
  ["claude-sonnet-5-5", "Claude Sonnet 5.5 (equilibrat)"],
  ["claude-haiku-5-5", "Claude Haiku 5.5 (més ràpid i barat)"],
];

export function settingsScreen(): HTMLElement {
  const s = store.settings;

  const key = h("input.field", { type: "password", value: s.apiKey, placeholder: "sk-ant-…", autocomplete: "off", autocapitalize: "none" });
  const keyResult = h("small.muted");
  const model = h("select.field", null, MODELS.map(([v, l]) => h("option", { value: v }, l)));
  model.value = s.model;
  const lang = h("select.field", null, h("option", { value: "ca" }, "Català"), h("option", { value: "es" }, "Castellà"), h("option", { value: "en" }, "Anglès"));
  lang.value = s.lang;

  const maxViewers = h("input", { type: "range", min: "1", max: "6", step: "0.25", value: String(Math.log10(s.maxViewers)) });
  const maxViewersLabel = h("b");
  const syncViewers = () => (maxViewersLabel.textContent = Math.round(10 ** Number(maxViewers.value)).toLocaleString("ca"));
  maxViewers.addEventListener("input", syncViewers);
  syncViewers();

  const rate = h("input", { type: "range", min: "1", max: "5", step: "1", value: String(s.commentRate) });
  const gifts = toggle(s.gifts);
  const vision = toggle(s.vision);
  const record = toggle(s.record);

  const save = () => {
    store.saveSettings({
      apiKey: key.value.trim(),
      model: model.value as ModelId,
      lang: lang.value as Lang,
      maxViewers: Math.round(10 ** Number(maxViewers.value)),
      commentRate: Number(rate.value),
      gifts: gifts.checked,
      vision: vision.checked,
      record: record.checked,
    });
  };

  return h(
    "main.screen.settings",
    { oninput: save, onchange: save },
    h(
      "header.topbar",
      null,
      h("button.iconbtn", { "aria-label": "Enrere", onclick: () => { save(); go({ name: "home" }); } }, icon("back")),
      h("h1", null, "Configuració"),
    ),
    h(
      "section.card",
      null,
      h("h2", null, "IA dels fans"),
      h("label.label", null, "Clau de l'API d'Anthropic"),
      key,
      h(
        "p.muted",
        null,
        "La crees a platform.claude.com, a API Keys. Es guarda només en aquest telèfon i s'envia directament a Anthropic. Cada directe gasta una mica de saldo de la teva compte.",
      ),
      h(
        "button.secondary",
        {
          onclick: async () => {
            save();
            keyResult.textContent = "Comprovant…";
            keyResult.textContent = await testKey(key.value.trim(), model.value as ModelId);
          },
        },
        "Provar la clau",
      ),
      keyResult,
      h("label.label", null, "Model"),
      model,
      row("Els fans veuen la càmera", "Envia un fotograma de tant en tant perquè comentin el que veuen.", vision),
    ),
    h(
      "section.card",
      null,
      h("h2", null, "Directe"),
      h("label.label", null, "Idioma dels fans"),
      lang,
      h("label.label", null, "Espectadors màxims: ", maxViewersLabel),
      maxViewers,
      h("label.label", null, "Velocitat del xat"),
      rate,
      row("Regals dels fans", "Els fans envien roses, corones, coets… i guanyes monedes.", gifts),
      row("Gravar sempre", "Desa cada directe amb els comentaris sobreimpresos.", record),
    ),
    h(
      "section.card",
      null,
      h("h2", null, "Perfil"),
      h("button.secondary", { onclick: () => go({ name: "onboarding" }) }, "Canviar nom i interessos"),
      h(
        "button.danger",
        {
          onclick: () => {
            if (!confirm("Esborrar seguidors, monedes, ratxa i historial?")) return;
            store.saveStats({ followers: 0, coins: 0, totalLives: 0, totalSeconds: 0, peakViewers: 0, streak: 0, lastLiveDay: "" });
            store.history.slice().forEach((r) => {
              deleteVideo(r.id);
              store.removeHistory(r.id);
            });
            store.saveSettings({ ...DEFAULT_SETTINGS, apiKey: store.settings.apiKey });
            go({ name: "home" });
          },
        },
        "Reiniciar el progrés",
      ),
    ),
    h("p.muted.center", null, "Encore 0.1 · ús personal"),
  );
}

function toggle(checked: boolean): HTMLInputElement {
  return h("input.switch", { type: "checkbox", checked });
}

function row(title: string, desc: string, input: HTMLInputElement) {
  return h("label.toggle-row", null, h("div", null, h("b", null, title), h("small.muted", null, desc)), input);
}
