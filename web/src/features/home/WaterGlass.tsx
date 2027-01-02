import { useState } from "react";
import { api } from "../../api";
import { useData } from "../../ui/data";
import { Card } from "../../ui/bits";

export default function WaterGlass({ today }: { today: string }) {
  const path = "/life/days/" + today; // one record per date, so earlier days are kept
  const { data, run } = useData<{ water: number }>(path);
  const [goal, setGoal] = useState(() => Number(localStorage.getItem("waterGoal")) || 8);
  const [busy, setBusy] = useState(false);
  const water = data?.water ?? 0;
  async function set(next: number) {
    setBusy(true);
    await run(() => api(path, "PUT", { water: next }));
    setBusy(false);
  }
  return (
    <Card title="Water">
      <div className="flex flex-wrap items-center gap-5">
        <button className="glass" disabled={!data || busy || water >= 50} onClick={() => set(water + 1)} aria-label="Drink one glass">
          <i style={{ height: `${Math.min(100, (water / goal) * 100)}%` }} />
        </button>
        <div className="flex flex-col gap-2">
          <p aria-live="polite"><b className="num text-4xl">{data ? `${water}/${goal}` : "…"}</b> glasses</p>
          <button className="btn soft" disabled={!water || busy} onClick={() => set(water - 1)}>Undo</button>
          <label className="text-sm">Daily goal <input className="field w-20" type="number" min={1} max={30} value={goal} onChange={(e) => { const n = Math.min(30, Math.max(1, Number(e.target.value) || 1)); setGoal(n); localStorage.setItem("waterGoal", String(n)); }} /></label>
        </div>
      </div>
    </Card>
  );
}
