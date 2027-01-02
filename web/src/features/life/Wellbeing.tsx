import { useState } from "react";
import { api } from "../../api";
import { Delete, submit, useData } from "../../ui/data";

type Book = { id: string; title: string; author: string; pages: number; current: number; notes: string };
type Day = { water: number; sleep: number | null; mood: string; journal: string; note: string; reflection: string };

export function Wellness({ today }: { today: string }) {
  const path = "/life/days/" + today;
  const { data, run, status } = useData<Day>(path);
  const put = (change: Partial<Day>) => run(() => api(path, "PUT", change));
  if (!data) return status;
  return (
    <>
      {status}
      <section className="card flex items-center gap-3">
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
        <form key={date} className="card flex flex-col gap-3" onSubmit={async (e) => {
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
        <input className="field flex-1" name="title" placeholder="Book title" aria-label="Book title" required />
        <input className="field" name="author" placeholder="Author" aria-label="Author" />
        <input className="field w-24" name="pages" type="number" min={1} max={20000} placeholder="Pages" aria-label="Pages" required />
        <button className="btn">Add book</button>
      </form>
      {status}
      {data?.length === 0 && <p>Your shelf is empty. Add a book above.</p>}
      {data?.map((b) => (
        <section key={b.id} className="card flex flex-col gap-2">
          <h2 className="text-xl">{b.title}</h2>
          <p className="text-sm opacity-70">{b.author} {b.current === b.pages ? "Completed" : b.current ? "Currently reading" : "To read"}</p>
          <progress className="h-2 w-full " value={b.current} max={b.pages} />
          <label>Page <input className="field w-24" type="number" min={0} max={b.pages} defaultValue={b.current} onBlur={(e) => run(() => api("/life/books/" + b.id, "PATCH", { current: Number(e.target.value) }))} /> of {b.pages}</label>
          <textarea className="field" defaultValue={b.notes} maxLength={10000} placeholder="Notes and quotes (saved when you click away)" aria-label={`Notes on ${b.title}`} onBlur={(e) => run(() => api(`/life/books/${b.id}/notes`, "PUT", { notes: e.target.value }))} />
          <Delete what={`the book “${b.title}”`} onYes={() => run(() => api("/life/books/" + b.id, "DELETE"))} />
        </section>
      ))}
    </>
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
        <input className="field flex-1" name="name" aria-label={title + " entry"} placeholder="What was it?" required />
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
