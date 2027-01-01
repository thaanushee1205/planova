import { useState, type FormEvent, type ReactNode } from "react";
import { api, type Project, type Task } from "./api";

type Props = { projects: Project[]; tasks: Task[]; run: (work: () => Promise<unknown>) => Promise<boolean>; list: (id: string) => ReactNode };

export default function Projects({ projects, tasks, run, list }: Props) {
  const [open, setOpen] = useState("");
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = new FormData(form).get("name");
    if (await run(() => api("/projects", "POST", { name }))) form.reset();
  }
  return (
    <>
      <form onSubmit={add} className="flex gap-2">
        <input className="field flex-1" name="name" placeholder="New project name" required maxLength={80} />
        <button className="btn">Create project</button>
      </form>
      {!projects.length && <p className="opacity-70">No projects yet. Name one above.</p>}
      {projects.map((p) => {
        const mine = tasks.filter((t) => t.projectId === p.id);
        const done = mine.filter((t) => t.done).length;
        return (
          <section key={p.id} className="card flex flex-col gap-2">
            <button className="text-left" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? "" : p.id)}>
              <h2 className="text-xl">{p.name}</h2>
              <span className="text-sm opacity-70">{done} of {mine.length} done</span>
            </button>
            <progress className="h-2 w-full accent-[var(--sage)]" value={done} max={mine.length || 1} />
            {open === p.id && (
              <>
                {list(p.id)}
                <button className="self-start text-sm underline" onClick={() => window.confirm("Delete this project? Its tasks are kept.") && run(() => api("/projects/" + p.id, "DELETE"))}>Delete project</button>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
