import "./styles.css";
import { store } from "./lib/store";
import { homeScreen } from "./ui/home";
import { onboardingScreen } from "./ui/onboarding";
import { settingsScreen } from "./ui/settings";
import { historyScreen } from "./ui/history";
import { liveScreen, type LiveOptions } from "./ui/live";
import { summaryScreen, type Summary } from "./ui/summary";

export type Route =
  | { name: "home" }
  | { name: "onboarding" }
  | { name: "settings" }
  | { name: "history" }
  | { name: "live"; options: LiveOptions }
  | { name: "summary"; summary: Summary };

const root = document.getElementById("app")!;
let cleanup: (() => void) | void;

export function go(route: Route) {
  cleanup?.();
  cleanup = undefined;
  root.replaceChildren();
  switch (route.name) {
    case "home":
      root.append(homeScreen());
      break;
    case "onboarding":
      root.append(onboardingScreen());
      break;
    case "settings":
      root.append(settingsScreen());
      break;
    case "history":
      root.append(historyScreen());
      break;
    case "live": {
      const { el, dispose } = liveScreen(route.options);
      root.append(el);
      cleanup = dispose;
      break;
    }
    case "summary":
      root.append(summaryScreen(route.summary));
      break;
  }
  window.scrollTo(0, 0);
}

go(store.profile.onboarded ? { name: "home" } : { name: "onboarding" });

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
