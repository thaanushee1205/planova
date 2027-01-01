export function clockTime(time: string | null, clock: "12" | "24") {
  if (!time || clock === "24") return time ?? "";
  const [h, m] = time.split(":");
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`;
}
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const weekDays = (start: number) => [...days.slice(start), ...days.slice(0, start)];
export const offsetFor = (weekday: number, start: number) => (weekday - start + 7) % 7;
export function streak(dates: string[], today: string) {
  const done = new Set(dates);
  const d = new Date(today + "T00:00:00Z");
  if (!done.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  for (; done.has(d.toISOString().slice(0, 10)); n++) d.setUTCDate(d.getUTCDate() - 1);
  return n;
}
export function totals(rows: { kind: string; amount: number | null; date: string | null }[], month: string) {
  const sum = (kind: string) => rows.filter((r) => r.kind === kind && r.date?.startsWith(month)).reduce((n, r) => n + (r.amount ?? 0), 0);
  const income = sum("income"), expense = sum("expense");
  return { income, expense, left: income - expense };
}
export function nextDate(date: string, repeat: string) {
  const [y, m, d] = date.split("-").map(Number);
  const next = repeat === "monthly"
    ? new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())))
    : new Date(Date.UTC(y, m - 1, d + (repeat === "weekly" ? 7 : 1)));
  return next.toISOString().slice(0, 10);
}

type Due = { date: string; time: string | null };
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// today's items whose time has arrived; untimed ones count all day
export const due = <T extends Due>(items: T[], now: Date) => items.filter((i) => i.date === local(now) && (!i.time || minutes(i.time) <= now.getHours() * 60 + now.getMinutes()));
// opening the app late must not set off a burst of old alerts
export const shouldAlert = (i: Due, now: Date) => !i.time || now.getHours() * 60 + now.getMinutes() - minutes(i.time) < 60;
