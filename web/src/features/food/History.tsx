import { useState } from "react";
import { longDate } from "../../format";
import { Card } from "../../ui/bits";

type Meal = { id: string; title: string; date: string; status: string; amount: number | null; details: string };
const measures = [["amount", "Calories", "kcal"], ["protein", "Protein", "g"], ["carbs", "Carbs", "g"], ["fat", "Fat", "g"], ["fibre", "Fibre", "g"]];
const value = (m: Meal, key: string) => { if (key === "amount") return m.amount ?? 0; try { return Number(JSON.parse(m.details || "{}")[key] || 0); } catch { return 0; } };

export default function History({ meals, week, onPick }: { meals: Meal[]; week: string[]; onPick: (date: string) => void }) {
  const [key, setKey] = useState("amount");
  const [query, setQuery] = useState("");
  const [, label, unit] = measures.find((m) => m[0] === key)!;
  const totals = week.map((d) => Math.round(meals.filter((m) => m.date === d).reduce((n, m) => n + value(m, key), 0)));
  const logged = week.filter((d) => meals.some((m) => m.date === d)).length;
  const max = Math.max(1, ...totals);
  const found = meals.filter((m) => m.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  const dates = [...new Set(found.map((m) => m.date))].slice(0, 14);
  return (
    <>
      <Card title="This week" action={<select className="field" aria-label="Measure shown in chart" value={key} onChange={(e) => setKey(e.target.value)}>{measures.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>}>
        <div className="flex h-36 items-end gap-2" role="group" aria-label={`${label} by day`}>
          {week.map((d, i) => (
            <button key={d} className="flex h-full flex-1 flex-col items-center justify-end text-xs" onClick={() => onPick(d)} aria-label={`${longDate(d)}: ${totals[i]} ${unit}`}>
              <span>{totals[i]}</span>
              <span className="block w-full rounded-t-lg bg-[var(--accent)]" style={{ height: `${Math.max(3, (totals[i] / max) * 70)}%` }} />
              <span>{longDate(d, { weekday: "short" })}</span>
            </button>
          ))}
        </div>
        <p className="muted text-sm">Meals logged on {logged} of 7 days.{logged > 0 && ` Average on those days: ${Math.round(totals.reduce((a, b) => a + b, 0) / logged)} ${unit}.`}</p>
      </Card>
      <Card title="Meal history">
        <input className="field" type="search" placeholder="Search meals" aria-label="Search meal history" value={query} onChange={(e) => setQuery(e.target.value)} />
        {dates.map((d) => (
          <button key={d} className="task text-left" onClick={() => { onPick(d); window.scrollTo(0, 0); }}>
            <b className="w-28 flex-none">{longDate(d, { day: "numeric", month: "short", year: "numeric" })}</b>
            <span className="min-w-0 flex-1">{found.filter((m) => m.date === d).map((m) => m.title).join(", ")}</span>
          </button>
        ))}
        {!dates.length && <p className="muted">{query ? "No meals match that search." : "Meals you add will appear here."}</p>}
        <p className="muted text-sm">Shows the 14 latest matching days. Choose a day to open it.</p>
      </Card>
    </>
  );
}
