import { useEffect, useState, type FormEvent } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { BookOpen, Briefcase, Building2, FileText, Plane, Sparkles, Wallet, Bot, Clapperboard, CalendarDays, Heart, NotebookPen, Repeat, Target, Folder, Inbox, Sun, Home, ListChecks, LogOut, Settings as Gear, Trash2, Trophy } from "lucide-react";
import { clockTime, weekDays, offsetFor } from "./format";
import { Events, Focus, Notes, type Event } from "./Day";
import { useData, Checklist, Books, Goals, Habits, Journal, Wellness } from "./Life";
import { Documents, Money, Records } from "./Manage";
import Reminders from "./Reminders";
import Progress from "./Progress";
import Studio, { Scheduled } from "./Studio";
import Assistant from "./Assistant";
import MyDay from "./MyDay";
import Projects from "./Projects";
import Settings, { applyTheme, type Prefs } from "./Settings";
import { api, auth, logout, refresh, type Project, type Task } from "./api";

const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const forget = () => { localStorage.removeItem("prefs"); localStorage.removeItem("tasks"); localStorage.removeItem("reminded"); localStorage.removeItem("focusEnd"); applyTheme("system"); };

function SignIn({ onDone }: { onDone: (name: string) => void }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try { onDone(await auth(isNew ? "register" : "login", body)); } catch (err) { setError((err as Error).message); }
  }
  return (
    <form onSubmit={submit} className="card tape mx-auto mt-24 flex max-w-sm flex-col gap-3">
      <h1 className="text-3xl">Planova</h1>
      {isNew && <input className="field" name="name" placeholder="Your name" required />}
      <input className="field" name="email" type="email" placeholder="Email" required />
      <input className="field" name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
      {error && <p role="alert">{error}</p>}
      <button className="btn">{isNew ? "Create account" : "Sign in"}</button>
      <button type="button" className="underline" onClick={() => setNew(!isNew)}>{isNew ? "I have an account" : "Create an account"}</button>
    </form>
  );
}

type Actions = { projects: Project[]; clock: Prefs["clock"]; save: (id: string, change: Partial<Task>) => void; remove: (id: string) => void };

function List({ tasks, save, remove, clock, projects, empty }: Actions & { tasks: Task[]; empty: string }) {
  const [planning, setPlanning] = useState("");
  if (!tasks.length) return <p className="opacity-70">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--sage)]" checked={t.done} onChange={() => save(t.id, { done: !t.done })} aria-label={`Complete ${t.title}`} />
          <input className={`min-w-0 flex-1 bg-transparent ${t.done ? "line-through opacity-50" : ""}`} defaultValue={t.title} aria-label="Task title"
            onBlur={(e) => { const title = e.target.value.trim(); if (title && title !== t.title) save(t.id, { title }); }} />
          <span className="text-sm opacity-60">{t.date} {clockTime(t.time, clock)}</span>
          {t.priority === "HIGH" && <span className="text-sm">High</span>}
          <button onClick={() => remove(t.id)} aria-label={`Delete ${t.title}`}><Trash2 size={16} /></button>
          <details className="open:basis-full" onToggle={(e) => setPlanning(e.currentTarget.open ? t.id : "")}>
            <summary className="cursor-pointer text-sm underline">Plan</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              <input type="date" className="field" aria-label="Date" key={"date" + t.date} defaultValue={t.date ?? ""} onBlur={(e) => { const v = e.target.value || null; if (v !== t.date) save(t.id, { date: v }); }} />
              <input type="time" className="field" aria-label="Time" key={"time" + t.time} defaultValue={t.time ?? ""} onBlur={(e) => { const v = e.target.value || null; if (v !== t.time) save(t.id, { time: v }); }} />
              {planning === t.id && <Checklist kind="subtasks" parentId={t.id} />}
              <select className="field" aria-label="Project" value={t.projectId ?? ""} onChange={(e) => save(t.id, { projectId: e.target.value || null })}>
                <option value="">No project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

function Calendar({ tasks, weekStart, ...actions }: Actions & { tasks: Task[]; weekStart: number }) {
  const [picked, setPicked] = useState(day());
  const [y, m] = picked.split("-").map(Number);
  const offset = offsetFor(new Date(y, m - 1, 1).getDay(), weekStart);
  const count = new Date(y, m, 0).getDate();
  const ev = useData<Event[]>("/life/events");
  return (
    <section className="card flex flex-col gap-4">
      <input type="date" className="field self-start" value={picked} onChange={(e) => e.target.value && setPicked(e.target.value)} aria-label="Pick a date" />
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekDays(weekStart).map((d) => <b key={d} className="text-sm">{d}</b>)}
        {Array.from({ length: offset }, (_, i) => <span key={"x" + i} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = day(new Date(y, m - 1, i + 1));
          return (
            <button key={d} onClick={() => setPicked(d)} className={`min-h-12 rounded-lg ${d === picked ? "bg-[var(--lavender)] text-black" : ""}`}>
              {i + 1}{(tasks.some((t) => t.date === d) || ev.data?.some((e) => e.date === d)) && <span className="mx-auto block size-1.5 rounded-full bg-[var(--pink)]" />}
            </button>
          );
        })}
      </div>
      <List tasks={tasks.filter((t) => t.date === picked)} empty="No tasks for this day." {...actions} />
      <Events date={picked} clock={actions.clock} ev={ev} />
      <Scheduled date={picked} />
    </section>
  );
}

function TodayEvents({ clock }: { clock: Prefs["clock"] }) {
  return <Events date={day()} clock={clock} ev={useData<Event[]>("/life/events")} />;
}

function Planner({ name: signedInAs, onOut }: { name: string; onOut: () => void }) {
  const [prefs, setPrefs] = useState<Prefs>(() => JSON.parse(localStorage.getItem("prefs") ?? "null") ?? { name: signedInAs, theme: "system", weekStart: 0, clock: "12" });
  const name = prefs.name;
  useEffect(() => { applyTheme(prefs.theme); localStorage.setItem("prefs", JSON.stringify(prefs)); }, [prefs]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const { pathname } = useLocation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function run(work?: () => Promise<unknown>) {
    try {
      setError(""); await work?.();
      const list: Task[] = await api("/tasks");
      setProjects(await api("/projects"));
      setTasks(list); localStorage.setItem("tasks", JSON.stringify(list)); return true;
    }
    catch (err) {
      if (err instanceof TypeError) { setTasks(JSON.parse(localStorage.getItem("tasks") ?? "[]")); setError("You're offline. Showing your last saved tasks; changes can't be saved."); }
      else setError((err as Error).message);
      return false;
    }
    finally { setLoading(false); }
  }
  useEffect(() => {
    const load = () => { run(); api("/me").then(setPrefs).catch(() => {}); };
    load();
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, []);
  const actions: Actions = {
    clock: prefs.clock,
    projects,
    save: (id, change) => run(() => api("/tasks/" + id, "PATCH", change)),
    remove: (id) => { if (window.confirm("Delete this task?")) run(() => api("/tasks/" + id, "DELETE")); },
  };
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (await run(() => api("/tasks", "POST", { title: f.title, date: f.date || null, time: f.time || null, priority: f.priority }))) form.reset();
  }
  const today = tasks.filter((t) => t.date === day());
  const done = today.filter((t) => t.done).length;
  const upcoming = tasks.filter((t) => !t.done && t.date && t.date > day()).slice(0, 5);
  const overdue = tasks.filter((t) => !t.done && t.date && t.date < day());
  const hour = new Date().getHours();
  const link = ({ isActive }: { isActive: boolean }) => `flex items-center gap-2 rounded-lg px-3 py-2 ${isActive ? "bg-[var(--lavender)] text-black" : ""}`;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 pb-24 md:flex-row md:p-8">
      <nav className="fixed inset-x-0 bottom-0 z-10 flex gap-1 overflow-x-auto whitespace-nowrap bg-[var(--card)] p-2 md:static md:w-44 md:flex-col md:justify-start md:self-start md:bg-transparent">
        <strong className="hidden px-3 pb-4 text-xl md:block">Planova</strong>
        <NavLink to="/" end className={link}><Home size={18} />Home</NavLink>
        <NavLink to="/my-day" className={link}><Sun size={18} />My Day</NavLink>
        <NavLink to="/inbox" className={link}><Inbox size={18} />Inbox</NavLink>
        <NavLink to="/projects" className={link}><Folder size={18} />Projects</NavLink>
        <NavLink to="/tasks" className={link}><ListChecks size={18} />Tasks</NavLink>
        <NavLink to="/calendar" className={link}><CalendarDays size={18} />Calendar</NavLink>
        <NavLink to="/goals" className={link}><Target size={18} />Goals</NavLink>
        <NavLink to="/habits" className={link}><Repeat size={18} />Habits</NavLink>
        <NavLink to="/wellness" className={link}><Heart size={18} />Wellness</NavLink>
        <NavLink to="/journal" className={link}><NotebookPen size={18} />Journal</NavLink>
        <NavLink to="/reading" className={link}><BookOpen size={18} />Reading</NavLink>
        <NavLink to="/money" className={link}><Wallet size={18} />Money</NavLink>
        <NavLink to="/work" className={link}><Briefcase size={18} />Work</NavLink>
        <NavLink to="/business" className={link}><Building2 size={18} />Business</NavLink>
        <NavLink to="/home-care" className={link}><Sparkles size={18} />Chores</NavLink>
        <NavLink to="/travel" className={link}><Plane size={18} />Travel</NavLink>
        <NavLink to="/documents" className={link}><FileText size={18} />Documents</NavLink>
        <NavLink to="/studio" className={link}><Clapperboard size={18} />Studio</NavLink>
        <NavLink to="/progress" className={link}><Trophy size={18} />Progress</NavLink>
        <NavLink to="/assistant" className={link}><Bot size={18} />Assistant</NavLink>
        <NavLink to="/settings" className={link}><Gear size={18} />Settings</NavLink>
        <button onClick={onOut} className="flex items-center gap-2 px-3 py-2"><LogOut size={18} />Sign out</button>
      </nav>
      <main className="flex min-w-0 flex-1 flex-col gap-5">
        <header>
          <h1 className="text-3xl">Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, {name}</h1>
          <p className="opacity-70">{new Date().toLocaleDateString(undefined, { dateStyle: "full" })}</p>
        </header>
        {["/", "/my-day", "/inbox", "/tasks", "/calendar"].includes(pathname) && <form onSubmit={add} className="flex flex-wrap gap-2">
          <input className="field flex-1 basis-48" name="title" placeholder="What do you need to do?" required maxLength={200} />
          <input key={pathname} className="field" name="date" type="date" defaultValue={pathname === "/inbox" ? "" : day()} aria-label="Date" />
          <input className="field" name="time" type="time" aria-label="Time" />
          <select className="field" name="priority" defaultValue="MEDIUM" aria-label="Priority"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select>
          <button className="btn">Add task</button>
        </form>}
        {error && <p role="alert">{error}</p>}
        {!loading && <Reminders tasks={tasks} clock={prefs.clock} />}
        {loading ? <p>Loading your plans…</p> : (
          <Routes>
            <Route path="/my-day" element={<><Focus /><TodayEvents clock={prefs.clock} /><MyDay tasks={tasks} today={day()} clock={prefs.clock} save={actions.save} /><Notes key={day()} date={day()} /></>} />
            <Route path="/inbox" element={<section className="card"><h2 className="mb-3 text-xl">Inbox</h2><List tasks={tasks.filter((t) => !t.date && !t.projectId)} empty="Inbox is clear. Add a task without a date to capture it here." {...actions} /></section>} />
            <Route path="/projects" element={<Projects projects={projects} tasks={tasks} run={run} list={(id) => <List tasks={tasks.filter((t) => t.projectId === id)} empty="No tasks yet. Use Plan on any task to add it here." {...actions} />} />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/habits" element={<Habits today={day()} />} />
            <Route path="/wellness" element={<Wellness key={day()} today={day()} />} />
            <Route path="/journal" element={<Journal today={day()} />} />
            <Route path="/reading" element={<Books />} />
            <Route path="/studio" element={<Studio today={day()} />} />
            <Route path="/assistant" element={<Assistant tasks={tasks} today={day()} run={run} />} />
            <Route path="/money" element={<Money today={day()} />} />
            {(["work", "business", "home-care", "travel"] as const).map((p) => <Route key={p} path={"/" + p} element={<Records key={p} page={p} today={day()} />} />)}
            <Route path="/progress" element={<Progress tasks={tasks} today={day()} />} />
            <Route path="/documents" element={<Documents today={day()} />} />
            <Route path="/tasks" element={<section className="card"><List tasks={tasks} empty="No tasks yet. Add one above." {...actions} /></section>} />
            <Route path="/calendar" element={<Calendar tasks={tasks} weekStart={prefs.weekStart} {...actions} />} />
            <Route path="/settings" element={<Settings prefs={prefs} onSaved={setPrefs} />} />
            <Route path="*" element={<>
              <section className="card tape">
                <h2 className="text-xl">Today</h2>
                <p className="mb-2 text-sm opacity-70">{done} of {today.length} done</p>
                <progress className="mb-3 h-2 w-full accent-[var(--sage)]" value={done} max={today.length || 1} />
                <List tasks={today} empty="Your day is open. Add your first task above." {...actions} />
              </section>
              {overdue.length > 0 && <section className="card"><h2 className="mb-3 text-xl">Overdue</h2><List tasks={overdue} empty="" {...actions} /></section>}
              <section className="card"><h2 className="mb-3 text-xl">Coming up</h2><List tasks={upcoming} empty="Nothing scheduled ahead." {...actions} /></section>
            </>} />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default function App() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  // offline: open the last signed-in planner from this device
  useEffect(() => {
    refresh().then((n) => { if (!n) forget(); setName(n); })
      .catch(() => setName(JSON.parse(localStorage.getItem("prefs") ?? "null")?.name ?? null));
  }, []);
  if (name === undefined) return null;
  return name ? <Planner name={name} onOut={() => logout().then(() => { forget(); setName(null); }).catch(() => alert("Reconnect to sign out."))} /> : <SignIn onDone={setName} />;
}
