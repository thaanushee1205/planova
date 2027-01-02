import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Task } from "../../api";
import { addDays, addMonths, clockTime, longDate, weekDays, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { useData } from "../../ui/data";
import { Card, Empty, Scene } from "../../ui/bits";
import { Events, type Event } from "../myday/Day";
import { Scheduled } from "../life/Studio";
import { TaskList } from "../tasks/TaskRow";

type View = "month" | "week" | "day";

export function CalendarView({ tasks }: { tasks: Task[] }) {
  const { prefs, today, save, edit } = usePlanner();
  const [view, setView] = useState<View>("month");
  const [picked, setPicked] = useState(today);
  const events = useData<Event[]>("/life/events");
  const week = weekOf(picked, prefs.weekStart);
  let days = week;
  if (view === "month") {
    const first = picked.slice(0, 8) + "01";
    const start = weekOf(first, prefs.weekStart)[0];
    const end = weekOf(addDays(addMonths(first, 1), -1), prefs.weekStart)[6];
    days = Array.from({ length: (Date.parse(end) - Date.parse(start)) / 864e5 + 1 }, (_, i) => addDays(start, i));
  }
  const step = (n: number) => setPicked(view === "month" ? addMonths(picked, n) : addDays(picked, n * (view === "week" ? 7 : 1)));
  const heading = view === "month" ? longDate(picked, { month: "long", year: "numeric" })
    : view === "week" ? `${longDate(week[0], { day: "numeric", month: "short" })} – ${longDate(week[6], { day: "numeric", month: "short", year: "numeric" })}`
    : longDate(picked, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const on = (d: string) => tasks.filter((t) => t.date === d).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const drop = (date: string) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (tasks.some((t) => t.id === id && t.date !== date)) save(id, { date }); },
  });
  const chip = (t: Task) => (
    <button key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} onClick={() => edit(t)} title={t.title}
      className={`chip ${t.priority} block w-full truncate !rounded-md text-left ${t.done ? "line-through opacity-60" : ""}`}>
      {t.time && <b className="mr-1">{clockTime(t.time, prefs.clock)}</b>}{t.title}
    </button>
  );
  const number = (d: string) => (
    <button onClick={() => setPicked(d)} aria-label={longDate(d)} aria-pressed={d === picked} aria-current={d === today ? "date" : undefined}
      className={`grid size-8 place-items-center rounded-full text-sm font-bold ${d === today ? "bg-[var(--accent)] text-[var(--on-accent)]" : d === picked ? "bg-[var(--lavender)] text-[#2f2746]" : ""}`}>{Number(d.slice(8))}</button>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button className="icon" aria-label={`Previous ${view}`} onClick={() => step(-1)}><ChevronLeft /></button>
        <button className="icon" aria-label={`Next ${view}`} onClick={() => step(1)}><ChevronRight /></button>
        <h2 className="flex-1 text-xl sm:text-2xl" aria-live="polite">{heading}</h2>
        <button className="btn soft" onClick={() => setPicked(today)}>Today</button>
        <div className="tabs" role="group" aria-label="Calendar view">
          {(["month", "week", "day"] as View[]).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
        </div>
      </div>
      {view === "month" && (
        <div key={heading} className="card page !p-2">
          <div className="grid grid-cols-7 text-center">{weekDays(prefs.weekStart).map((d) => <b key={d} className="label py-1">{d}</b>)}</div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const list = on(d);
              return (
                <div key={d} {...drop(d)} onClick={(e) => { if (e.target === e.currentTarget) setPicked(d); }}
                  className={`flex min-h-14 min-w-0 flex-col items-center gap-0.5 border-t border-[var(--line)] p-1 sm:min-h-28 sm:items-stretch ${d.slice(0, 7) === picked.slice(0, 7) ? "" : "opacity-40"}`}>
                  <span className="sm:self-end">{number(d)}</span>
                  <div className="hidden flex-col gap-0.5 sm:flex">{list.slice(0, 3).map(chip)}{list.length > 3 && <button className="muted text-left text-xs" onClick={() => { setPicked(d); setView("day"); }}>+{list.length - 3} more</button>}</div>
                  {(list.length > 0 || events.data?.some((e) => e.date === d)) && <span className="size-1.5 rounded-full bg-[var(--accent)] sm:hidden" />}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {view === "week" && (
        <div key={heading} className="page grid gap-2 lg:grid-cols-7">
          {week.map((d) => (
            <section key={d} {...drop(d)} className="card flex min-w-0 flex-col gap-1 !rounded-2xl !p-2 lg:min-h-72">
              <header className="flex items-center gap-2"><span className="label flex-1">{longDate(d, { weekday: "short" })}</span>{number(d)}</header>
              {on(d).map(chip)}
              {events.data?.filter((e) => e.date === d).map((e) => <p key={e.id} className="chip !rounded-md !whitespace-normal">{clockTime(e.time, prefs.clock)} {e.title}</p>)}
              <button className="icon mt-auto self-center" aria-label={`Add task on ${longDate(d)}`} onClick={() => edit({ date: d })}><Plus size={16} /></button>
            </section>
          ))}
        </div>
      )}
      <Card title={view === "day" ? "Tasks" : longDate(picked)} action={<button className="btn soft" onClick={() => edit({ date: picked })}><Plus size={16} />Add task</button>}>
        <div {...drop(picked)}>{on(picked).length ? <TaskList tasks={on(picked)} /> : <Empty>Nothing planned for this day.</Empty>}</div>
      </Card>
      <Events date={picked} clock={prefs.clock} ev={events} />
      <Scheduled date={picked} />
    </>
  );
}

export default function Calendar() {
  const { tasks } = usePlanner();
  return (
    <>
      <Scene image="valley" title="Calendar" position="center 40%"><p>Drag a task to another day to reschedule it.</p></Scene>
      <CalendarView tasks={tasks} />
    </>
  );
}
