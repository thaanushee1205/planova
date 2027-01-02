import { yearProgress } from "../../format";
import { Bar, Card } from "../../ui/bits";

const words = ["Plant what you want to see by December.", "Keep tending; roots come before blooms.", "Look back, prune, and carry on.", "Gather what you grew this year."];
export default function YearProgress({ today }: { today: string }) {
  const y = yearProgress(today, 2027);
  return (
    <Card title="2027 so far">
      <div className="flex flex-wrap items-center gap-5">
        <div className="grid size-24 flex-none place-items-center rounded-full" style={{ background: `conic-gradient(var(--accent) ${y.percent}%, var(--line) 0)` }}>
          <div className="grid size-[4.75rem] place-items-center rounded-full bg-[var(--paper)] text-xl font-bold">{y.percent}%</div>
        </div>
        <div className="min-w-48 flex-1">
          <p>Quarter {y.quarter}. {y.elapsed} {y.elapsed === 1 ? "day" : "days"} gone, {y.remaining} to go.</p>
          <Bar value={y.elapsed} max={y.elapsed + y.remaining} label="Share of 2027 gone" />
          <p className="muted mt-2 italic">{words[y.quarter - 1]}</p>
        </div>
      </div>
    </Card>
  );
}
