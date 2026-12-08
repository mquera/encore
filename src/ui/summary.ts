import { h, icon } from "../lib/dom";
import { store, type LiveRecord } from "../lib/store";
import { formatCount } from "../live/audience";
import { getVideo, shareVideo } from "../lib/videos";
import { go } from "../main";

export interface Summary {
  record: LiveRecord;
  transcript: string;
}

export function summaryScreen({ record, transcript }: Summary): HTMLElement {
  const mins = Math.floor(record.seconds / 60);
  const secs = record.seconds % 60;
  const words = transcript ? transcript.split(/\s+/).length : 0;
  const wpm = record.seconds > 20 ? Math.round(words / (record.seconds / 60)) : 0;

  const player = h("div.player");
  if (record.hasVideo) {
    getVideo(record.id).then((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      player.append(
        h("video", { src: url, controls: true, playsInline: true }),
        h(
          "button.secondary.wide",
          { onclick: () => shareVideo(blob, `encore-${record.id}`) },
          icon("share", 18),
          " Desar o compartir el vídeo",
        ),
      );
    });
  }

  return h(
    "main.screen.summary",
    null,
    h("h1", null, "Directe acabat"),
    record.title ? h("p.lead", null, record.title) : null,
    h(
      "section.grid",
      null,
      big(`${mins}:${String(secs).padStart(2, "0")}`, "durada"),
      big(formatCount(record.peakViewers), "pic d'espectadors"),
      big(formatCount(record.likes), "m'agrades"),
      big(String(record.comments), "comentaris"),
      big(`+${record.newFollowers}`, "seguidors nous"),
      big(`+${formatCount(record.coins)}`, "monedes"),
    ),
    record.topGifter ? h("p.center", null, "Fan que més t'ha regalat: ", h("b", null, record.topGifter)) : null,
    wpm
      ? h(
          "section.card",
          null,
          h("h2", null, "Com has parlat"),
          h("p", null, `${words} paraules, unes ${wpm} per minut. `, paceHint(wpm)),
        )
      : null,
    player,
    h("p.muted.center", null, `Total: ${formatCount(store.stats.followers)} seguidors · ratxa de ${store.stats.streak} dies`),
    h("button.primary.wide", { onclick: () => go({ name: "home" }) }, "Tornar a l'inici"),
  );
}

function big(value: string, label: string) {
  return h("div.big-stat", null, h("b", null, value), h("small", null, label));
}

function paceHint(wpm: number): string {
  if (wpm < 90) return "Vas pausat; pots afegir una mica més de ritme.";
  if (wpm > 170) return "Vas molt ràpid; prova de fer pauses perquè el públic et segueixi.";
  return "És un bon ritme per a un directe.";
}
