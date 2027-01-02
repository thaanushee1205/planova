import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api";
import { addDays, longDate, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { Bar, Card, Empty } from "../../ui/bits";
import { useData } from "../../ui/data";
import Routines from "./Routines";

type Item = { id: string; title: string; date: string; status: string; amount: number | null; details: string };
const kinds = ["Strength", "Weights", "Cardio", "Walking", "Running", "Cycling", "Yoga", "Pilates", "Mobility", "Stretching", "Home"];
const numbers = [["sets", "Sets"], ["reps", "Reps"], ["weight", "Weight (kg)"], ["distance", "Distance (km)"]] as const;
const read = (x: Item): Record<string, string> => { try { return JSON.parse(x.details || "{}"); } catch { return {}; } };

function RestTimer() {
  const [end, setEnd] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => { if (!end) return; const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, [end]);
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  return (
    <Card title="Rest timer">
      <p className="num text-4xl" role="timer">{left}s</p>
      {!!end && !left && <p role="status">Rest over. Start your next set.</p>}
      <div className="flex flex-wrap gap-2">
        {[30, 60, 90].map((s) => <button key={s} className="btn soft" onClick={() => setEnd(Date.now() + s * 1000)}>{s} seconds</button>)}
        <button className="btn soft" onClick={() => setEnd(0)}>Stop</button>
      </div>
    </Card>
  );
}

export default function Workouts() {
  const { today, prefs } = usePlanner();
  const [date, setDate] = useState(today);
  const [editing, setEditing] = useState<Item | null>(null);
  const [target, setTarget] = useState(() => Number(localStorage.getItem("moveTarget")) || 150);
  const { data, run, status } = useData<Item[]>("/life/records/workout");
  const all = data ?? [];
  const done = all.filter((x) => x.status === "done");
  const week = weekOf(date, prefs.weekStart);
  const minutes = week.map((d) => done.filter((x) => x.date === d).reduce((n, x) => n + (x.amount ?? 0), 0));
  const sum = minutes.reduce((a, b) => a + b, 0);
  const part = Math.min(1, sum / target);
  const day = all.filter((x) => x.date === date);
  const old = editing ? read(editing) : {};
  const best = new Map<string, number>();
  done.forEach((x) => { const w = Number(read(x).weight || 0); if (w > (best.get(x.title) ?? 0)) best.set(x.title, w); });

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { title, amount, ...rest } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const body = { title, date, amount: amount ? Number(amount) : null, details: JSON.stringify(rest) };
    const ok = await run(() => editing ? api(`/life/records/${editing.id}`, "PATCH", body) : api("/life/records", "POST", { ...body, kind: "workout", status: "planned" }));
    if (ok) { form.reset(); setEditing(null); }
  }

  return (
    <>
      <header className="card flex flex-wrap items-center gap-4">
        <div className="flex-1">
          <h1 className="text-4xl">Movement studio</h1>
          <input type="date" className="field mt-2" aria-label="Day" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setEditing(null); } }} />
        </div>
        <svg viewBox="0 0 120 120" className="w-36" role="img" aria-label={`${sum} of ${target} minutes this week`}>
          <circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" strokeWidth="7" />
          <circle cx="60" cy="60" r="52" fill="none" stroke="#5eead4" strokeWidth="7" strokeLinecap="round" pathLength="1" strokeDasharray={`${part} 1`} transform="rotate(-90 60 60)" style={{ filter: `drop-shadow(0 0 ${2 + part * 10}px #5eead4)`, transition: "stroke-dasharray 0.8s" }} />
          <text x="60" y="68" textAnchor="middle" fontSize="28" fill="currentColor">{sum}</text>
        </svg>
      </header>
      {status}
      <Card title="Movement this week">
        <div className="flex h-32 items-end gap-2">
          {week.map((d, i) => <div key={d} className="flex h-full flex-1 flex-col items-center justify-end text-xs"><span>{minutes[i]}</span><div className="w-full rounded-t-lg bg-[var(--accent)]" style={{ height: `${Math.max(3, (minutes[i] / Math.max(1, ...minutes)) * 70)}%` }} /><span>{longDate(d, { weekday: "short" })}</span></div>)}
        </div>
        <label className="text-sm">Weekly target (minutes) <input type="number" min={1} className="field w-24" value={target} onChange={(e) => { const n = Number(e.target.value); if (n > 0) { setTarget(n); localStorage.setItem("moveTarget", String(n)); } }} /></label>
        <Bar value={Math.min(sum, target)} max={target} label="Weekly target progress" />
      </Card>
      <Card title="Exercises for this day">
        {day.map((x) => {
          const d = read(x);
          return (
            <div key={x.id} className="task flex-wrap">
              <input type="checkbox" className="check" aria-label={`${x.title} completed`} checked={x.status === "done"} onChange={(e) => run(() => api(`/life/records/${x.id}`, "PATCH", { status: e.target.checked ? "done" : "planned" }))} />
              <span className="min-w-0 flex-1"><b>{x.title}</b><span className="muted block text-sm">{[d.category, d.sets && `${d.sets} sets`, d.reps && `${d.reps} reps`, d.weight && `${d.weight} kg`, d.distance && `${d.distance} km`, x.amount && `${x.amount} min`, d.notes].filter(Boolean).join(", ")}</span></span>
              <button className="label underline" onClick={() => setEditing(x)}>Edit</button>
              <button className="label underline" onClick={() => run(() => api("/life/records", "POST", { kind: "workout", title: x.title, date: addDays(x.date, 7), amount: x.amount, details: x.details, status: "planned" }))}>Copy to next week</button>
              <button className="label underline" onClick={() => confirm(`Remove ${x.title}?`) && run(() => api(`/life/records/${x.id}`, "DELETE"))}>Remove</button>
            </div>
          );
        })}
        {!day.length && <Empty>No exercises on this day. Add one below, or leave it as a rest day.</Empty>}
      </Card>
      <Routines date={date} dayExercises={day} onAdded={() => run()} />
      <Card title={editing ? "Edit exercise" : "Add an exercise"}>
        <form key={editing?.id ?? "new"} onSubmit={save} className="grid gap-2 sm:grid-cols-3">
          <input className="field sm:col-span-2" name="title" required maxLength={200} placeholder="Exercise name" aria-label="Exercise name" defaultValue={editing?.title} />
          <select className="field" name="category" aria-label="Category" defaultValue={old.category}>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
          {numbers.map(([k, label]) => <input key={k} className="field" type="number" min={0} step="any" name={k} placeholder={label} aria-label={label} defaultValue={old[k]} />)}
          <input className="field" type="number" min={0} max={1440} name="amount" placeholder="Minutes" aria-label="Duration in minutes" defaultValue={editing?.amount ?? ""} />
          <input className="field sm:col-span-3" name="notes" maxLength={1000} placeholder="Notes" aria-label="Notes" defaultValue={old.notes} />
          <button className="btn">{editing ? "Save changes" : "Add exercise"}</button>
          {editing && <button type="button" className="btn soft" onClick={() => setEditing(null)}>Cancel</button>}
        </form>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <RestTimer />
        <Card title="Heaviest lifts">
          {[...best].map(([name, w]) => <p key={name} className="flex justify-between"><span>{name}</span><b>{w} kg</b></p>)}
          {!best.size && <p className="muted">Complete an exercise with a weight to see it here.</p>}
        </Card>
      </div>
    </>
  );
}
