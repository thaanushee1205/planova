import { api, type Prefs } from "../api";
import { usePlanner } from "../planner";

const options: [Prefs["theme"], string][] = [["system", "Auto"], ["light", "Day"], ["dark", "Night"]];
export default function ThemeSwitch() {
  const { prefs, setPrefs } = usePlanner();
  function pick(theme: Prefs["theme"]) {
    setPrefs({ ...prefs, theme }); // instant, even if the save fails while offline
    api("/me", "PATCH", { theme }).catch(() => {});
  }
  return (
    <div className="tabs self-end" role="group" aria-label="Pond theme">
      {options.map(([value, label]) => <button key={value} aria-pressed={prefs.theme === value} onClick={() => pick(value)}>{label}</button>)}
    </div>
  );
}
