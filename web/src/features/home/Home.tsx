import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { clockTime, formatDate, longDate, streak, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { useData } from "../../ui/data";
import { Bar, Card, Empty, Flower, Ring } from "../../ui/bits";
import Reminders from "../myday/Reminders";
import { TaskList } from "../tasks/TaskRow";
import YearProgress from "./YearProgress";
import WaterGlass from "./WaterGlass";
import GrowthTree from "./GrowthTree";
import TodaySummary from "./TodaySummary";

const thoughts = [
  "Small steps, taken often, grow into gardens.", "Water what matters today.", "You don't have to bloom all at once.",
  "One clear task is a good beginning.", "Rest is part of growing.", "Steady roots make room for tall dreams.", "Begin gently, and keep going.",
];
const More = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="label underline">{children}</Link>;

export default function Home() {
  const { tasks, projects, prefs, today, edit } = usePlanner();
  const habits = useData<{ id: string; name: string; perWeek: number; logs: { date: string }[] }[]>("/life/habits");
  const goals = useData<{ id: string; title: string; progress: number }[]>("/life/goals");
  const mine = tasks.filter((t) => t.date === today);
  const done = mine.filter((t) => t.done).length;
  const overdue = tasks.filter((t) => !t.done && t.date && t.date < today).length;
  const priority = tasks.filter((t) => !t.done && (t.priority === "URGENT" || t.priority === "HIGH")).slice(0, 5);
  const upcoming = tasks.filter((t) => !t.done && t.date && t.date > today).slice(0, 5);
  const week = weekOf(today, prefs.weekStart);
  const finished = week.map((d) => tasks.filter((t) => t.completedAt && new Date(t.completedAt).toLocaleDateString("en-CA") === d).length);
  const max = Math.max(1, ...finished);
  // projects with open work, or newly made ones with no tasks yet
  const active = projects.filter((p) => { const own = tasks.filter((t) => t.projectId === p.id); return !own.length || own.some((t) => !t.done); }).slice(0, 4);
  const hour = new Date().getHours();
  const dayNumber = Math.floor(Date.parse(today) / 864e5);
  return (
    <>
      <header className="card">
        <h1 className="text-4xl">2027 Planner</h1>
        <p className="muted">Make space for the life you’re creating.</p>
        <p className="mt-3 text-xl">Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, {prefs.name}</p>
        <p className="mt-1 font-semibold">{longDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        <p className="mt-1 italic">{thoughts[dayNumber % thoughts.length]}</p>
        <button className="btn mt-3 " onClick={() => edit({ date: today })}><Plus size={18} />Quick add task</button>
      </header>
      <GrowthTree tasks={tasks} habits={habits.data} goals={goals.data} />
      <TodaySummary today={today} weekStart={prefs.weekStart} />
      <YearProgress today={today} />
      <WaterGlass today={today} />
      <Reminders tasks={tasks} clock={prefs.clock} enabled={prefs.reminders} />
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Card title="Today" className="lg:col-span-2" action={<More to="/my-day">Open My Day</More>}>
          <div className="flex items-center gap-4">
            <Ring done={done} total={mine.length} />
            <p><b className="text-2xl">{done}</b> of {mine.length} tasks done<br /><span className="muted">{overdue ? <Link className="underline" to="/tasks?due=overdue">{overdue} overdue</Link> : "Nothing overdue"}</span></p>
          </div>
          {mine.length ? <TaskList tasks={mine.filter((t) => !t.done).slice(0, 5)} /> : <Empty>Your day is open.</Empty>}
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="Priority" action={<More to="/tasks?sort=priority">All tasks</More>}>
            {priority.length ? <TaskList tasks={priority} /> : <p className="muted">No urgent or high priority tasks.</p>}
          </Card>
          <Card title="This week">
            <p className="muted text-sm">{finished.reduce((a, b) => a + b, 0)} tasks completed</p>
            <div className="flex h-28 items-end gap-1.5">
              {week.map((d, i) => (
                <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs" title={`${longDate(d)}: ${finished[i]} completed`}>
                  <span>{finished[i] || ""}</span>
                  <div className="w-full rounded-t-lg bg-[var(--sage)]" style={{ height: `${Math.max(3, (finished[i] / max) * 65)}%` }} />
                  <span className={d === today ? "font-bold" : "muted"}>{longDate(d, { weekday: "narrow" })}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <Card title="Upcoming deadlines" action={<More to="/calendar">Calendar</More>}>
          {upcoming.length ? (
            <ul>{upcoming.map((t) => <li key={t.id} className="task !py-2"><button className="min-w-0 flex-1 truncate text-left" onClick={() => edit(t)}>{t.title}</button><span className="muted text-sm">{formatDate(t.date, prefs.dateFormat)} {clockTime(t.time, prefs.clock)}</span></li>)}</ul>
          ) : <p className="muted">Nothing scheduled ahead.</p>}
        </Card>
        <Card title="Active projects" action={<More to="/projects">All projects</More>}>
          {active.map((p) => {
            const own = tasks.filter((t) => t.projectId === p.id);
            const n = own.filter((t) => t.done).length;
            return <Link key={p.id} to={`/tasks?project=${p.id}`} className="block"><span className="flex justify-between"><b>{p.name}</b><span className="muted text-sm">{n}/{own.length}</span></span><Bar value={n} max={own.length} label={p.name} /></Link>;
          })}
          {!active.length && <p className="muted">No active projects.</p>}
        </Card>
        <Card title="Habits" action={<More to="/habits">Tend habits</More>}>
          {habits.status}
          {habits.data?.slice(0, 4).map((h) => {
            const dates = h.logs.map((l) => l.date);
            const n = week.filter((d) => dates.includes(d)).length;
            return <div key={h.id} className="flex items-center gap-3"><Flower total={h.perWeek} filled={n} size={40} /><span className="flex-1">{h.name}</span><span className="muted text-sm">{n}/{h.perWeek} · streak {streak(dates, today)}</span></div>;
          })}
          {habits.data?.length === 0 && <p className="muted">No habits yet.</p>}
        </Card>
        <Card title="Goals" className="lg:col-span-3" action={<More to="/goals">All goals</More>}>
          {goals.status}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.data?.slice(0, 6).map((g) => <div key={g.id}><span className="flex justify-between gap-2"><b>{g.title}</b><span className="muted text-sm">{g.progress}%</span></span><Bar value={g.progress} max={100} label={g.title} /></div>)}
          </div>
          {goals.data?.length === 0 && <p className="muted">No goals yet.</p>}
        </Card>
      </div>
    </>
  );
}
