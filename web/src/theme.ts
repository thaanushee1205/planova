import type { Prefs } from "./api";

export const applyTheme = (theme: Prefs["theme"]) => {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
};
export const forget = () => { ["prefs", "tasks", "reminded", "focusEnd"].forEach((k) => localStorage.removeItem(k)); applyTheme("system"); };
