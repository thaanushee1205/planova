import { useState } from "react";
import { api, type Task } from "../../api";

type Draft = Pick<Task, "title" | "date" | "time" | "priority">;
type Props = { tasks: Task[]; today: string; run: (work: () => Promise<unknown>) => Promise<boolean> };

export default function Assistant({ tasks, today, run }: Props) {
  const [text, setText] = useState("");
  const [plan, setPlan] = useState<(Draft & { keep: boolean })[]>([]);
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(mode: "plan" | "draft") {
    setBusy(true); setNote(""); setPlan([]); setAnswer("");
    try {
      const res = await api("/life/ai", "POST", { mode, text, today });
      if (mode === "draft") setAnswer(res.text);
      else setPlan(res.tasks.map((t: Draft) => ({ ...t, keep: true })));
    } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }
  async function approve() {
    setBusy(true);
    let left = plan.filter((p) => p.keep);
    await run(async () => {
      for (const { keep, ...task } of [...left]) {
        await api("/tasks", "POST", task);
        left = left.slice(1);
      }
    });
    setPlan(left); // anything that failed stays here to retry
    setNote(left.length ? "Some tasks were not added." : "Added to your tasks.");
    setBusy(false);
  }
  const weekAgo = new Date(Date.parse(today) - 6 * 864e5).toISOString().slice(0, 10);
  return (
    <section className="card flex flex-col gap-3">
      <h2 className="text-xl">Assistant</h2>
      <p className="text-sm opacity-70">Only the text in this box and today’s date are sent to OpenAI. Nothing is saved until you approve it.</p>
      <textarea className="field min-h-32" value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder="Tomorrow I want to exercise, finish my project and buy groceries" />
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={busy || !text.trim()} onClick={() => send("plan")}>Suggest a plan</button>
        <button className="btn" disabled={busy || !text.trim()} onClick={() => send("draft")}>Write a reply</button>
        <button className="underline" onClick={() => setText(("Summarize my week. Completed tasks: " + tasks.filter((t) => t.done && t.date && t.date >= weekAgo && t.date <= today).map((t) => t.title).join("; ")).slice(0, 4000))}>Fill in my week’s completed tasks</button>
      </div>
      {busy && <p>Working…</p>}
      {note && <p role="status">{note}</p>}
      {answer && <p className="whitespace-pre-wrap">{answer}</p>}
      {plan.map((p, i) => (
        <label key={i} className="flex gap-3">
          <input type="checkbox" checked={p.keep} onChange={() => setPlan(plan.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)))} />
          <span className="flex-1">{p.title}</span><small>{p.date} {p.time} {p.priority.toLowerCase()}</small>
        </label>
      ))}
      {plan.some((p) => p.keep) && <button className="btn self-start" disabled={busy} onClick={approve}>Add selected tasks</button>}
    </section>
  );
}
