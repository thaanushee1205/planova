export type Priority = "NONE" | "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type Status = "TODO" | "IN_PROGRESS" | "DONE";
export type Subtask = { id: string; title: string; done: boolean };
export type Task = {
  id: string; title: string; description: string; notes: string;
  date: string | null; startDate: string | null; time: string | null;
  priority: Priority; status: Status; done: boolean;
  projectId: string | null; tags: string; reminder: number | null; repeat: "" | "daily" | "weekly" | "monthly";
  area: string; position: number; archivedAt: string | null; completedAt: string | null;
  createdAt: string; updatedAt: string; subtasks: Subtask[];
};
export type Color = "sage" | "lavender" | "blush" | "mist" | "forest";
export type Project = { id: string; name: string; description: string; color: Color; deadline: string | null };
export type Prefs = { name: string; email?: string; theme: "system" | "light" | "dark"; weekStart: 0 | 1; clock: "12" | "24"; dateFormat: "medium" | "dmy" | "mdy" | "iso"; reminders: boolean };
let access = "";
let pending: Promise<string | null> | null = null;

async function send(path: string, method: string, body?: unknown) {
  return fetch("/api" + path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${access}` }, body: body ? JSON.stringify(body) : undefined });
}
async function read(res: Response) {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not reach the server");
  return data;
}
// one shared refresh, because each refresh token works only once
export function refresh() {
  pending ??= send("/auth/refresh", "POST")
    .then(async (r) => { if (!r.ok) return null; const d = await r.json(); if (!d.name) return null; access = d.access; return d.name as string; })
    .finally(() => { pending = null; });
  return pending;
}
export async function auth(kind: "login" | "register", body: Record<string, string>) {
  const d = await read(await send("/auth/" + kind, "POST", body));
  access = d.access;
  return d.name as string;
}
export async function api(path: string, method = "GET", body?: unknown) {
  let res = await send(path, method, body);
  if (res.status === 401 && (await refresh())) res = await send(path, method, body);
  if (res.status === 401) location.reload(); // session ended: back to sign in
  return read(res);
}
// for file upload and download, which are not JSON
export async function file(path: string, body?: Blob) {
  const go = () => fetch("/api" + path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${access}`, ...(body && { "Content-Type": "application/octet-stream" }) }, body });
  let res = await go();
  if (res.status === 401 && (await refresh())) res = await go();
  if (!res.ok) throw new Error(res.status === 413 ? "Files must be 5 MB or smaller" : "The file request failed");
  return res;
}
export const logout = () => send("/auth/logout", "POST").then(() => { access = ""; });
