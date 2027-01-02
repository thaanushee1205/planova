import type { Prefs } from "./api";
import { isNight } from "./format";

// "system" is Auto: day from 6 AM, night from 6 PM, by this device's clock
let choice: Prefs["theme"] = "system";
const paint = () => { document.documentElement.dataset.theme = choice === "system" ? (isNight(new Date()) ? "dark" : "light") : choice; };
export const applyTheme = (theme: Prefs["theme"]) => { choice = theme; paint(); };
applyTheme(JSON.parse(localStorage.getItem("prefs") ?? "null")?.theme ?? "system");
setInterval(paint, 15_000);
document.addEventListener("visibilitychange", paint);
export const forget = () => { ["prefs", "tasks", "reminded", "focusEnd"].forEach((k) => localStorage.removeItem(k)); applyTheme("system"); };
