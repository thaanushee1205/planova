import { useState, type FormEvent } from "react";
import { longDate } from "../../format";
import { usePlanner } from "../../planner";
import { Card } from "../../ui/bits";

type Entry = { mood: string; energy: string; gratitude: string; thoughts: string };
const moods = [["😔", "Low"], ["😴", "Tired"], ["😌", "Calm"], ["🙂", "Good"], ["🥰", "Loved"]];

export default function PrivateJournal() {
  const { today, prefs } = usePlanner();
  // one journal per account on this device
  const key = prefs.email ? `journal:${prefs.email}` : "";
  const load = (): Record<string, Entry> => { try { return JSON.parse((key && localStorage.getItem(key)) || "{}"); } catch { return {}; } };
  const [entries, setEntries] = useState(load);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const entry = entries[date];

  function store(next: Record<string, Entry>, done: string) {
    try { localStorage.setItem(key, JSON.stringify(next)); setEntries(next); setNote(done); return true; }
    catch { setNote("This browser couldn't save the entry. Copy your text before leaving."); return false; }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    store({ ...load(), [date]: { mood: f.mood ?? "", energy: f.energy ?? "", gratitude: f.gratitude, thoughts: f.thoughts } }, "Saved on this device");
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "planova-journal.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!key) return <p className="muted">Loading your journal…</p>;
  return (
    <>
      <Card title="A moment for you">
        <p className="muted">Some days need a quiet ending.</p>
        <p className="text-sm">Entries here stay in this browser and are not sent to your account. Anyone who can use this browser profile could read them. Clearing browser data erases them.</p>
        <input type="date" className="field self-start" aria-label="Journal date" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setNote(""); } }} />
        <form key={date + (entry ? "saved" : "new")} onSubmit={save} className="flex flex-col gap-3">
          <fieldset className="flex flex-wrap gap-2">
            <legend>Mood</legend>
            {moods.map(([face, name]) => <label key={face} className="btn soft text-2xl has-[:checked]:bg-[var(--chip)]"><input type="radio" name="mood" value={face} defaultChecked={entry?.mood === face} className="sr-only peer" aria-label={name} /><span className="peer-focus-visible:underline">{face}</span></label>)}
          </fieldset>
          <label>Energy <select name="energy" className="field" defaultValue={entry?.energy}><option value="">Not set</option>{["1", "2", "3", "4", "5"].map((n) => <option key={n}>{n}</option>)}</select></label>
          <textarea name="gratitude" className="field min-h-24" placeholder="What are you grateful for?" aria-label="Gratitude" defaultValue={entry?.gratitude} />
          <textarea name="thoughts" className="field min-h-40" placeholder="What is on your mind?" aria-label="Thoughts" defaultValue={entry?.thoughts} />
          <button className="btn self-start">Save entry</button>
        </form>
        <p role="status">{note}</p>
      </Card>
      <Card title="Past entries">
        {Object.keys(entries).sort().reverse().map((d) => (
          <div key={d} className="task items-center">
            <button className="min-w-0 flex-1 truncate text-left" onClick={() => { setDate(d); setNote(""); }}><b>{longDate(d, { day: "numeric", month: "short", year: "numeric" })}</b> {entries[d].mood} <span className="muted">{entries[d].thoughts || entries[d].gratitude}</span></button>
            <button className="label underline" onClick={() => { if (confirm("Delete this entry? It can't be recovered.")) { const next = load(); delete next[d]; store(next, "Entry deleted"); } }}>Delete</button>
          </div>
        ))}
        {Object.keys(entries).length ? <button className="btn soft self-start" onClick={download}>Download a backup</button> : <p className="muted">Your saved entries will appear here.</p>}
      </Card>
    </>
  );
}
