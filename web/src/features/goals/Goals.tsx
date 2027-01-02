import { useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { api } from "../../api";
import { formatDate } from "../../format";
import { usePlanner } from "../../planner";
import { Delete, useData } from "../../ui/data";
import { Modal } from "../../ui/Modal";
import { Bar, Empty, Scene } from "../../ui/bits";
import Checklist from "../../ui/Checklist";

type Goal = { id: string; title: string; description: string; targetDate: string | null; progress: number };

export default function Goals() {
  const { prefs, today } = usePlanner();
  const { data, run, status } = useData<Goal[]>("/life/goals");
  const [editing, setEditing] = useState<Partial<Goal> | null>(null);
  const [filter, setFilter] = useState("active");
  const shown = data?.filter((g) => (filter === "done" ? g.progress === 100 : g.progress < 100)) ?? [];
  const patch = (id: string, body: object) => run(() => api("/life/goals/" + id, "PATCH", body));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = { title: f.title, description: f.description, targetDate: f.targetDate || null };
    if (await run(() => (editing!.id ? api("/life/goals/" + editing!.id, "PATCH", body) : api("/life/goals", "POST", body)))) setEditing(null);
  }
  return (
    <>
      <Scene image="dusk" title="Goals" position="center 45%"><p>Keep the summit in view, and enjoy the climb.</p></Scene>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" onClick={() => setEditing({})}><Plus size={18} />New goal</button>
        <div className="tabs ml-auto" role="group" aria-label="Show goals">
          <button aria-pressed={filter === "active"} onClick={() => setFilter("active")}>In progress</button>
          <button aria-pressed={filter === "done"} onClick={() => setFilter("done")}>Completed ({data?.filter((g) => g.progress === 100).length ?? 0})</button>
        </div>
      </div>
      {status}
      {data && !shown.length && <div className="card"><Empty>{filter === "done" ? "No completed goals yet." : "No goals in progress. Set one above."}</Empty></div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {shown.map((g) => (
          <section key={g.id} className="card accented tint-sage flex flex-col gap-3">
            <header className="flex items-start gap-1">
              <h2 className="flex-1 text-2xl break-words">{g.title}</h2>
              <button className="icon" aria-label={`Edit ${g.title}`} onClick={() => setEditing(g)}><Pencil size={16} /></button>
              <Delete what={`the goal “${g.title}”`} onYes={() => run(() => api("/life/goals/" + g.id, "DELETE"))} />
            </header>
            {g.description && <p className="muted whitespace-pre-wrap">{g.description}</p>}
            <p className="text-sm"><b>{g.progress}%</b>{g.targetDate && <> · <span className={g.targetDate < today && g.progress < 100 ? "chip late" : ""}>Target {formatDate(g.targetDate, prefs.dateFormat)}</span></>}</p>
            <Bar value={g.progress} max={100} label={`${g.title} progress`} />
            <input key={g.progress} type="range" step={5} defaultValue={g.progress} aria-label={`Set progress on ${g.title}`}
              onPointerUp={(e) => patch(g.id, { progress: Number(e.currentTarget.value) })} onKeyUp={(e) => { const v = Number(e.currentTarget.value); if (v !== g.progress) patch(g.id, { progress: v }); }} />
            <p className="label">Milestones</p>
            <Checklist kind="milestones" parentId={g.id} />
            <button className="btn soft self-start" onClick={() => patch(g.id, { progress: g.progress === 100 ? 0 : 100 })}>{g.progress === 100 ? "Reopen goal" : "Mark complete"}</button>
          </section>
        ))}
      </div>
      {editing && (
        <Modal title={editing.id ? "Edit goal" : "New goal"} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1"><span className="label">Goal</span><input className="field" name="title" defaultValue={editing.title} required maxLength={200} autoFocus /></label>
            <label className="flex flex-col gap-1"><span className="label">Description</span><textarea className="field" name="description" defaultValue={editing.description} maxLength={5000} rows={3} /></label>
            <label className="flex flex-col gap-1"><span className="label">Target date</span><input className="field" type="date" name="targetDate" defaultValue={editing.targetDate ?? ""} /></label>
            <button className="btn self-end">Save goal</button>
          </form>
        </Modal>
      )}
    </>
  );
}
