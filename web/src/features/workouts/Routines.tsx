import type { FormEvent } from "react";
import { api } from "../../api";
import { longDate } from "../../format";
import { Card } from "../../ui/bits";
import { useData } from "../../ui/data";

type Step = { title: string; amount: number | null; details: string };
type Routine = { id: string; title: string; details: string };
const steps = (r: Routine): Step[] => { try { const list = JSON.parse(r.details || "[]"); return Array.isArray(list) ? list : []; } catch { return []; } };
const read = (s: Step): Record<string, string> => { try { return JSON.parse(s.details || "{}"); } catch { return {}; } };
const summary = (s: Step) => { const d = read(s); return [d.sets && `${d.sets} sets`, d.reps && `${d.reps} reps`, d.weight && `${d.weight} kg`, d.distance && `${d.distance} km`, s.amount && `${s.amount} min`].filter(Boolean).join(", "); };

export default function Routines({ date, dayExercises, onAdded }: { date: string; dayExercises: Step[]; onAdded: () => void }) {
  const { data, run, status } = useData<Routine[]>("/life/records/routine");
  const update = (r: Routine, list: Step[]) => run(() => api(`/life/records/${r.id}`, "PATCH", { details: JSON.stringify(list) }));

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const title = String(new FormData(form).get("title")).trim();
    const list = dayExercises.map(({ title, amount, details }) => ({ title, amount, details }));
    if (title && (await run(() => api("/life/records", "POST", { kind: "routine", title, details: JSON.stringify(list) })))) form.reset();
  }

  async function addStep(e: FormEvent<HTMLFormElement>, r: Routine) {
    e.preventDefault();
    const form = e.currentTarget;
    const { title, amount, ...rest } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (title.trim() && (await update(r, [...steps(r), { title: title.trim(), amount: amount ? Number(amount) : null, details: JSON.stringify(rest) }]))) form.reset();
  }

  const apply = (r: Routine) => run(async () => {
    try { for (const s of steps(r)) await api("/life/records", "POST", { kind: "workout", title: s.title, amount: s.amount, details: s.details, date, status: "planned" }); }
    finally { onAdded(); }
  });

  return (
    <Card title="Routines">
      {status}
      {data?.map((r) => (
        <details key={r.id} className="border-b border-[var(--line)] pb-3">
          <summary><b>{r.title}</b> <span className="muted text-sm">{steps(r).length} {steps(r).length === 1 ? "exercise" : "exercises"}</span></summary>
          {steps(r).map((s, i) => (
            <div key={i} className="task items-center">
              <span className="min-w-0 flex-1">{s.title}<span className="muted block text-sm">{summary(s)}</span></span>
              <button className="label underline" onClick={() => update(r, steps(r).filter((_, n) => n !== i))}>Remove</button>
            </div>
          ))}
          <form onSubmit={(e) => addStep(e, r)} className="my-2 flex flex-wrap gap-2">
            <input className="field flex-1" name="title" required maxLength={200} placeholder="Exercise name" aria-label="Exercise name" />
            {[["sets", "Sets"], ["reps", "Reps"], ["amount", "Minutes"]].map(([k, label]) => <input key={k} className="field w-24" type="number" min={0} max={k === "amount" ? 1440 : 1000} name={k} placeholder={label} aria-label={label} />)}
            <button className="btn soft">Add to routine</button>
          </form>
          <div className="flex flex-wrap gap-3">
            <button className="btn" disabled={!steps(r).length} onClick={async (e) => { const button = e.currentTarget; button.disabled = true; await apply(r); button.disabled = false; }}>Add to {longDate(date, { day: "numeric", month: "short" })}</button>
            <button className="label underline" onClick={() => { const title = prompt("Routine name", r.title)?.trim(); if (title) run(() => api(`/life/records/${r.id}`, "PATCH", { title })); }}>Rename</button>
            <button className="label underline" onClick={() => confirm(`Delete the routine ${r.title}?`) && run(() => api(`/life/records/${r.id}`, "DELETE"))}>Delete routine</button>
          </div>
        </details>
      ))}
      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input className="field flex-1" name="title" required maxLength={200} placeholder="Routine name" aria-label="New routine name" />
        <button className="btn">{dayExercises.length ? "Save this day as a routine" : "Create routine"}</button>
      </form>
    </Card>
  );
}
