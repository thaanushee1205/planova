import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { api, type Color, type Project } from "../../api";
import { formatDate } from "../../format";
import { usePlanner } from "../../planner";
import { Delete } from "../../ui/data";
import { Modal } from "../../ui/Modal";
import { Bar, Empty, Scene } from "../../ui/bits";
import { TaskList } from "../tasks/TaskRow";

const colors: Color[] = ["sage", "lavender", "blush", "mist", "forest"];

function Editor({ project, onClose }: { project: Partial<Project>; onClose: () => void }) {
  const { run } = usePlanner();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = { ...f, deadline: f.deadline || null };
    if (await run(() => (project.id ? api("/projects/" + project.id, "PATCH", body) : api("/projects", "POST", body)))) onClose();
  }
  return (
    <Modal title={project.id ? "Edit project" : "New project"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1"><span className="label">Name</span><input className="field" name="name" defaultValue={project.name} required maxLength={80} autoFocus /></label>
        <label className="flex flex-col gap-1"><span className="label">Description</span><textarea className="field" name="description" defaultValue={project.description} maxLength={2000} rows={3} /></label>
        <label className="flex flex-col gap-1"><span className="label">Deadline</span><input className="field" type="date" name="deadline" defaultValue={project.deadline ?? ""} /></label>
        <fieldset className="flex flex-wrap gap-3">
          <legend className="label mb-1">Colour</legend>
          {colors.map((c) => <label key={c} className={`tint-${c} flex items-center gap-1.5`}><input type="radio" name="color" value={c} defaultChecked={c === (project.color ?? "sage")} /><span className="size-5 rounded-full border border-[var(--line)] bg-[var(--tint)]" />{c[0].toUpperCase() + c.slice(1)}</label>)}
        </fieldset>
        <button className="btn self-end">Save project</button>
      </form>
    </Modal>
  );
}

export default function Projects() {
  const { projects, tasks, prefs, today, run, edit } = usePlanner();
  const [editing, setEditing] = useState<Partial<Project> | null>(null);
  const [open, setOpen] = useState("");
  return (
    <>
      <Scene image="valley" title="Projects" position="center 70%"><p>Bigger things, grown one task at a time.</p></Scene>
      <button className="btn self-start" onClick={() => setEditing({})}><Plus size={18} />New project</button>
      {!projects.length && <div className="card"><Empty>No projects yet. Create one to group related tasks.</Empty></div>}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {projects.map((p) => {
          const mine = tasks.filter((t) => t.projectId === p.id);
          const done = mine.filter((t) => t.done).length;
          const next = mine.filter((t) => !t.done && t.date).sort((a, b) => a.date!.localeCompare(b.date!))[0];
          return (
            <section key={p.id} className={`card accented tint-${p.color} flex flex-col gap-2 ${open === p.id ? "md:col-span-2" : "lift"}`}>
              <header className="flex items-start gap-1">
                <h2 className="flex-1 text-2xl break-words">{p.name}</h2>
                <button className="icon" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><Pencil size={16} /></button>
                <Delete what={`the project “${p.name}” (its tasks are kept)`} onYes={() => run(() => api("/projects/" + p.id, "DELETE"))} />
              </header>
              {p.description && <p className="muted">{p.description}</p>}
              <p className="text-sm">{done} of {mine.length} done{p.deadline && <> · <span className={p.deadline < today && done < mine.length ? "chip late" : ""}>Deadline {formatDate(p.deadline, prefs.dateFormat)}</span></>}{next && ` · Next due ${formatDate(next.date, prefs.dateFormat)}`}</p>
              <Bar value={done} max={mine.length} label={`${p.name} completion`} />
              <div className="flex flex-wrap gap-2">
                <button className="btn soft" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? "" : p.id)}>{open === p.id ? "Hide tasks" : "Show tasks"}</button>
                <button className="btn soft" onClick={() => edit({ projectId: p.id })}><Plus size={16} />Add task</button>
                <Link className="btn soft" to={`/tasks?project=${p.id}`}>Filter in Tasks</Link>
              </div>
              {open === p.id && (mine.length ? <TaskList tasks={mine} /> : <p className="muted">No tasks yet.</p>)}
            </section>
          );
        })}
      </div>
      {editing && <Editor project={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
