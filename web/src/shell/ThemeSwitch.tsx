import { api, type Prefs } from "../api";
import { usePlanner } from "../planner";
import { readSchedule, saveSchedule } from "../theme";
import { validSchedule } from "../format";

const options: [Prefs["theme"], string][] = [["system", "Auto"], ["light", "Light"], ["dark", "Dark"]];
export default function ThemeSwitch() {
  const { prefs, setPrefs } = usePlanner();
  function pick(theme: Prefs["theme"]) {
    setPrefs({ ...prefs, theme }); // instant, even if the save fails while offline
    api("/me", "PATCH", { theme }).catch(() => {});
  }
  return (
    <div className="theme-bar flex flex-wrap items-start justify-end gap-2">
    <div className="tabs" role="group" aria-label="Pond theme">
      {options.map(([value, label]) => <button key={value} aria-pressed={prefs.theme === value} onClick={() => pick(value)}>{label}</button>)}
    </div>
    {prefs.theme === "system" && (
      <details>
        <summary className="btn soft">Schedule</summary>
        <form className="card mt-2 flex flex-col gap-2" onSubmit={(e) => {
          e.preventDefault();
          const s = Object.fromEntries(new FormData(e.currentTarget)) as ReturnType<typeof readSchedule>;
          if (validSchedule(s)) { saveSchedule(s); e.currentTarget.closest("details")!.open = false; }
          else alert("Put the four times in order, from sunrise to night.");
        }}>
          {(["sunrise", "day", "sunset", "night"] as const).map((k) => <label key={k} className="flex justify-between gap-3 capitalize">{k}<input className="field" type="time" name={k} defaultValue={readSchedule()[k]} required /></label>)}
          <button className="btn">Save times</button>
        </form>
      </details>
    )}
    </div>
  );
}
