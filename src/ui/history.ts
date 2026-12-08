import { h, icon } from "../lib/dom";
import { store, type LiveRecord } from "../lib/store";
import { formatCount } from "../live/audience";
import { deleteVideo, getVideo, shareVideo } from "../lib/videos";
import { go } from "../main";

export function historyScreen(): HTMLElement {
  const list = h("div.list");
  const render = () => {
    list.replaceChildren(
      ...(store.history.length ? store.history.map(row) : [h("p.muted.center", null, "Encara no has fet cap directe.")]),
    );
  };

  function row(r: LiveRecord) {
    const d = new Date(r.startedAt);
    const player = h("div.player");
    return h(
      "article.card.history-row",
      null,
      h(
        "div.row-head",
        null,
        h(
          "div",
          null,
          h("b", null, r.title || "Directe sense títol"),
          h("small.muted", null, `${d.toLocaleDateString("ca")} ${d.toLocaleTimeString("ca", { hour: "2-digit", minute: "2-digit" })} · ${Math.round(r.seconds / 60)} min`),
        ),
        h(
          "button.iconbtn",
          {
            "aria-label": "Esborrar",
            onclick: async () => {
              await deleteVideo(r.id);
              store.removeHistory(r.id);
              render();
            },
          },
          icon("trash", 18),
        ),
      ),
      h(
        "div.row-stats",
        null,
        `${formatCount(r.peakViewers)} espectadors · ${formatCount(r.likes)} m'agrades · +${r.newFollowers} seguidors · +${formatCount(r.coins)} monedes`,
      ),
      r.hasVideo
        ? h(
            "button.secondary",
            {
              onclick: async (e: Event) => {
                const blob = await getVideo(r.id);
                if (!blob) return;
                (e.currentTarget as HTMLElement).remove();
                player.append(
                  h("video", { src: URL.createObjectURL(blob), controls: true, playsInline: true }),
                  h("button.secondary", { onclick: () => shareVideo(blob, `encore-${r.id}`) }, icon("share", 16), " Desar"),
                );
              },
            },
            icon("play", 16),
            " Veure gravació",
          )
        : null,
      player,
    );
  }

  render();
  return h(
    "main.screen",
    null,
    h("header.topbar", null, h("button.iconbtn", { "aria-label": "Enrere", onclick: () => go({ name: "home" }) }, icon("back")), h("h1", null, "Historial")),
    list,
  );
}
