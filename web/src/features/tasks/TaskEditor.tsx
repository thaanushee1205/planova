import { useState, type FormEvent, type ReactNode } from "react";
import { api, type Task } from "../../api";
import { formatDate } from "../../format";
import { usePlanner } from "../../planner";
import { Modal } from "../../ui/Modal";
import Checklist from "../../ui/Checklist";
import { areas } from "../life/areas";

const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
  <label className={`flex min-w-0 flex-col gap-1 ${wide ? "col-span-2" : ""}`}><span className="label">{label}</span>{children}</label>
);

export default function TaskEditor({ task, onClose }: { task: Partial<Task>; onClose: () => void }) {
  const { projects, run, prefs, remove, tasks, archived } = usePlanner();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const live = [...tasks, ...archived].find((t) => t.id === task.id);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const { steps, ...rest } = f;
    if (f.startDate && f.date && f.startDate > f.date) return setProblem("The start date is after the due date.");
    if (f.repeat && !f.date) return setProblem("A repeating task needs a due date.");
    setProblem(""); setBusy(true);
    const body = {
      ...rest, date: f.date || null, startDate: f.startDate || null, time: f.time || null,
      projectId: f.projectId || null, reminder: f.reminder === "" ? null : Number(f.reminder),
    };
    let created: Task | undefined;
    const ok = await run(async () => {
      if (task.id) return api("/tasks/" + task.id, "PATCH", body);
      created = await api("/tasks", "POST", body);
      for (const title of (steps ?? "").split("\n").map((s) => s.trim()).filter(Boolean)) await api("/life/subtasks/" + created!.id, "POST", { title });
    });
    setBusy(false);
    if (ok || created) onClose(); else setProblem("That didn't save. Check the fields and try again.");
  }

  return (
    <Modal title={task.id ? "Edit task" : "New task"} onClose={onClose}>
      <form id="task-form" onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Title" wide><input className="field" name="title" defaultValue={task.title} required maxLength={200} autoFocus /></Field>
        <Field label="Description" wide><textarea className="field" name="description" defaultValue={task.description} maxLength={5000} rows={2} /></Field>
        <Field label="Due date"><input className="field" type="date" name="date" defaultValue={task.date ?? ""} /></Field>
        <Field label="Time"><input className="field" type="time" name="time" defaultValue={task.time ?? ""} /></Field>
        <Field label="Start date"><input className="field" type="date" name="startDate" defaultValue={task.startDate ?? ""} /></Field>
        <Field label="Priority">
          <select className="field" name="priority" defaultValue={task.priority ?? "MEDIUM"}>
            {["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"].map((p) => <option key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select className="field" name="status" defaultValue={task.status ?? "TODO"}><option value="TODO">To do</option><option value="IN_PROGRESS">In progress</option><option value="DONE">Completed</option></select>
        </Field>
        <Field label="Project">
          <select className="field" name="projectId" defaultValue={task.projectId ?? ""}><option value="">No project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="Life area">
          <select className="field" name="area" defaultValue={task.area ?? ""}><option value="">None</option>{areas.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}</select>
        </Field>
        <Field label="Tags (comma separated)"><input className="field" name="tags" defaultValue={task.tags} maxLength={300} /></Field>
        <Field label="Repeats">
          <select className="field" name="repeat" defaultValue={task.repeat ?? ""}><option value="">Never</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select>
        </Field>
        <Field label="Reminder">
          <select className="field" name="reminder" defaultValue={task.reminder ?? ""}>
            <option value="">At the due time</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option>
          </select>
        </Field>
        <Field label="Notes" wide><textarea className="field" name="notes" defaultValue={task.notes} maxLength={10000} rows={3} /></Field>
        {!task.id && <Field label="Subtasks (one per line)" wide><textarea className="field" name="steps" rows={2} /></Field>}
      </form>
      {task.id && <div><p className="label mb-1">Subtasks</p><Checklist kind="subtasks" parentId={task.id} onChange={() => run()} /></div>}
      {live && <p className="muted text-sm">Created {formatDate(live.createdAt.slice(0, 10), prefs.dateFormat)} · Last updated {formatDate(live.updatedAt.slice(0, 10), prefs.dateFormat)}</p>}
      {problem && <p role="alert" className="chip late self-start">{problem}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {live && <button type="button" className="btn soft mr-auto" onClick={async () => { onClose(); await remove([live]); }}>Delete</button>}
        <button type="button" className="btn soft" onClick={onClose}>Cancel</button>
        <button className="btn" form="task-form" disabled={busy}>{busy ? "Saving…" : task.id ? "Save changes" : "Add task"}</button>
      </div>
    </Modal>
  );
}
