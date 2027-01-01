import { useState, type FormEvent } from "react";
import { api } from "./api";

export type Prefs = { name: string; theme: "system" | "light" | "dark"; weekStart: 0 | 1; clock: "12" | "24" };
export const applyTheme = (theme: Prefs["theme"]) => {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
};

export default function Settings({ prefs, onSaved }: { prefs: Prefs; onSaved: (p: Prefs) => void }) {
  const [note, setNote] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try { onSaved(await api("/me", "PATCH", { ...f, weekStart: Number(f.weekStart) })); setNote("Settings saved"); }
    catch (err) { setNote((err as Error).message); }
  }
  return (
    <form key={JSON.stringify(prefs)} onSubmit={submit} className="card flex max-w-sm flex-col gap-3">
      <h2 className="text-xl">Settings</h2>
      <label className="flex flex-col">Name<input className="field" name="name" defaultValue={prefs.name} required maxLength={60} /></label>
      <label className="flex flex-col">Theme<select className="field" name="theme" defaultValue={prefs.theme}><option value="system">Match device</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <label className="flex flex-col">Week starts on<select className="field" name="weekStart" defaultValue={prefs.weekStart}><option value="0">Sunday</option><option value="1">Monday</option></select></label>
      <label className="flex flex-col">Time format<select className="field" name="clock" defaultValue={prefs.clock}><option value="12">12-hour</option><option value="24">24-hour</option></select></label>
      <button className="btn">Save settings</button>
      <p role="status">{note}</p>
    </form>
  );
}
