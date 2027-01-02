import { useEffect, useRef, useState } from "react";
import { usePlanner } from "../planner";

const colours = ["#e9b9c2", "#eacb85", "#b8cdb9", "#dcccf4", "#e6a49a"];
// celebrates the moment the last of today's tasks is ticked, not on every visit
export default function Confetti() {
  const { tasks, today } = usePlanner();
  const mine = tasks.filter((t) => t.date === today);
  const all = mine.length > 0 && mine.every((t) => t.done);
  const open = mine.filter((t) => !t.done).length;
  const before = useRef(open);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const justFinished = all && before.current > 0;
    before.current = open;
    if (!justFinished) return;
    setOn(true);
    setTimeout(() => setOn(false), 2600);
  }, [all, open]);
  if (!on) return null;
  return (
    <div className="confetti" role="status">
      <span className="sr-only">All of today’s tasks are done.</span>
      {Array.from({ length: 60 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colours[i % 5], animationDelay: `${(i % 12) * 0.06}s` }} />)}
    </div>
  );
}
