import { useEffect, useState, type FormEvent } from "react";
import { api } from "./api";
import { streak } from "./format";

type Goal = { id: string; title: string; targetDate: string | null; progress: number };
type Item = { id: string; title: string; done: boolean };
type Book = { id: string; title: string; author: string; pages: number; current: number; notes: string };
type Habit = { id: string; name: string; perWeek: number; logs: { date: string }[] };
type Day = { water: number; sleep: number | null; mood: string; journal: string; note: string; reflection: string };

// loads one resource; every change is saved first, then reloaded
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [note, setNote] = useState("");
  async function run(work?: () => Promise<unknown>) {
    try { await work?.(); setData(await api(path)); setNote(""); return true; }
    catch (e) { setNote((e as Error).message); return false; }
  }
  useEffect(() => { setData(null); run(); }, [path]);
  return { data, run, status: note ? <p role="alert">{note}</p> : data === null ? <p>Loading…</p> : null };
}
export async function submit(e: FormEvent<HTMLFormElement>, save: (f: Record<string, string>) => Promise<boolean>) {
  e.preventDefault();
  const form = e.currentTarget;
  if (await save(Object.fromEntries(new FormData(form)) as Record<string, string>)) form.reset();
}
export const Delete = ({ onYes }: { onYes: () => void }) => <button className="self-start text-sm underline" onClick={() => window.confirm("Delete this for good?") && onYes()}>Delete</button>;

export function Goals() {
  const { data, run, status } = useData<Goal[]>("/life/goals");
  return (
    <>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/goals", "POST", { title: f.title, targetDate: f.targetDate || null })))}>
        <input className="field flex-1" name="title" placeholder="A goal you want to reach" required />
        <input className="field" type="date" name="targetDate" aria-label="Target date" />
        <button className="btn">Add goal</button>
      </form>
      {status}
      {data?.length === 0 && <p>No goals yet. Add one above.</p>}
      {data?.map((g) => (
        <section key={g.id} className="card flex flex-col gap-2">
          <h2 className="text-xl">{g.title}</h2>
          <p className="text-sm opacity-70">{g.progress}% {g.targetDate && `, due ${g.targetDate}`}</p>
          <input type="range" step={5} defaultValue={g.progress} aria-label={`Progress on ${g.title}`} className="accent-[var(--sage)]"
            onPointerUp={(e) => run(() => api("/life/goals/" + g.id, "PATCH", { progress: Number(e.currentTarget.value) }))}
            onKeyUp={(e) => run(() => api("/life/goals/" + g.id, "PATCH", { progress: Number(e.currentTarget.value) }))} />
          <Checklist kind="milestones" parentId={g.id} />
          <Delete onYes={() => run(() => api("/life/goals/" + g.id, "DELETE"))} />
        </section>
      ))}
    </>
  );
}

export function Habits({ today }: { today: string }) {
  const { data, run, status } = useData<Habit[]>("/life/habits");
  const week = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(today) - (6 - i) * 864e5).toISOString().slice(0, 10));
  return (
    <>
      <form className="flex gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/habits", "POST", f)))}>
        <input className="field flex-1" name="name" placeholder="New habit" required />
        <input className="field w-20" name="perWeek" type="number" min={1} max={7} defaultValue={7} aria-label="Times per week" />
        <button className="btn">Add habit</button>
      </form>
      {status}
      {data?.length === 0 && <p>No habits yet. Start with one small one.</p>}
      {data?.map((h) => {
        const dates = h.logs.map((l) => l.date);
        return (
          <section key={h.id} className="card flex flex-col gap-2">
            <h2 className="text-xl">{h.name}</h2>
            <p className="text-sm opacity-70">Current streak: {streak(dates, today)} days. Last 7 days: {week.filter((d) => dates.includes(d)).length} of {h.perWeek}</p>
            <div className="flex gap-1">
              {week.map((d) => (
                <button key={d} aria-pressed={dates.includes(d)} aria-label={d} className={`size-10 rounded-full border ${dates.includes(d) ? "bg-[var(--sage)] text-black" : ""}`}
                  onClick={() => run(() => api(`/life/habits/${h.id}/${d}`, "PUT", { done: !dates.includes(d) }))}>{Number(d.slice(8))}</button>
              ))}
            </div>
            <Delete onYes={() => run(() => api("/life/habits/" + h.id, "DELETE"))} />
          </section>
        );
      })}
    </>
  );
}

export function Wellness({ today }: { today: string }) {
  const path = "/life/days/" + today;
  const { data, run, status } = useData<Day>(path);
  const put = (change: Partial<Day>) => run(() => api(path, "PUT", change));
  if (!data) return status;
  return (
    <>
      {status}
      <section className="card tape flex items-center gap-3">
        <h2 className="flex-1 text-xl">Water: {data.water} glasses</h2>
        <button className="btn" disabled={!data.water} onClick={() => put({ water: data.water - 1 })}>Remove</button>
        <button className="btn" onClick={() => put({ water: data.water + 1 })}>Add glass</button>
      </section>
      <section className="card flex flex-col gap-2">
        <label>Hours slept last night <input className="field w-24" type="number" min={0} max={24} step={0.5} defaultValue={data.sleep ?? ""} onBlur={(e) => put({ sleep: e.target.value ? Number(e.target.value) : null })} /></label>
      </section>
      <Logs date={today} kind="food" title="Food" unit="kcal" />
      <Logs date={today} kind="workout" title="Workouts" unit="minutes" />
      <Logs date={today} kind="selfcare" title="Self-care" unit="minutes" />
    </>
  );
}

export function Journal({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const path = "/life/days/" + date;
  const { data, run, status } = useData<Day>(path);
  const [saved, setSaved] = useState("");
  return (
    <>
      <input type="date" className="field self-start" value={date} aria-label="Journal date" onChange={(e) => { if (e.target.value) { setDate(e.target.value); setSaved(""); } }} />
      <Search onPick={setDate} />
      {status}
      {data && (
        <form key={date} className="card tape flex flex-col gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          setSaved((await run(() => api(path, "PUT", f))) ? "Entry saved" : "");
        }}>
          <label>Mood <select className="field" name="mood" defaultValue={data.mood}>{["", "Great", "Good", "Okay", "Low"].map((m) => <option key={m} value={m}>{m || "Not set"}</option>)}</select></label>
          <textarea className="field min-h-48" name="journal" defaultValue={data.journal} maxLength={20000} placeholder="How was your day?" aria-label="Journal entry" />
          <button className="btn self-start">Save entry</button>
          <p role="status">{saved}</p>
        </form>
      )}
    </>
  );
}

export function Books() {
  const { data, run, status } = useData<Book[]>("/life/books");
  return (
    <>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/books", "POST", { ...f, pages: Number(f.pages) })))}>
        <input className="field flex-1" name="title" placeholder="Book title" required />
        <input className="field" name="author" placeholder="Author" />
        <input className="field w-24" name="pages" type="number" min={1} max={20000} placeholder="Pages" required />
        <button className="btn">Add book</button>
      </form>
      {status}
      {data?.length === 0 && <p>Your shelf is empty. Add a book above.</p>}
      {data?.map((b) => (
        <section key={b.id} className="card flex flex-col gap-2">
          <h2 className="text-xl">{b.title}</h2>
          <p className="text-sm opacity-70">{b.author} {b.current === b.pages ? "Completed" : b.current ? "Currently reading" : "To read"}</p>
          <progress className="h-2 w-full accent-[var(--sage)]" value={b.current} max={b.pages} />
          <label>Page <input className="field w-24" type="number" min={0} max={b.pages} defaultValue={b.current} onBlur={(e) => run(() => api("/life/books/" + b.id, "PATCH", { current: Number(e.target.value) }))} /> of {b.pages}</label>
          <textarea className="field" defaultValue={b.notes} maxLength={10000} placeholder="Notes and quotes (saved when you click away)" aria-label={`Notes on ${b.title}`} onBlur={(e) => run(() => api(`/life/books/${b.id}/notes`, "PUT", { notes: e.target.value }))} />
          <Delete onYes={() => run(() => api("/life/books/" + b.id, "DELETE"))} />
        </section>
      ))}
    </>
  );
}

export function Checklist({ kind, parentId }: { kind: "subtasks" | "milestones"; parentId: string }) {
  const { data, run, status } = useData<Item[]>(`/life/${kind}/${parentId}`);
  return (
    <div className="flex basis-full flex-col gap-1">
      {status}
      {data?.map((i) => (
        <div key={i.id} className="flex items-center gap-2">
          <input type="checkbox" checked={i.done} aria-label={i.title} onChange={() => run(() => api(`/life/${kind}/${i.id}`, "PATCH", { done: !i.done }))} />
          <span className="flex-1">{i.title}</span>
          <button className="text-sm underline" onClick={() => run(() => api(`/life/${kind}/${i.id}`, "DELETE"))}>Remove</button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => submit(e, (f) => run(() => api(`/life/${kind}/${parentId}`, "POST", f)))}>
        <input className="field flex-1" name="title" placeholder={kind === "subtasks" ? "Add a subtask" : "Add a milestone"} required />
        <button className="btn">Add</button>
      </form>
    </div>
  );
}

function Logs({ date, kind, title, unit }: { date: string; kind: string; title: string; unit: string }) {
  const { data, run, status } = useData<{ id: string; kind: string; name: string; amount: number | null }[]>("/life/logs/" + date);
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-xl">{title}</h2>
      {status}
      {data?.filter((l) => l.kind === kind).map((l) => (
        <p key={l.id} className="flex gap-2"><span className="flex-1">{l.name}</span>{l.amount != null && `${l.amount} ${unit}`}<button className="text-sm underline" onClick={() => run(() => api("/life/logs/" + l.id, "DELETE"))}>Remove</button></p>
      ))}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/logs", "POST", { date, kind, name: f.name, amount: f.amount ? Number(f.amount) : null })))}>
        <input className="field flex-1" name="name" aria-label={title} placeholder="What was it?" required />
        <input className="field w-28" name="amount" type="number" min={0} max={20000} placeholder={unit} />
        <button className="btn">Log</button>
      </form>
    </section>
  );
}

function Search({ onPick }: { onPick: (date: string) => void }) {
  const [hits, setHits] = useState<{ date: string; journal: string }[] | null>(null);
  const [error, setError] = useState("");
  return (
    <>
      <form className="flex gap-2" onSubmit={async (e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q"));
        try { setHits(await api("/life/search?q=" + encodeURIComponent(q))); setError(""); } catch (err) { setError((err as Error).message); }
      }}>
        <input className="field flex-1" name="q" placeholder="Search your journal" required />
        <button className="btn">Search</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {hits?.length === 0 && <p>No entries match.</p>}
      {hits?.map((h) => <button key={h.date} className="card text-left" onClick={() => onPick(h.date)}>{h.date}: {h.journal.slice(0, 80)}</button>)}
    </>
  );
}
