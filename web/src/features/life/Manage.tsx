import { useState } from "react";
import { api, file } from "../../api";
import { useData, submit, Delete } from "../../ui/data";
import { nextDate, totals } from "../../format";
import Savings from "./Savings";

type Row = { id: string; kind: string; title: string; date: string | null; amount: number | null; status: string; details: string };
const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const toPaise = (v: string) => (v ? Math.round(Number(v) * 100) : null);

export function Money({ today }: { today: string }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const income = useData<Row[]>("/life/records/income");
  const expense = useData<Row[]>("/life/records/expense");
  const rows = [...(income.data ?? []), ...(expense.data ?? [])];
  const t = totals(rows, month);
  const reload = () => Promise.all([income.run(), expense.run()]);
  return (
    <>
      <input type="month" className="field self-start" value={month} aria-label="Month" onChange={(e) => e.target.value && setMonth(e.target.value)} />
      {income.status ?? expense.status}
      <section className="card grid grid-cols-3 gap-2">
        <p>Income<br /><b>{rupees(t.income)}</b></p><p>Spent<br /><b>{rupees(t.expense)}</b></p><p>Left<br /><b>{rupees(t.left)}</b></p>
      </section>
      <Savings month={month} expenses={expense.data ?? []} />
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, async (f) => {
        const ok = await (f.kind === "income" ? income : expense).run(() => api("/life/records", "POST", { ...f, amount: toPaise(f.amount) }));
        return ok;
      })}>
        <select className="field" name="kind" aria-label="Type"><option value="expense">Expense</option><option value="income">Income</option></select>
        <input className="field flex-1" name="title" placeholder="What for?" aria-label="What for?" required />
        <input className="field w-32" name="amount" type="number" step="0.01" min="0.01" max="20000000" placeholder="Amount ₹" aria-label="Amount in rupees" required />
        <input className="field" name="status" placeholder="Category" aria-label="Category" maxLength={40} />
        <input className="field" name="date" type="date" aria-label="Date" defaultValue={today} required />
        <button className="btn">Add</button>
      </form>
      <section className="card flex flex-col gap-2">
        {rows.filter((r) => r.date?.startsWith(month)).map((r) => (
          <p key={r.id} className="flex flex-wrap gap-3"><span className="flex-1">{r.title} <small>{r.status} {r.date}</small></span>{r.kind === "income" ? "+" : "−"}{rupees(r.amount ?? 0)}<Delete onYes={async () => { await api("/life/records/" + r.id, "DELETE"); await reload(); }} /></p>
        ))}
      </section>
      <List kind="bill" heading="Bills" today={today} money statuses={["Unpaid", "Paid"]} />
    </>
  );
}

function List({ kind, heading, today, statuses, money, extra }: { kind: string; heading: string; today: string; statuses: string[]; money?: boolean; extra?: string }) {
  const { data, run, status } = useData<Row[]>("/life/records/" + kind);
  const patch = (id: string, body: object) => run(() => api("/life/records/" + id, "PATCH", body));
  return (
    <section className="card flex flex-col gap-3">
      <h2 className="text-xl">{heading}</h2>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/records", "POST", { kind, title: f.title, date: f.date || null, amount: toPaise(f.amount ?? ""), status: statuses[0], details: f.details ?? "" })))}>
        <input className="field flex-1" name="title" placeholder="Name" aria-label={heading} required />
        {money && <input className="field w-32" name="amount" type="number" step="0.01" min="0" max="20000000" placeholder="Amount ₹" aria-label="Amount in rupees" />}
        <input className="field" name="date" type="date" aria-label="Date" defaultValue={kind === "chore" ? today : ""} required={kind === "chore"} />
        {extra && <input className="field basis-full" name="details" placeholder={extra} maxLength={5000} />}
        <button className="btn">Add</button>
      </form>
      {status}
      {data?.length === 0 && <p className="opacity-70">Nothing here yet.</p>}
      {data?.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-3">
          <span className="flex-1">{r.title} <small>{r.date} {r.details}</small></span>
          {r.amount != null && <span>{rupees(r.amount)}</span>}
          {kind === "chore" ? (
            <>
              <select className="field" aria-label="Repeats" value={r.status} onChange={(e) => patch(r.id, { status: e.target.value })}>{statuses.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              <button className="btn" onClick={() => patch(r.id, { date: nextDate(today, r.status) })}>Done today</button>
            </>
          ) : (
            <select className="field" aria-label="Status" value={r.status} onChange={(e) => patch(r.id, { status: e.target.value })}>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
          )}
          <Delete onYes={() => run(() => api("/life/records/" + r.id, "DELETE"))} />
        </div>
      ))}
    </section>
  );
}

const pages = {
  work: { kind: "job", heading: "Job applications", statuses: ["Applied", "Interview", "Offer", "Rejected"], extra: "Company, contact, interview notes" },
  business: { kind: "invoice", heading: "Invoices", statuses: ["Draft", "Sent", "Paid"], money: true, extra: "Client and notes" },
  "home-care": { kind: "chore", heading: "Household routines", statuses: ["daily", "weekly", "monthly"] },
  travel: { kind: "trip", heading: "Trips", statuses: ["Planning", "Booked", "Completed"], money: true, extra: "Destination, stay, flights" },
};
export const Records = ({ page, today }: { page: keyof typeof pages; today: string }) => <List today={today} {...pages[page]} />;

export function Documents({ today }: { today: string }) {
  const { data, run, status } = useData<{ id: string; name: string; expires: string | null }[]>("/life/documents");
  async function download(id: string, name: string) {
    await run(async () => {
      const url = URL.createObjectURL(await (await file(`/life/documents/${id}/file`)).blob());
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  return (
    <>
      <form className="card flex flex-wrap items-center gap-2" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const chosen = f.get("file") as File;
        const q = new URLSearchParams({ name: chosen.name });
        if (f.get("expires")) q.set("expires", String(f.get("expires")));
        if (await run(() => file("/life/documents?" + q, chosen))) form.reset();
      }}>
        <input type="file" name="file" aria-label="File" className="min-w-0 max-w-full" required />
        <label>Expires <input className="field" type="date" name="expires" /></label>
        <button className="btn">Upload</button>
      </form>
      {status}
      {data?.length === 0 && <p>No documents yet. Files up to 5 MB.</p>}
      {data?.filter((d) => !d.name.startsWith("meal-photo-")).map((d) => (
        <section key={d.id} className="card flex flex-wrap gap-3">
          <span className="flex-1">{d.name} <small>{d.expires && (d.expires < today ? `Expired ${d.expires}` : `Expires ${d.expires}`)}</small></span>
          <button className="underline" onClick={() => download(d.id, d.name)}>Download</button>
          <Delete onYes={() => run(() => api("/life/documents/" + d.id, "DELETE"))} />
        </section>
      ))}
    </>
  );
}
