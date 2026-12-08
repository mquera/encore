import { h } from "../lib/dom";
import { store, type Lang, type SpeechLang } from "../lib/store";
import { go } from "../main";

const INTERESTS = [
  "Parlar en públic", "Fer de streamer", "Música", "Gaming", "Moda", "Cuina", "Esport",
  "Humor", "Viatges", "Tecnologia", "Maquillatge", "Fitness", "Contar històries", "Practicar idiomes",
];

export function onboardingScreen(): HTMLElement {
  const chosen = new Set(store.profile.interests);
  const name = h("input.field", { placeholder: "El teu nom", value: store.profile.name, autocomplete: "given-name" });
  const handle = h("input.field", { placeholder: "@usuari", value: store.profile.handle, autocapitalize: "none" });
  const lang = h(
    "select.field",
    null,
    h("option", { value: "mix" }, "Anglès i castellà barrejats (75/25)"),
    h("option", { value: "en" }, "Anglès"),
    h("option", { value: "es" }, "Castellà"),
  );
  lang.value = store.settings.lang;
  const speech = h(
    "select.field",
    null,
    h("option", { value: "ca" }, "Català"),
    h("option", { value: "es" }, "Castellà"),
    h("option", { value: "en" }, "Anglès"),
  );
  speech.value = store.settings.speechLang;

  const chips = h(
    "div.chips",
    null,
    INTERESTS.map((i) =>
      h(
        "button.chip",
        {
          type: "button",
          class: chosen.has(i) ? "chip on" : "chip",
          onclick: (e: Event) => {
            const b = e.currentTarget as HTMLElement;
            chosen.has(i) ? chosen.delete(i) : chosen.add(i);
            b.classList.toggle("on", chosen.has(i));
          },
        },
        i,
      ),
    ),
  );

  return h(
    "main.screen.onboarding",
    null,
    h("div.brand-big", null, h("span.logo-dot"), "Encore"),
    h("p.lead", null, "Fes directes davant de milers de fans d'IA que t'escolten i et responen. Només tu ho veus."),
    h("label.label", null, "Com et dius?"),
    name,
    h("label.label", null, "Nom d'usuari al directe"),
    handle,
    h("label.label", null, "Idioma dels fans"),
    lang,
    h("label.label", null, "En quin idioma parlaràs?"),
    speech,
    h("label.label", null, "Què vols fer a Encore?"),
    chips,
    h(
      "button.primary.wide",
      {
        onclick: () => {
          const n = name.value.trim() || "Tu";
          const hd = (handle.value.trim() || n).replace(/^@/, "").toLowerCase().replace(/\s+/g, "_");
          store.saveProfile({ name: n, handle: hd, interests: [...chosen], onboarded: true });
          store.saveSettings({ lang: lang.value as Lang, speechLang: speech.value as SpeechLang });
          go({ name: "home" });
        },
      },
      "Comencem",
    ),
  );
}
