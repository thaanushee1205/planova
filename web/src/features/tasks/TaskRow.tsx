import type { ReactNode } from "react";
import { Bell, Repeat } from "lucide-react";
import { api, type Task } from "../../api";
import { clockTime, formatDate } from "../../format";
import { usePlanner } from "../../planner";

export function TaskMeta({ t }: { t: Task }) {
  const { prefs, today, projects } = usePlanner();
  const late = !t.done && t.date && t.date < today;
  const project = projects.find((p) => p.id === t.projectId);
  const steps = t.subtasks.length;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5">
      {late && <span className="chip late">Overdue</span>}
      {t.priority !== "NONE" && <span className={`chip ${t.priority}`}>{t.priority[0] + t.priority.slice(1).toLowerCase()}</span>}
      {(t.date || t.time) && <span className="muted text-sm">{t.date === today ? "Today" : formatDate(t.date, prefs.dateFormat)} {clockTime(t.time, prefs.clock)}</span>}
      {t.status === "IN_PROGRESS" && <span className="chip">In progress</span>}
      {project && <span className="chip">{project.name}</span>}
      {steps > 0 && <span className="muted text-sm">{t.subtasks.filter((s) => s.done).length}/{steps} subtasks</span>}
      {t.tags.split(",").map((x) => x.trim()).filter(Boolean).map((x) => <span key={x} className="muted text-sm">#{x}</span>)}
      {t.repeat && <Repeat size={14} className="muted" aria-label={`Repeats ${t.repeat}`} />}
      {t.reminder !== null && <Bell size={14} className="muted" aria-label="Has a reminder" />}
    </span>
  );
}

export default function TaskRow({ t, actions, lead, ...rest }: { t: Task; actions?: ReactNode; lead?: ReactNode } & React.LiHTMLAttributes<HTMLLIElement>) {
  const { toggle, edit } = usePlanner();
  return (
    <li className="task" {...rest}>
      {lead}
      <input type="checkbox" className="check" checked={t.done} onChange={() => toggle(t)} aria-label={`${t.done ? "Reopen" : "Complete"} ${t.title}`} />
      <div className="min-w-0 flex-1">
        <button className="block max-w-full text-left break-words" onClick={() => edit(t)}>
          <span className={t.done ? "muted line-through" : "font-semibold"}>{t.title}</span>
        </button>
        {t.description && <p className="muted truncate text-sm">{t.description}</p>}
        <TaskMeta t={t} />
      </div>
      {actions}
    </li>
  );
}

export const TaskList = ({ tasks }: { tasks: Task[] }) => <ul>{tasks.map((t) => <TaskRow key={t.id} t={t} />)}</ul>;

// add a task by title; everything else can be filled in afterwards
export function QuickAdd({ defaults, placeholder = "Add a task and press Enter" }: { defaults: Partial<Task>; placeholder?: string }) {
  const { run, edit } = usePlanner();
  return (
    <form className="flex flex-wrap justify-end gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const title = String(new FormData(form).get("title")).trim();
      if (!title) return;
      if (await run(() => api("/tasks", "POST", { ...defaults, title }))) form.reset();
    }}>
      <input className="field basis-full sm:flex-1 sm:basis-0" name="title" placeholder={placeholder} aria-label="New task title" maxLength={200} required />
      <button className="btn">Add</button>
      <button type="button" className="btn soft" onClick={(e) => edit({ ...defaults, title: (e.currentTarget.form!.elements.namedItem("title") as HTMLInputElement).value })}>Details</button>
    </form>
  );
}
