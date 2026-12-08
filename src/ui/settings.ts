import { h, icon } from "../lib/dom";
import { DEFAULT_SETTINGS, store, type GeminiModelId, type Lang, type ModelId, type Provider, type SpeechLang } from "../lib/store";
import { testClaudeKey } from "../ai/claude";
import { testGeminiKey } from "../ai/gemini";
import { FanAIError } from "../ai/schema";
import { harvestOnce } from "../bank/harvest";
import { exportLocal, localEntries, saveToBank, seedEntries } from "../bank/store";
import { deleteVideo, shareFile } from "../lib/videos";
import { go } from "../main";

const PROVIDERS: [Provider, string][] = [
  ["bank", "Gratis, sense IA"],
  ["gemini", "Gemini (gratis)"],
  ["claude", "Claude (de pagament)"],
];

const CLAUDE_MODELS: [ModelId, string][] = [
  ["claude-haiku-5-5", "Claude Haiku 5.5 (el més ràpid i barat)"],
  ["claude-sonnet-5-5", "Claude Sonnet 5.5 (equilibrat)"],
  ["claude-opus-5-5", "Claude Opus 5.5 (reaccions més elaborades, més lent i car)"],
];

const GEMINI_MODELS: [GeminiModelId, string][] = [
  ["gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite (més quota gratuïta)"],
  ["gemini-3.8-flash", "Gemini 3.8 Flash (millor, molt poca quota gratuïta)"],
];

const HARVEST_ROUNDS = 10;

export function settingsScreen(): HTMLElement {
  const s = store.settings;
  let provider = s.provider;

  const providerSeg = h(
    "div.segmented",
    null,
    PROVIDERS.map(([p, label]) => h("button", { type: "button", "data-p": p, onclick: () => setProvider(p) }, label)),
  );
  const providerHelp = h("p.muted");

  // Gemini
  const geminiKey = h("input.field", { type: "password", value: s.geminiKey, placeholder: "AIza…", autocomplete: "off", autocapitalize: "none" });
  const geminiModel = select(GEMINI_MODELS, s.geminiModel);
  const geminiResult = h("small.muted");
  const geminiBox = h(
    "div.stack",
    null,
    h("label.label", null, "Clau de Gemini (Google AI Studio)"),
    geminiKey,
    h(
      "p.muted",
      null,
      "La crees gratis a aistudio.google.com, a Get API key. Amb el pla gratuït, Google pot fer servir el que envies per millorar els seus models, i hi ha un límit de peticions al dia. Quan s'acaba, el directe continua amb el banc.",
    ),
    h("label.label", null, "Model"),
    geminiModel,
    h(
      "button.secondary",
      {
        onclick: async () => {
          save();
          geminiResult.textContent = "Comprovant…";
          geminiResult.textContent = await testGeminiKey(geminiKey.value.trim(), geminiModel.value as GeminiModelId);
        },
      },
      "Provar la clau",
    ),
    geminiResult,
  );

  // Claude
  const claudeKey = h("input.field", { type: "password", value: s.apiKey, placeholder: "sk-ant-…", autocomplete: "off", autocapitalize: "none" });
  const claudeModel = select(CLAUDE_MODELS, s.model);
  const claudeResult = h("small.muted");
  const claudeBox = h(
    "div.stack",
    null,
    h("label.label", null, "Clau de l'API d'Anthropic"),
    claudeKey,
    h("p.muted", null, "La crees a platform.claude.com, a API Keys. Cada directe gasta una mica de saldo (amb Haiku, uns cèntims cada 10 minuts)."),
    h("label.label", null, "Model"),
    claudeModel,
    h(
      "button.secondary",
      {
        onclick: async () => {
          save();
          claudeResult.textContent = "Comprovant…";
          claudeResult.textContent = await testClaudeKey(claudeKey.value.trim(), claudeModel.value as ModelId);
        },
      },
      "Provar la clau",
    ),
    claudeResult,
  );

  function setProvider(p: Provider) {
    provider = p;
    providerSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.p === p));
    geminiBox.hidden = p !== "gemini";
    claudeBox.hidden = p !== "claude";
    providerHelp.textContent =
      p === "bank"
        ? "Els fans trien comentaris del banc segons el que dius: temes, preguntes, salutacions, silencis. No costa res i funciona sense connexió. Com més gran és el banc, més variat és el xat."
        : p === "gemini"
          ? "Els fans els escriu Gemini en directe. Tot el que escriu es guarda al banc per reutilitzar-ho després gratis."
          : "Els fans els escriu Claude en directe, amb les reaccions més naturals. Tot es guarda també al banc.";
    save();
  }

  // Bank
  const bankInfo = h("p.muted", null, "Comptant comentaris…");
  const harvestStatus = h("small.muted");
  let harvesting: AbortController | null = null;
  const harvestLabel = `Omplir el banc amb Gemini (${HARVEST_ROUNDS} peticions)`;
  const harvestBtn = h("button.secondary", { onclick: () => toggleHarvest() }, harvestLabel);

  async function refreshBank() {
    const [seed, local] = await Promise.all([seedEntries(), localEntries()]);
    bankInfo.textContent = `${seed.length.toLocaleString("ca")} comentaris inclosos a l'app i ${local.length.toLocaleString("ca")} guardats en aquest telèfon.`;
  }

  async function toggleHarvest() {
    if (harvesting) {
      harvesting.abort();
      return;
    }
    save();
    const key = geminiKey.value.trim();
    if (!key) {
      harvestStatus.textContent = "Primer tria Gemini a dalt i posa-hi la clau.";
      return;
    }
    const ctrl = new AbortController();
    harvesting = ctrl;
    harvestBtn.textContent = "Aturar";
    let added = 0;
    let failure = "";
    for (let i = 0; i < HARVEST_ROUNDS && !ctrl.signal.aborted; i++) {
      harvestStatus.textContent = `Petició ${i + 1} de ${HARVEST_ROUNDS}… (${added} comentaris nous)`;
      try {
        const comments = await harvestOnce(key, geminiModel.value as GeminiModelId, 60, ctrl.signal);
        await saveToBank(comments);
        added += comments.length;
      } catch (error) {
        if (ctrl.signal.aborted) break;
        failure = error instanceof FanAIError ? error.message : "Error amb Gemini.";
        if (error instanceof FanAIError && (error.kind === "rate" || error.kind === "auth")) break;
      }
      // Stay under the free tier's per-minute limit.
      if (i < HARVEST_ROUNDS - 1) await sleep(13_000, ctrl.signal);
    }
    harvestStatus.textContent = `${added} comentaris afegits.${failure ? " " + failure : ""}`;
    harvesting = null;
    harvestBtn.textContent = harvestLabel;
    refreshBank();
  }

  // Live
  const lang = select<Lang>([["mix", "Anglès i castellà barrejats (75/25)"], ["en", "Anglès"], ["es", "Castellà"]], s.lang);
  const speechLang = select<SpeechLang>([["ca", "Català"], ["es", "Castellà"], ["en", "Anglès"]], s.speechLang);
  const rate = h("input", { type: "range", min: "1", max: "5", step: "1", value: String(s.commentRate) });
  const gifts = toggle(s.gifts);
  const vision = toggle(s.vision);
  const record = toggle(s.record);
  const voice = toggle(s.voice);
  const privacy = toggle(s.privateMode);

  function save() {
    store.saveSettings({
      provider,
      geminiKey: geminiKey.value.trim(),
      geminiModel: geminiModel.value as GeminiModelId,
      apiKey: claudeKey.value.trim(),
      model: claudeModel.value as ModelId,
      lang: lang.value as Lang,
      speechLang: speechLang.value as SpeechLang,
      commentRate: Number(rate.value),
      gifts: gifts.checked,
      vision: vision.checked,
      record: record.checked,
      voice: voice.checked,
      privateMode: privacy.checked,
    });
  }

  const el = h(
    "main.screen.settings",
    { oninput: save, onchange: save },
    h(
      "header.topbar",
      null,
      h("button.iconbtn", { "aria-label": "Enrere", onclick: () => { save(); go({ name: "home" }); } }, icon("back")),
      h("h1", null, "Configuració"),
    ),
    h("section.card", null, h("h2", null, "Qui escriu els comentaris"), providerSeg, providerHelp, geminiBox, claudeBox),
    h(
      "section.card",
      null,
      h("h2", null, "Banc de comentaris"),
      bankInfo,
      h("p.muted", null, "Cada petició a Gemini afegeix uns 60 comentaris reutilitzables sobre un tema i una situació a l'atzar."),
      harvestBtn,
      harvestStatus,
      h("button.secondary", { onclick: async () => shareFile(await exportLocal(), "encore-banc.json") }, icon("share", 16), " Exportar el banc del telèfon"),
    ),
    h(
      "section.card",
      null,
      h("h2", null, "Directe"),
      h("label.label", null, "Idioma dels fans"),
      lang,
      h("label.label", null, "Idioma en què parles tu"),
      speechLang,
      h("label.label", null, "Velocitat del xat"),
      rate,
      row("Mode privat", "Només el banc de comentaris (cap IA), sense gravar i sense guardar el directe a l'historial.", privacy),
      row("Els fans t'escolten", "Reaccionen al que dius. Safari pot enviar l'àudio a Apple per transcriure'l, com el dictat del teclat.", voice),
      row("Regals dels fans", "Els fans envien roses, corones, coets… i guanyes monedes.", gifts),
      row("Els fans veuen la càmera", "Amb Gemini o Claude, envia un fotograma de tant en tant perquè comentin el que veuen.", vision),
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
            if (!confirm("Esborrar seguidors, monedes, ratxa i historial? El banc de comentaris es manté.")) return;
            store.saveStats({ followers: 0, coins: 0, totalLives: 0, totalSeconds: 0, peakViewers: 0, streak: 0, lastLiveDay: "" });
            store.history.slice().forEach((r) => {
              deleteVideo(r.id);
              store.removeHistory(r.id);
            });
            store.saveSettings({
              ...DEFAULT_SETTINGS,
              apiKey: store.settings.apiKey,
              geminiKey: store.settings.geminiKey,
              provider: store.settings.provider,
            });
            go({ name: "home" });
          },
        },
        "Reiniciar el progrés",
      ),
    ),
    h("p.muted.center", null, "Encore 0.2 · ús personal"),
  );

  setProvider(provider);
  refreshBank();
  return el;
}

function select<T extends string>(options: [T, string][], value: T): HTMLSelectElement {
  const s = h("select.field", null, options.map(([v, l]) => h("option", { value: v }, l)));
  s.value = value;
  return s;
}

function toggle(checked: boolean): HTMLInputElement {
  return h("input.switch", { type: "checkbox", checked });
}

function row(title: string, desc: string, input: HTMLInputElement) {
  return h("label.toggle-row", null, h("div", null, h("b", null, title), h("small.muted", null, desc)), input);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });
}
