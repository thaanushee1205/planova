import type { FormEvent } from "react";
import { api } from "../../api";
import { Bar, Card } from "../../ui/bits";
import { useData } from "../../ui/data";

type Row = { id: string; title: string; date: string | null; amount: number | null; status: string; details: string };
const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const paise = (v: FormDataEntryValue | null) => Math.round(Number(v) * 100);
const fields = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return { form: e.currentTarget, data: new FormData(e.currentTarget) }; };

export default function Savings({ month, expenses }: { month: string; expenses: Row[] }) {
  const budgets = useData<Row[]>("/life/records/budget");
  const jars = useData<Row[]>("/life/records/jar");
  const budget = budgets.data?.find((b) => b.date?.startsWith(month));
  const mine = expenses.filter((x) => x.date?.startsWith(month));
  const spent = mine.reduce((n, x) => n + (x.amount ?? 0), 0);
  const groups = new Map<string, number>();
  mine.forEach((x) => { const k = x.status.trim() || "Uncategorised"; groups.set(k, (groups.get(k) ?? 0) + (x.amount ?? 0)); });

  async function setBudget(e: FormEvent<HTMLFormElement>) {
    const { form, data } = fields(e);
    const amount = paise(data.get("amount"));
    if (await budgets.run(() => budget ? api(`/life/records/${budget.id}`, "PATCH", { amount }) : api("/life/records", "POST", { kind: "budget", title: "Monthly budget", date: `${month}-01`, amount }))) form.reset();
  }

  async function addJar(e: FormEvent<HTMLFormElement>) {
    const { form, data } = fields(e);
    const title = String(data.get("title")).trim();
    if (title && (await jars.run(() => api("/life/records", "POST", { kind: "jar", title, amount: 0, details: String(paise(data.get("target"))) })))) form.reset();
  }

  async function move(e: FormEvent<HTMLFormElement>, jar: Row) {
    const { form, data } = fields(e);
    const out = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "out";
    const next = (jar.amount ?? 0) + (out ? -1 : 1) * paise(data.get("amount"));
    if (next < 0) return alert("That is more than the jar holds.");
    if (await jars.run(() => api(`/life/records/${jar.id}`, "PATCH", { amount: next }))) form.reset();
  }

  return (
    <>
      <Card title="Monthly budget">
        {budgets.status}
        {budget ? (
          <>
            <p><b className="text-3xl">{rupees((budget.amount ?? 0) - spent)}</b> left of {rupees(budget.amount ?? 0)}</p>
            <Bar value={Math.min(spent, budget.amount ?? 0)} max={budget.amount || 1} label="Budget used" />
            {spent > (budget.amount ?? 0) && <p role="status">You are over this month’s budget.</p>}
          </>
        ) : budgets.data && <p className="muted">No budget set for this month.</p>}
        <form onSubmit={setBudget} className="flex flex-wrap gap-2">
          <input className="field" name="amount" type="number" step="0.01" min="1" max="20000000" required placeholder="Budget ₹" aria-label="Budget in rupees" />
          <button className="btn" disabled={!budgets.data}>{budget ? "Change budget" : "Set budget"}</button>
        </form>
        {[...groups].sort((a, b) => b[1] - a[1]).map(([name, amount]) => (
          <div key={name}><p className="flex justify-between text-sm"><span>{name}</span><span>{rupees(amount)}</span></p><Bar value={amount} max={spent || 1} label={`${name} share of spending`} /></div>
        ))}
      </Card>
      <Card title="Savings jars">
        {jars.status}
        <div className="grid gap-4 sm:grid-cols-2">
          {jars.data?.map((jar) => {
            const saved = jar.amount ?? 0, target = Number(jar.details) || 1;
            const part = Math.min(1, saved / target);
            return (
              <div key={jar.id} className="flex gap-3 rounded-2xl border border-[var(--line)] p-3">
                <svg viewBox="0 0 60 90" className="w-16 flex-none" aria-hidden="true">
                  <rect x="6" y={84 - part * 66} width="48" height={part * 66} rx="6" fill="#f6c453" style={{ transition: "all 0.6s" }} />
                  <path d="M14 6h32v8c8 3 10 8 10 16v48q0 8-8 8H12q-8 0-8-8V30c0-8 2-13 10-16z" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
                <div className="min-w-0 flex-1">
                  <b>{jar.title}</b>
                  <p className="text-sm">{rupees(saved)} of {rupees(target)} ({Math.floor((saved / target) * 100)}%)</p>
                  <form onSubmit={(e) => move(e, jar)} className="mt-1 flex flex-wrap gap-2">
                    <input className="field w-full" name="amount" type="number" step="0.01" min="0.01" max="20000000" required placeholder="Amount ₹" aria-label={`Amount for ${jar.title}`} />
                    <button className="btn" value="in">Deposit</button>
                    <button className="btn soft" value="out">Withdraw</button>
                  </form>
                  <button className="label underline mt-2" onClick={() => confirm(`Delete the jar ${jar.title}?`) && jars.run(() => api(`/life/records/${jar.id}`, "DELETE"))}>Delete jar</button>
                </div>
              </div>
            );
          })}
        </div>
        {jars.data?.length === 0 && <p className="muted">No jars yet. Add one for something you are saving towards.</p>}
        <form onSubmit={addJar} className="flex flex-wrap gap-2">
          <input className="field flex-1" name="title" required maxLength={200} placeholder="Jar name" aria-label="Jar name" />
          <input className="field" name="target" type="number" step="0.01" min="1" max="20000000" required placeholder="Target ₹" aria-label="Target in rupees" />
          <button className="btn">New jar</button>
        </form>
        <p className="muted text-sm">These are your own records. No money moves.</p>
      </Card>
    </>
  );
}
