import type { Task } from "./api";
import { clockTime } from "./format";

type Props = { tasks: Task[]; today: string; clock: "12" | "24"; save: (id: string, change: Partial<Task>) => void };

export default function MyDay({ tasks, today, clock, save }: Props) {
  const mine = tasks.filter((t) => t.date === today);
  const waiting = tasks.filter((t) => (t.date === today && !t.time) || (!t.done && t.date && t.date < today));
  // 6 AM to 10 PM, widened to fit anything earlier or later
  const used = mine.flatMap((t) => (t.time ? [Number(t.time.slice(0, 2))] : []));
  const first = Math.min(6, ...used), last = Math.max(22, ...used);
  const chip = (t: Task) => (
    <div key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="flex cursor-grab items-center gap-2 rounded-lg bg-[color-mix(in_srgb,var(--sage)_35%,transparent)] px-3 py-1">
      <input type="checkbox" checked={t.done} onChange={() => save(t.id, { done: !t.done })} aria-label={`Complete ${t.title}`} />
      <span className={t.done ? "line-through opacity-50" : ""}>{t.title}</span>
      {t.time && <button className="text-sm underline" onClick={() => save(t.id, { time: null })}>Unschedule</button>}
    </div>
  );
  const drop = (time: string | null) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      if (tasks.some((t) => t.id === id)) save(id, { date: today, time });
    },
  });
  return (
    <>
      <section className="card tape" {...drop(null)}>
        <h2 className="text-xl">To schedule</h2>
        <p className="mb-3 text-sm opacity-70">Drag onto an hour. On a phone, set the time with Plan on the Tasks page.</p>
        <div className="flex flex-wrap gap-2">{waiting.length ? waiting.map(chip) : <span>Everything has a time.</span>}</div>
      </section>
      <section className="card">
        <h2 className="mb-2 text-xl">Timeline</h2>
        {Array.from({ length: last - first + 1 }, (_, i) => {
          const hour = String(first + i).padStart(2, "0");
          return (
            <div key={hour} {...drop(`${hour}:00`)} className="flex min-h-12 gap-3 border-t border-[color-mix(in_srgb,var(--ink)_12%,transparent)] py-1">
              <span className="w-20 shrink-0 text-sm opacity-60">{clockTime(`${hour}:00`, clock)}</span>
              <div className="flex flex-wrap gap-2">{mine.filter((t) => t.time?.startsWith(hour)).map(chip)}</div>
            </div>
          );
        })}
      </section>
    </>
  );
}
