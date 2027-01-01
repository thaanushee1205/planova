export type Task = { id: string; title: string; date: string | null; time: string | null; priority: "LOW" | "MEDIUM" | "HIGH"; done: boolean; projectId: string | null };
export type Project = { id: string; name: string };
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
