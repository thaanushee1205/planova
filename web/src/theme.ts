import type { Prefs } from "./api";
import { defaultSchedule, phaseOf, validSchedule, type Schedule } from "./format";

export function readSchedule(): Schedule {
  try {
    const s = { ...defaultSchedule, ...JSON.parse(localStorage.getItem("schedule") ?? "{}") };
    return validSchedule(s) ? s : defaultSchedule;
  } catch { return defaultSchedule; }
}
// "system" is Auto and follows the schedule on this device's clock
let choice: Prefs["theme"] = "system";
const paint = () => {
  const phase = choice === "system" ? phaseOf(new Date(), readSchedule()) : choice === "dark" ? "night" : "day";
  document.documentElement.dataset.phase = phase;
  document.documentElement.dataset.theme = phase === "night" ? "dark" : "light";
};
export const applyTheme = (theme: Prefs["theme"]) => { choice = theme; paint(); };
export const saveSchedule = (s: Schedule) => { localStorage.setItem("schedule", JSON.stringify(s)); paint(); };
applyTheme(JSON.parse(localStorage.getItem("prefs") ?? "null")?.theme ?? "system");
setInterval(paint, 15_000);
document.addEventListener("visibilitychange", paint);
export const forget = () => { ["prefs", "tasks", "reminded", "focusEnd"].forEach((k) => localStorage.removeItem(k)); applyTheme("system"); };
