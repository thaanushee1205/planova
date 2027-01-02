import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { api } from "../../api";
import { addDays, clockTime, longDate, streak, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { useData } from "../../ui/data";
import { Bar, Card, Flower, Ring } from "../../ui/bits";
import Reminders from "../myday/Reminders";
import { TaskList } from "../tasks/TaskRow";
import YearProgress from "./YearProgress";
import WaterGlass from "./WaterGlass";
import Koi from "./Koi";
import Tree from "./Tree";

type Habit = { id: string; name: string; perWeek: number; logs: { date: string }[] };
const More = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="label underline">{children}</Link>;

function Sleep({ date }: { date: string }) {
  const path = "/life/days/" + date;
  const { data, run, status } = useData<{ sleep: number | null }>(path);
  const [goal, setGoal] = useState(() => Number(localStorage.getItem("sleepGoal")) || 8);
  const hours = data?.sleep ?? 0;
  const set = (n: number) => run(() => api(path, "PUT", { sleep: Math.min(24, Math.max(0, n)) }));
  return (
    <Card title="Sleep">
      {status}
      <div className="mx-auto grid size-32 place-items-center rounded-full" style={{ background: `conic-gradient(#C6A5FF ${Math.min(100, (hours / goal) * 100)}%, var(--line) 0)` }}>
        <div className="grid size-[6.5rem] place-items-center rounded-full bg-[#171329]"><b className="num text-3xl">{hours}h</b></div>
      </div>
      <p className="text-center text-sm">{hours >= goal ? "Goal reached" : `${goal - hours}h to your goal`}</p>
      <div className="flex justify-center gap-2">
        <button className="btn soft" disabled={!data || !hours} onClick={() => set(hours - 0.5)} aria-label="Half an hour less">−</button>
        <button className="btn" disabled={!data || hours >= 24} onClick={() => set(hours + 0.5)} aria-label="Half an hour more">+</button>
      </div>
      <label className="text-center text-sm">Goal <input className="field w-20" type="number" min={1} max={14} step={0.5} value={goal} onChange={(e) => { const n = Number(e.target.value) || 8; setGoal(n); localStorage.setItem("sleepGoal", String(n)); }} /></label>
    </Card>
  );
}

export default function Home() {
  const { tasks, archived, projects, prefs, today, edit } = usePlanner();
  const [picked, setPicked] = useState("");
  const [range, setRange] = useState(7);
  const date = picked || today;
  const habits = useData<Habit[]>("/life/habits");
  const goals = useData<{ id: string; title: string; progress: number }[]>("/life/goals");
  const events = useData<{ id: string; title: string; date: string; time: string | null }[]>("/life/events");
  const logs = useData<{ id: string; kind: string; amount: number | null }[]>("/life/logs/" + date);
  const chores = useData<{ id: string; date: string | null }[]>("/life/records/chore");
  const trips = useData<{ id: string; status: string }[]>("/life/records/trip");

  const list = habits.data ?? [];
  const done = (h: Habit) => h.logs.some((l) => l.date === date);
  const bloomed = list.filter(done).length;
  const percent = list.length ? Math.round((bloomed / list.length) * 100) : 0;
  const finishedTasks = [...tasks, ...archived].filter((t) => t.done);
  // same scoring as the progress page: 10 a task, 5 a habit check, 50 a finished goal
  const xp = finishedTasks.length * 10 + list.reduce((n, h) => n + h.logs.length, 0) * 5 + (goals.data ?? []).filter((g) => g.progress === 100).length * 50;
  const level = Math.floor(xp / 200) + 1;
  const mine = tasks.filter((t) => t.date === date);
  const rank = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];
  const top = mine.filter((t) => !t.done).sort((a, b) => rank.indexOf(a.priority) - rank.indexOf(b.priority)).slice(0, 3);
  const schedule = [...mine.filter((t) => t.time), ...(events.data ?? []).filter((e) => e.date === date)].sort((a, b) => a.time?.localeCompare(b.time ?? "") ?? -1);
  const upcoming = (events.data ?? []).filter((e) => e.date > date).slice(0, 4);
  const week = weekOf(date, prefs.weekStart);
  const days = Array.from({ length: range }, (_, i) => addDays(date, i - range + 1));
  const count = (d: string) => list.filter((h) => h.logs.some((l) => l.date === d)).length;
  const workout = (logs.data ?? []).filter((l) => l.kind === "workout").reduce((n, l) => n + (l.amount ?? 0), 0);
  const rooms = [
    ["Self care", "/life/health", `${(logs.data ?? []).filter((l) => l.kind === "selfcare").length} rituals`, "✿"],
    ["Body", "/life/health", `${workout} workout minutes`, "☾"],
    ["Home", "/life/home", `${(chores.data ?? []).filter((c) => c.date && c.date <= date).length} chores due`, "⌂"],
    ["Travel", "/life/social", `${(trips.data ?? []).filter((t) => t.status !== "Completed").length} trips planned`, "✈"],
  ];
  const hour = new Date().getHours();

  return (
    <div className="bloom grid gap-4">
      <Koi />
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto"><span className="muted block text-sm">My workspace</span><b>Overview</b></p>
        <button className="btn soft" onClick={() => setPicked("")}>Today</button>
        <input className="field" type="date" aria-label="Date shown" value={date} onChange={(e) => setPicked(e.target.value)} />
        <button className="btn" onClick={() => edit({ date })}><Plus size={18} />New task</button>
      </div>
      <header className="card moon">
        <p className="text-sm">{longDate(date, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="text-4xl">Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, {prefs.name}.</h1>
        <p>{list.length ? `${bloomed} of ${list.length} habits in bloom.` : "Add a habit to start your garden."}</p>
        <Bar value={bloomed} max={list.length} label="Habits done this day" />
        <p className="muted text-sm">Day progress {percent}% · Small wins: {mine.filter((t) => t.done).length + bloomed} · Level {level}, {xp} XP</p>
      </header>
      <Reminders tasks={tasks} clock={prefs.clock} enabled={prefs.reminders} />

      <div className="grid items-start gap-4 lg:grid-cols-4">
        <Card title="Habits" className="lg:col-span-2" action={<More to="/habits">Garden · add habit</More>}>
          {habits.status}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {list.map((h, i) => (
              <label key={h.id} className="habit" data-done={done(h)} style={{ borderColor: ["#C6A5FF", "#F4B9DA", "#A9D8F5", "#8DE2D0"][i % 4] }}>
                <input type="checkbox" checked={done(h)} disabled={date > today} onChange={() => habits.run(() => api(`/life/habits/${h.id}/${date}`, "PUT", { done: !done(h) }))} />
                <Flower total={h.perWeek} filled={week.filter((d) => h.logs.some((l) => l.date === d)).length} size={34} />
                <span className="text-sm break-words">{h.name}</span>
                <span className="muted text-xs">streak {streak(h.logs.map((l) => l.date), date)}</span>
              </label>
            ))}
          </div>
        </Card>
        <WaterGlass key={date} today={date} />
        <Sleep date={date} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card title="Your growth tree" action={<More to="/life">Progress</More>}>
          <Tree level={level} />
          <p className="text-sm">Level {level} · {200 - (xp % 200)} XP to the next</p>
          <Bar value={xp % 200} max={200} label="XP towards next level" />
        </Card>
        <Card title="Your rhythm" action={<button className="label underline" onClick={() => setRange(range === 7 ? 28 : 7)}>Show {range === 7 ? "month" : "week"}</button>}>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
            {days.map((d) => <div key={d} title={`${longDate(d)}: ${count(d)} habits`}><div className="h-9 rounded-lg" style={{ background: `rgb(198 165 255 / ${0.12 + (list.length ? count(d) / list.length : 0) * 0.85})` }} /><span className="muted">{longDate(d, { weekday: "narrow" })}</span></div>)}
          </div>
          <p className="muted text-sm">{days.filter(count).length} active days · {days.reduce((n, d) => n + count(d), 0)} habits · {days.filter((d) => list.length && count(d) === list.length).length} full bloom</p>
        </Card>
        <Card title="Little rooms of your life">
          <div className="grid grid-cols-2 gap-2">
            {rooms.map(([name, to, note, icon]) => <Link key={name} to={to} className="habit !items-start"><span className="text-2xl" aria-hidden="true">{icon}</span><b>{name}</b><span className="muted text-xs">{note}</span></Link>)}
          </div>
        </Card>
        <Card title="Top 3 today" action={<More to="/tasks">All tasks</More>}>
          {top.length ? <TaskList tasks={top} /> : <p className="muted">No open tasks for this day.</p>}
        </Card>
        <Card title="Schedule" action={<More to="/calendar">Calendar</More>}>
          {events.status}
          {schedule.map((s) => <p key={s.id} className="flex gap-3"><span className="muted w-20">{clockTime(s.time, prefs.clock) || "All day"}</span>{s.title}</p>)}
          {!schedule.length && <p className="muted">Nothing scheduled.</p>}
        </Card>
        <Card title="Upcoming events" action={<More to="/calendar">Add event</More>}>
          {upcoming.map((e) => <p key={e.id} className="flex gap-3"><span className="muted w-20">{longDate(e.date, { day: "numeric", month: "short" })}</span>{e.title}</p>)}
          {!upcoming.length && <p className="muted">No upcoming events.</p>}
        </Card>
        <Card title="This week">
          <div className="flex items-center gap-4"><Ring done={tasks.filter((t) => t.date && week.includes(t.date) && t.done).length} total={tasks.filter((t) => t.date && week.includes(t.date)).length} /><p>Tasks planned this week, completed</p></div>
        </Card>
        <Card title="Recent achievements">
          {[...finishedTasks].sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")).slice(0, 4).map((t) => <p key={t.id}>✓ {t.title}</p>)}
          {!finishedTasks.length && <p className="muted">Finish a task and it shows here.</p>}
        </Card>
        <Card title="Active projects" action={<More to="/projects">All projects</More>}>
          {projects.slice(0, 4).map((p) => { const own = tasks.filter((t) => t.projectId === p.id); return <Link key={p.id} to={`/tasks?project=${p.id}`} className="block">{p.name}<Bar value={own.filter((t) => t.done).length} max={own.length} label={p.name} /></Link>; })}
          {!projects.length && <p className="muted">No projects yet.</p>}
        </Card>
        <Card title="Goals" className="lg:col-span-3" action={<More to="/goals">All goals</More>}>
          {goals.data?.slice(0, 6).map((g) => <div key={g.id}>{g.title} · {g.progress}%<Bar value={g.progress} max={100} label={g.title} /></div>)}
          {goals.data?.length === 0 && <p className="muted">No goals yet.</p>}
        </Card>
      </div>
      <YearProgress today={today} />
    </div>
  );
}
