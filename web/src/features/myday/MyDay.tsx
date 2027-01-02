import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { api, type Task } from "../../api";
import { clockTime, longDate } from "../../format";
import { usePlanner } from "../../planner";
import { Bar, Card, Empty, Ring, Scene } from "../../ui/bits";
import TaskRow, { QuickAdd, TaskList } from "../tasks/TaskRow";
import { useData } from "../../ui/data";
import { Events, Focus, Notes, type Event } from "./Day";

const byPosition = (a: Task, b: Task) => a.position - b.position || (a.time ?? "99").localeCompare(b.time ?? "99") || a.createdAt.localeCompare(b.createdAt);

function Timeline({ tasks }: { tasks: Task[] }) {
  const { today, prefs, save, edit, tasks: all } = usePlanner();
  // 6 AM to 10 PM, widened to fit anything earlier or later
  const used = tasks.flatMap((t) => (t.time ? [Number(t.time.slice(0, 2))] : []));
  const first = Math.min(6, ...used), last = Math.max(22, ...used);
  const chip = (t: Task) => (
    <button key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} onClick={() => edit(t)}
      className={`chip ${t.priority} cursor-grab !whitespace-normal ${t.done ? "line-through opacity-60" : ""}`}>{t.time && clockTime(t.time, prefs.clock)} {t.title}</button>
  );
  const drop = (time: string | null) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (all.some((t) => t.id === id)) save(id, { date: today, time }); },
  });
  return (
    <Card title="Timeline">
      <p className="muted text-sm">Drag onto an hour, or open a task to set its time.</p>
      <div {...drop(null)} className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-dashed border-[var(--line)] p-2">
        <span className="label">No time</span>{tasks.filter((t) => !t.time).map(chip)}
      </div>
      <div>
        {Array.from({ length: last - first + 1 }, (_, i) => {
          const hour = String(first + i).padStart(2, "0");
          return (
            <div key={hour} {...drop(`${hour}:00`)} className="flex min-h-12 gap-3 border-t border-[var(--line)] py-1">
              <span className="muted w-20 shrink-0 text-sm">{clockTime(`${hour}:00`, prefs.clock)}</span>
              <div className="flex flex-wrap items-start gap-2">{tasks.filter((t) => t.time?.startsWith(hour)).map(chip)}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function MyDay() {
  const { tasks, today, prefs, run } = usePlanner();
  const [view, setView] = useState("list");
  const [dragging, setDragging] = useState("");
  const events = useData<Event[]>("/life/events");
  const mine = tasks.filter((t) => t.date === today).sort(byPosition);
  const open = mine.filter((t) => !t.done), done = mine.filter((t) => t.done);
  const overdue = tasks.filter((t) => !t.done && t.date && t.date < today);
  function move(id: string, to: number) {
    const ids = open.map((t) => t.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    run(() => api("/tasks/order", "PUT", { ids }));
  }
  return (
    <>
      <Scene image="lotus" title="My Day" position="center 65%"><p>{longDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p></Scene>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="card flex items-center gap-4">
            <Ring done={done.length} total={mine.length} size={72} />
            <div className="flex-1">
              <p className="font-semibold">{mine.length ? `${done.length} of ${mine.length} done today` : "Your day is open."}</p>
              <Bar value={done.length} max={mine.length} label="Today's progress" />
            </div>
          </div>
          <div className="tabs self-start" role="group" aria-label="My Day view">
            <button aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
            <button aria-pressed={view === "timeline"} onClick={() => setView("timeline")}>Timeline</button>
          </div>
          {overdue.length > 0 && (
            <Card title={`Overdue (${overdue.length})`} action={<button className="btn soft" onClick={() => run(async () => { for (const t of overdue) await api("/tasks/" + t.id, "PATCH", { date: today }); })}>Move all to today</button>}>
              <TaskList tasks={overdue} />
            </Card>
          )}
          {view === "timeline" ? <Timeline tasks={mine} /> : (
            <Card title="Today">
              <QuickAdd defaults={{ date: today }} />
              {open.length ? (
                <ul>
                  {open.map((t, i) => (
                    <TaskRow key={t.id} t={t} draggable onDragStart={() => setDragging(t.id)} onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); if (dragging && dragging !== t.id) move(dragging, i); setDragging(""); }}
                      lead={<GripVertical size={16} className="muted mt-1 flex-none cursor-grab max-sm:hidden" aria-hidden="true" />}
                      actions={<span className="flex flex-none">
                        <button className="icon !w-8" aria-label={`Move ${t.title} up`} disabled={i === 0} onClick={() => move(t.id, i - 1)}><ArrowUp size={15} /></button>
                        <button className="icon !w-8" aria-label={`Move ${t.title} down`} disabled={i === open.length - 1} onClick={() => move(t.id, i + 1)}><ArrowDown size={15} /></button>
                      </span>} />
                  ))}
                </ul>
              ) : <Empty>{mine.length ? "Everything for today is done. Lovely work." : "Add a task to begin your day."}</Empty>}
            </Card>
          )}
          {done.length > 0 && view === "list" && (
            <details className="card" open>
              <summary className="text-lg font-semibold">Completed ({done.length})</summary>
              <TaskList tasks={done} />
            </details>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Focus />
          <Events date={today} clock={prefs.clock} ev={events} />
          <Notes key={today} date={today} />
        </div>
      </div>
    </>
  );
}
