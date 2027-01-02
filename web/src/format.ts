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

export const dayKey = local;
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
export const weekOf = (date: string, start: number) => {
  const first = addDays(date, -offsetFor(new Date(date + "T00:00:00Z").getUTCDay(), start));
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
};
export function addMonths(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
export function formatDate(date: string | null, format: "medium" | "dmy" | "mdy" | "iso") {
  if (!date) return "";
  const [y, m, d] = date.split("-");
  if (format === "iso") return date;
  if (format === "dmy") return `${d}/${m}/${y}`;
  if (format === "mdy") return `${m}/${d}/${y}`;
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export const longDate = (date: string, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
// the moment a reminder should ring: "before" minutes ahead of the due time
export function alertAt(date: string, time: string, before: number) {
  const at = new Date(Date.parse(`${date}T${time}:00Z`) - before * 60000).toISOString();
  return { date: at.slice(0, 10), time: at.slice(11, 16) };
}

export function yearProgress(today: string, year: number) {
  const start = Date.UTC(year, 0, 1);
  const total = (Date.UTC(year + 1, 0, 1) - start) / 864e5;
  const elapsed = Math.min(total, Math.max(0, (Date.parse(today) - start) / 864e5));
  return { elapsed, remaining: total - elapsed, percent: Math.floor((elapsed / total) * 100), quarter: Math.min(4, Math.floor((elapsed / total) * 4) + 1) };
}

export type Schedule = { sunrise: string; day: string; sunset: string; night: string };
export const defaultSchedule: Schedule = { sunrise: "05:30", day: "07:00", sunset: "17:00", night: "19:00" };
export function phaseOf(now: Date, s: Schedule): keyof Schedule {
  const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return t >= s.night || t < s.sunrise ? "night" : t >= s.sunset ? "sunset" : t >= s.day ? "day" : "sunrise";
}
// a usable schedule has its four times in order
export const validSchedule = (s: Schedule) => s.sunrise < s.day && s.day < s.sunset && s.sunset < s.night;
