import { Link } from "react-router-dom";
import { weekOf } from "../../format";
import { Bar, Card } from "../../ui/bits";
import { useData } from "../../ui/data";

type Item = { date: string; status: string; amount: number | null };

export default function TodaySummary({ today, weekStart }: { today: string; weekStart: 0 | 1 }) {
  const meals = useData<Item[]>("/life/records/meal");
  const moves = useData<Item[]>("/life/records/workout");
  const eaten = (meals.data ?? []).filter((m) => m.date === today);
  const done = (moves.data ?? []).filter((x) => x.status === "done");
  const week = weekOf(today, weekStart);
  const minutes = (days: string[]) => done.filter((x) => days.includes(x.date)).reduce((n, x) => n + (x.amount ?? 0), 0);
  const target = Number(localStorage.getItem("moveTarget")) || 150;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card title="Food today" action={<Link to="/food" className="label underline">Open Food</Link>}>
        {meals.status ?? <><p><b className="text-3xl">{eaten.reduce((n, m) => n + (m.amount ?? 0), 0)}</b> kcal</p><p className="muted">{eaten.length} {eaten.length === 1 ? "meal" : "meals"} added</p></>}
      </Card>
      <Card title="Movement" action={<Link to="/workouts" className="label underline">Open Workouts</Link>}>
        {moves.status ?? <><p><b className="text-3xl">{minutes([today])}</b> minutes today</p><p className="muted">{minutes(week)} of {target} this week</p><Bar value={Math.min(minutes(week), target)} max={target} label="Weekly movement" /></>}
      </Card>
    </div>
  );
}
