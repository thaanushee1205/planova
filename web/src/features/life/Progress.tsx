import type { Task } from "../../api";
import { useData } from "../../ui/data";
import { streak } from "../../format";

// everything is worked out from saved records, so there is nothing extra to store or fake
export default function Progress({ tasks, today }: { tasks: Task[]; today: string }) {
  const habits = useData<{ logs: { date: string }[] }[]>("/life/habits");
  const books = useData<{ pages: number; current: number }[]>("/life/books");
  if (!habits.data || !books.data) return habits.status ?? books.status;
  const done = tasks.filter((t) => t.done);
  const checks = habits.data.reduce((n, h) => n + h.logs.length, 0);
  const best = Math.max(0, ...habits.data.map((h) => streak(h.logs.map((l) => l.date), today)));
  const finished = books.data.filter((b) => b.current >= b.pages).length;
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(today) - (13 - i) * 864e5).toISOString().slice(0, 10));
  const counts = days.map((d) => done.filter((t) => t.date === d).length);
  const max = Math.max(1, ...counts);
  const badges: [string, boolean][] = [["First task done", done.length > 0], ["50 tasks done", done.length >= 50], ["7-day habit streak", best >= 7], ["First book finished", finished > 0]];
  return (
    <>
      <section className="card">
        <h2 className="text-xl">{done.length * 10 + checks * 5 + finished * 50} points</h2>
        <p className="text-sm opacity-70">10 per completed task, 5 per habit check-in, 50 per finished book.</p>
      </section>
      <section className="card">
        <h2 className="mb-3 text-xl">Completed tasks by planned date, last 14 days</h2>
        <div className="flex h-32 items-end gap-1">
          {days.map((d, i) => (
            <div key={d} className="flex h-full flex-1 flex-col justify-end text-center text-xs" title={`${d}: ${counts[i]}`}>
              {counts[i] || ""}<div className="rounded-t bg-[var(--sage)]" style={{ height: `${(counts[i] / max) * 80}%` }} />{Number(d.slice(8))}
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h2 className="mb-2 text-xl">Badges</h2>
        {badges.map(([label, got]) => <p key={label} className={got ? "" : "opacity-50"}>{label}: {got ? "earned" : "not yet"}</p>)}
      </section>
    </>
  );
}
