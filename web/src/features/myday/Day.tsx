import { useEffect, useState } from "react";
import { api } from "../../api";
import { useData } from "../../ui/data";
import { useConfirm } from "../../ui/Modal";
import { clockTime } from "../../format";

export type Event = { id: string; title: string; date: string; time: string | null };

export function Events({ date, clock, ev }: { date: string; clock: "12" | "24"; ev: ReturnType<typeof useData<Event[]>> }) {
  const confirm = useConfirm();
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-xl">Events</h2>
      {ev.status}
      {ev.data?.filter((e) => e.date === date).map((e) => (
        <p key={e.id} className="flex gap-2"><span className="flex-1">{clockTime(e.time, clock)} {e.title}</span><button className="text-sm underline" onClick={async () => (await confirm(`Delete the event “${e.title}”?`)) && ev.run(() => api("/life/events/" + e.id, "DELETE"))}>Delete</button></p>
      ))}
      <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = Object.fromEntries(new FormData(form));
        if (await ev.run(() => api("/life/events", "POST", { title: f.title, date, time: f.time || null }))) form.reset();
      }}>
        <input className="field flex-1" name="title" placeholder="New event" aria-label="New event" required />
        <input className="field" type="time" name="time" aria-label="Event time" />
        <button className="btn">Add event</button>
      </form>
    </section>
  );
}

// the end time is stored, so the timer keeps running when you change pages
export function Focus() {
  const [end, setEnd] = useState(() => Number(localStorage.getItem("focusEnd")));
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  const start = (minutes: number) => { const next = minutes ? Date.now() + minutes * 60000 : 0; localStorage.setItem("focusEnd", String(next)); setNow(Date.now()); setEnd(next); };
  return (
    <section className="card flex flex-wrap items-center gap-2">
      <h2 className="basis-full text-xl" role="timer">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : end ? "Session finished" : "Focus timer"}</h2>
      {[25, 50, 5].map((m) => <button key={m} className="btn soft" onClick={() => start(m)}>{m === 5 ? "5 min break" : `${m} min`}</button>)}
      <button className="underline" onClick={() => start(0)}>Reset</button>
    </section>
  );
}

export function Notes({ date }: { date: string }) {
  const path = "/life/days/" + date;
  const { data, run, status } = useData<{ note: string; reflection: string }>(path);
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-xl">Notes and reflection</h2>
      {status}
      {data && (["note", "reflection"] as const).map((k) => (
        <textarea key={k} className="field" defaultValue={data[k]} maxLength={5000} aria-label={k} placeholder={k === "note" ? "Today’s notes (saved when you click away)" : "Evening reflection: what went well?"}
          onBlur={(e) => run(() => api(path, "PUT", { [k]: e.target.value }))} />
      ))}
    </section>
  );
}
