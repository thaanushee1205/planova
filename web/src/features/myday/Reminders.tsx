import { useEffect, useState } from "react";
import { api, type Task } from "../../api";
import { addDays, alertAt, clockTime, due, shouldAlert } from "../../format";

type Row = { id: string; title: string; name: string; date: string | null; time?: string | null; status?: string; expires: string | null };
const pad = (n: number) => String(n).padStart(2, "0");

async function alertDevice(title: string, body: string) {
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker) await worker.showNotification(title, { body, icon: "/icon-192.png" });
  else new Notification(title, { body, icon: "/icon-192.png" });
}

export default function Reminders({ tasks, clock, enabled }: { tasks: Task[]; clock: "12" | "24"; enabled: boolean }) {
  const [other, setOther] = useState<{ id: string; title: string; date: string; time: string | null }[]>([]);
  const [now, setNow] = useState(new Date());
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));

  useEffect(() => {
    async function load() {
      setNow(new Date());
      try {
        const [events, bills, docs]: Row[][] = await Promise.all([api("/life/events"), api("/life/records/bill"), api("/life/documents")]);
        const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const week = new Date(Date.parse(today) + 7 * 864e5).toISOString().slice(0, 10);
        setOther([
          ...events.map((e) => ({ id: e.id, title: e.title, date: e.date!, time: e.time ?? null })),
          // unpaid bills stay due until paid; documents are flagged a week ahead
          ...bills.filter((b) => b.status !== "Paid" && b.date && b.date <= today).map((b) => ({ id: b.id, title: `Bill due: ${b.title}`, date: today, time: null })),
          ...docs.filter((f) => f.expires && f.expires <= week).map((f) => ({ id: f.id, title: `${f.name} ${f.expires! < today ? "expired" : "expires"} ${f.expires}`, date: today, time: null })),
        ]);
      } catch { /* offline: keep what we have */ }
    }
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, []);

  // a task with a reminder rings early, and stays listed on its due day
  const open = tasks.filter((t) => !t.done && t.date);
  const early = open.filter((t) => t.time && t.reminder).map((t) => ({ id: t.id, title: t.title, ...alertAt(t.date!, t.time!, t.reminder!) }));
  const dayBefore = open.filter((t) => !t.time && t.reminder === 1440).map((t) => ({ id: t.id, title: `Tomorrow: ${t.title}`, date: addDays(t.date!, -1), time: null }));
  const rung = due([...early, ...dayBefore], now);
  const items = [...rung, ...due([...open.map((t) => ({ id: t.id, title: t.title, time: t.time, date: t.date! })), ...other], now).filter((i) => !rung.some((r) => r.id === i.id))];

  useEffect(() => {
    if (!enabled || permission !== "granted") return;
    const sent: string[] = JSON.parse(localStorage.getItem("reminded") ?? "[]");
    const fresh = items.filter((i) => shouldAlert(i, now) && !sent.includes(`${i.id} ${i.date} ${i.time}`));
    if (!fresh.length) return;
    localStorage.setItem("reminded", JSON.stringify([...sent, ...fresh.map((i) => `${i.id} ${i.date} ${i.time}`)].slice(-200)));
    fresh.forEach((i) => alertDevice(i.title, i.time ? clockTime(i.time, clock) : "Due today").catch(() => {}));
  }, [items, permission, enabled]);

  if (!enabled || (!items.length && permission !== "default")) return null;
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-xl">Reminders</h2>
      {items.map((i) => <p key={i.id}>{i.time && `${clockTime(i.time, clock)} `}{i.title}</p>)}
      {permission === "default" && <>
        <p className="text-sm opacity-70">Alerts arrive only while Planova is open.</p>
        <button className="btn self-start" onClick={() => Notification.requestPermission().then(setPermission)}>Turn on notifications</button>
      </>}
    </section>
  );
}
