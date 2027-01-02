import { useData } from "../../ui/data";
import { Bar, Card } from "../../ui/bits";
import { growth, LEVEL } from "../../xp";

const colours = ["#f4b6d2", "#dcccf4", "#f6d58e", "#a8e6cf"];
// fixed sunflower-seed spread, so blossoms stay put as new ones appear
const blossoms = Array.from({ length: 60 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 60), a = i * 2.39996;
  return [160 + Math.cos(a) * r * 105, 72 + Math.sin(a) * r * 55];
});

export default function GrowthTree({ tasks, habits, goals }: { tasks: { done: boolean }[]; habits: { logs: unknown[] }[] | null; goals: { progress: number }[] | null }) {
  const books = useData<{ current: number }[]>("/life/books");
  if (!habits || !goals || !books.data) return <Card title="Your growth tree">{books.status ?? <p className="muted">Loading…</p>}</Card>;
  const { parts, xp, level, into } = growth(tasks, habits, books.data, goals);
  const size = Math.min(1, 0.45 + xp / 5000);
  const open = Math.min(blossoms.length, Math.floor(xp / 40));
  return (
    <Card title="Your growth tree">
      <div className="grid items-center gap-4 sm:grid-cols-2">
        <svg viewBox="0 0 320 200" className="h-auto w-full" role="img" aria-label={`Level ${level} tree with ${open} blossoms`}>
          <ellipse cx="160" cy="188" rx="100" ry="9" fill="#6b5b95" opacity="0.45" />
          <g className="tree" style={{ transform: `scale(${size})`, transformOrigin: "160px 188px" }}>
            <path d="M150 188 Q160 140 153 112 Q130 95 105 85 M154 125 Q160 90 158 50 M156 115 Q185 95 218 78" fill="none" stroke="#a98274" strokeWidth="9" strokeLinecap="round" />
            {blossoms.slice(0, open).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={colours[i % 4]} opacity="0.92" />)}
          </g>
        </svg>
        <div className="flex flex-col gap-2">
          <p className="text-2xl">Level {level}</p>
          <p className="muted">{xp.toLocaleString()} XP, {LEVEL - into} to level {level + 1}</p>
          <Bar value={into} max={LEVEL} label="Progress to the next level" />
          <dl className="grid grid-cols-2 gap-x-4 text-sm">
            {Object.entries(parts).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="muted">{k}</dt><dd>{v} XP</dd></div>)}
          </dl>
        </div>
      </div>
    </Card>
  );
}
