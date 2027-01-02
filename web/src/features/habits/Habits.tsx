import { useState, type FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { api } from "../../api";
import { addDays, addMonths, longDate, offsetFor, streak, weekDays, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { Delete, useData } from "../../ui/data";
import { Modal } from "../../ui/Modal";
import { Empty, Flower, Scene } from "../../ui/bits";

type Habit = { id: string; name: string; perWeek: number; logs: { date: string }[] };

export default function Habits() {
  const { today, prefs } = usePlanner();
  const { data, run, status } = useData<Habit[]>("/life/habits");
  const [editing, setEditing] = useState<Partial<Habit> | null>(null);
  const [month, setMonth] = useState(today.slice(0, 8) + "01");
  const week = weekOf(today, prefs.weekStart);
  const length = Number(addDays(addMonths(month, 1), -1).slice(8));
  const days = Array.from({ length }, (_, i) => addDays(month, i));
  const blanks = offsetFor(new Date(month + "T00:00:00Z").getUTCDay(), prefs.weekStart);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { name: f.get("name"), perWeek: Number(f.get("perWeek")) };
    if (await run(() => (editing!.id ? api("/life/habits/" + editing!.id, "PATCH", body) : api("/life/habits", "POST", body)))) setEditing(null);
  }
  const toggle = (h: Habit, d: string, on: boolean) => run(() => api(`/life/habits/${h.id}/${d}`, "PUT", { done: !on }));
  return (
    <>
      <Scene image="bee" title="Habits" position="center 40%"><p>Little rituals that help you bloom.</p></Scene>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" onClick={() => setEditing({})}><Plus size={18} />New habit</button>
        <span className="ml-auto flex items-center gap-1">
          <button className="icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></button>
          <b>{longDate(month, { month: "long", year: "numeric" })}</b>
          <button className="icon" aria-label="Next month" disabled={addMonths(month, 1) > today} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></button>
        </span>
      </div>
      {status}
      {data?.length === 0 && <div className="card"><Empty>No habits yet. Start with one small one.</Empty></div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {data?.map((h) => {
          const dates = new Set(h.logs.map((l) => l.date));
          const thisWeek = week.filter((d) => dates.has(d)).length;
          const passed = days.filter((d) => d <= today);
          const consistency = passed.length ? Math.min(100, Math.round((passed.filter((d) => dates.has(d)).length / Math.max(1, (passed.length * h.perWeek) / 7)) * 100)) : 0;
          return (
            <section key={h.id} className="card accented tint-lavender flex flex-col gap-3">
              <header className="flex items-center gap-3">
                <Flower total={h.perWeek} filled={thisWeek} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl break-words">{h.name}</h2>
                  <p className="muted text-sm">{h.perWeek === 7 ? "Every day" : `${h.perWeek} times a week`} · {thisWeek} of {h.perWeek} this week</p>
                </div>
                <button className="icon" aria-label={`Edit ${h.name}`} onClick={() => setEditing(h)}><Pencil size={16} /></button>
                <Delete what={`the habit “${h.name}” and its history`} onYes={() => run(() => api("/life/habits/" + h.id, "DELETE"))} />
              </header>
              <div className="flex flex-wrap gap-2 text-sm"><span className="chip">Day streak: {streak([...dates], today)}</span><span className="chip">{consistency}% consistency in {longDate(month, { month: "long" })}</span></div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {week.map((d) => (
                  <span key={d} className="flex flex-col items-center gap-1">
                    <span className="label">{longDate(d, { weekday: "short" })}</span>
                    <button disabled={d > today} aria-pressed={dates.has(d)} aria-label={`${h.name}, ${longDate(d)}`} onClick={() => toggle(h, d, dates.has(d))}
                      className={`grid size-10 place-items-center rounded-full border border-[var(--line)] ${dates.has(d) ? "bg-[var(--forest)] text-white" : ""}`}>{dates.has(d) ? <Check size={18} /> : Number(d.slice(8))}</button>
                  </span>
                ))}
              </div>
              <details>
                <summary className="label">Month view</summary>
                <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
                  {weekDays(prefs.weekStart).map((d) => <b key={d} className="label">{d}</b>)}
                  {Array.from({ length: blanks }, (_, i) => <span key={"x" + i} />)}
                  {days.map((d) => (
                    <button key={d} disabled={d > today} aria-pressed={dates.has(d)} aria-label={`${h.name}, ${longDate(d)}`} onClick={() => toggle(h, d, dates.has(d))}
                      className={`min-h-9 rounded-lg ${dates.has(d) ? "bg-[var(--lavender)] font-bold text-[#2f2746]" : "bg-[color-mix(in_srgb,var(--sage)_20%,transparent)]"}`}>{Number(d.slice(8))}</button>
                  ))}
                </div>
              </details>
            </section>
          );
        })}
      </div>
      {editing && (
        <Modal title={editing.id ? "Edit habit" : "New habit"} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1"><span className="label">Name</span><input className="field" name="name" defaultValue={editing.name} required maxLength={200} autoFocus /></label>
            <label className="flex flex-col gap-1"><span className="label">How often</span>
              <select className="field" name="perWeek" defaultValue={editing.perWeek ?? 7}>{[7, 6, 5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n === 7 ? "Every day" : `${n} ${n === 1 ? "time" : "times"} a week`}</option>)}</select>
            </label>
            <button className="btn self-end">Save habit</button>
          </form>
        </Modal>
      )}
    </>
  );
}
