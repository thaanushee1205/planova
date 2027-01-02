import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Prefs, type Project, type Task } from "./api";
import { dayKey } from "./format";
import { applyTheme } from "./theme";
import { useConfirm } from "./ui/Modal";
import TaskEditor from "./features/tasks/TaskEditor";

type Planner = {
  tasks: Task[]; archived: Task[]; projects: Project[]; prefs: Prefs; setPrefs: (p: Prefs) => void;
  today: string; loading: boolean;
  run: (work?: () => Promise<unknown>) => Promise<boolean>;
  save: (id: string, change: object) => Promise<boolean>;
  toggle: (t: Task) => void;
  remove: (tasks: Task[]) => Promise<void>;
  edit: (task: Partial<Task>) => void;
};
const Context = createContext<Planner>(null!);
export const usePlanner = () => useContext(Context);

export function PlannerProvider({ name, children }: { name: string; children: ReactNode }) {
  const confirm = useConfirm();
  const [prefs, setPrefs] = useState<Prefs>(() => ({
    name, theme: "system", weekStart: 0, clock: "12", dateFormat: "medium", reminders: true,
    ...JSON.parse(localStorage.getItem("prefs") ?? "{}"),
  }));
  const [all, setAll] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Partial<Task> | null>(null);
  const [today, setToday] = useState(dayKey(new Date()));
  useEffect(() => { const t = setInterval(() => setToday(dayKey(new Date())), 30_000); return () => clearInterval(t); }, []);
  useEffect(() => { applyTheme(prefs.theme); localStorage.setItem("prefs", JSON.stringify(prefs)); }, [prefs]);

  async function run(work?: () => Promise<unknown>) {
    try {
      setError("");
      await work?.();
      const [list, made]: [Task[], Project[]] = await Promise.all([api("/tasks"), api("/projects")]);
      setAll(list); setProjects(made);
      localStorage.setItem("tasks", JSON.stringify(list));
      return true;
    } catch (err) {
      if (err instanceof TypeError) {
        setAll((JSON.parse(localStorage.getItem("tasks") ?? "[]") as Task[]).filter((t) => t.subtasks));
        setError("You're offline. Showing your last saved tasks; changes can't be saved.");
      } else {
        setError((err as Error).message);
        api("/tasks").then(setAll).catch(() => {}); // part of a change may have saved
      }
      return false;
    } finally { setLoading(false); }
  }
  useEffect(() => {
    const load = () => { run(); api("/me").then(setPrefs).catch(() => {}); };
    load();
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, []);

  const save = (id: string, change: object) => run(() => api("/tasks/" + id, "PATCH", change));
  const value: Planner = {
    tasks: all.filter((t) => !t.archivedAt), archived: all.filter((t) => t.archivedAt), projects, prefs, setPrefs, today, loading, run, save,
    toggle: (t) => { save(t.id, { done: !t.done }); },
    remove: async (list) => {
      if (!(await confirm(list.length === 1 ? `Delete “${list[0].title}” for good?` : `Delete ${list.length} tasks for good?`))) return;
      await run(() => api("/tasks/bulk", "POST", { ids: list.map((t) => t.id), action: "delete" }));
    },
    edit: setEditing,
  };
  return (
    <Context.Provider value={value}>
      {children}
      {editing && <TaskEditor task={editing} onClose={() => setEditing(null)} />}
      {error && (
        <div role="alert" className="card fixed inset-x-3 bottom-24 z-50 flex items-center gap-3 sm:left-auto sm:w-96 lg:bottom-4">
          <p className="flex-1">{error}</p>
          <button className="btn soft" onClick={() => setError("")}>Dismiss</button>
        </div>
      )}
    </Context.Provider>
  );
}
