import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { app, db } from "../src/index.js";

let url = "", server: ReturnType<typeof app.listen>;
const emails = [`a${Date.now()}@test.dev`, `b${Date.now()}@test.dev`];
before(async () => { server = app.listen(0); await new Promise((r) => server.once("listening", r)); url = `http://localhost:${(server.address() as { port: number }).port}/api`; });
after(async () => { await db.user.deleteMany({ where: { email: { in: emails } } }); await db.$disconnect(); server.close(); });

const call = (path: string, method = "GET", body?: unknown, token = "", cookie = "") =>
  fetch(url + path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, Cookie: cookie }, body: body ? JSON.stringify(body) : undefined });
async function register(email: string) {
  const res = await call("/auth/register", "POST", { email, name: "T", password: "password123" });
  return { token: (await res.json()).access as string, cookie: res.headers.get("set-cookie")!.split(";")[0] };
}

test("tasks, preferences and sessions", async () => {
  const a = await register(emails[0]), b = await register(emails[1]);
  assert.equal((await call("/tasks")).status, 401);
  assert.equal((await call("/tasks", "POST", { title: " " }, a.token)).status, 400);
  const t = await (await call("/tasks", "POST", { title: "Mine", date: "2027-01-01" }, a.token)).json();
  assert.equal((await (await call("/tasks", "GET", undefined, a.token)).json()).length, 1);
  assert.deepEqual(await (await call("/tasks", "GET", undefined, b.token)).json(), []);
  assert.equal((await call("/tasks/" + t.id, "PATCH", { done: true }, b.token)).status, 404);
  assert.equal((await call("/tasks/" + t.id, "DELETE", undefined, b.token)).status, 404);
  assert.equal((await call("/tasks/" + t.id, "PATCH", { done: true }, a.token)).status, 204);
  const p = await (await call("/projects", "POST", { name: "Home" }, a.token)).json();
  assert.equal((await call("/tasks", "POST", { title: "Sneaky", projectId: p.id }, b.token)).status, 404);
  assert.equal((await call("/projects/" + p.id, "DELETE", undefined, b.token)).status, 404);
  assert.equal((await call("/tasks/" + t.id, "PATCH", { projectId: p.id }, a.token)).status, 204);
  assert.equal((await call("/projects/" + p.id, "DELETE", undefined, a.token)).status, 204);
  assert.equal((await (await call("/tasks", "GET", undefined, a.token)).json())[0].projectId, null);
  const h = await (await call("/life/habits", "POST", { name: "Read" }, a.token)).json();
  assert.equal((await call(`/life/habits/${h.id}/2027-01-01`, "PUT", { done: true }, b.token)).status, 404);
  assert.equal((await call(`/life/habits/${h.id}/2027-01-01`, "PUT", { done: true }, a.token)).status, 204);
  await call("/life/days/2027-01-01", "PUT", { journal: "private" }, a.token);
  assert.equal((await (await call("/life/days/2027-01-01", "GET", undefined, b.token)).json()).journal, "");
  const s = await (await call("/life/subtasks/" + t.id, "POST", { title: "Step" }, a.token)).json();
  assert.equal((await call("/life/subtasks/" + t.id, "POST", { title: "No" }, b.token)).status, 404);
  assert.equal((await call("/life/subtasks/" + s.id, "PATCH", { done: true }, b.token)).status, 404);
  assert.equal((await call("/life/subtasks/" + s.id, "PATCH", { done: true }, a.token)).status, 204);
  await call("/life/events", "POST", { title: "Dentist", date: "2027-01-02" }, a.token);
  assert.deepEqual(await (await call("/life/events", "GET", undefined, b.token)).json(), []);
  const rec = await (await call("/life/records", "POST", { kind: "expense", title: "Tea", amount: 1500, date: "2027-01-01" }, a.token)).json();
  assert.deepEqual(await (await call("/life/records/expense", "GET", undefined, b.token)).json(), []);
  assert.equal((await call("/life/records/" + rec.id, "DELETE", undefined, b.token)).status, 404);
  const up = await fetch(url + "/life/documents?name=a.txt", { method: "POST", headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/octet-stream" }, body: "secret" });
  const doc = await up.json();
  assert.equal((await call(`/life/documents/${doc.id}/file`, "GET", undefined, b.token)).status, 404);
  assert.equal(await (await call(`/life/documents/${doc.id}/file`, "GET", undefined, a.token)).text(), "secret");
  assert.equal((await call("/life/records", "POST", { kind: "content", title: "Reel", status: "Idea" }, a.token)).status, 201);
  delete process.env.OPENAI_API_KEY;
  assert.equal((await call("/life/ai", "POST", { mode: "plan", text: "gym", today: "2027-01-01" }, a.token)).status, 503);
  process.env.OPENAI_API_KEY = "fake";
  const real = globalThis.fetch;
  globalThis.fetch = ((input, init) => String(input).includes("api.openai.com")
    ? Promise.resolve(Response.json({ choices: [{ message: { content: JSON.stringify({ tasks: [{ title: "Gym", date: "2027-01-02", time: "07:00", priority: "LOW" }] }) } }] }))
    : real(input, init)) as typeof fetch;
  const plan = await (await call("/life/ai", "POST", { mode: "plan", text: "gym", today: "2027-01-01" }, a.token)).json();
  globalThis.fetch = real;
  assert.equal(plan.tasks[0].title, "Gym");
  assert.equal((await (await call("/tasks", "GET", undefined, a.token)).json()).length, 1); // a preview saves nothing
  await call("/me", "PATCH", { theme: "dark", weekStart: 1 }, a.token);
  const me = await (await call("/me", "GET", undefined, a.token)).json();
  assert.deepEqual([me.theme, me.weekStart, me.passwordHash], ["dark", 1, undefined]);
  assert.equal((await call("/auth/refresh", "POST", undefined, "", a.cookie)).status, 200);
  assert.equal((await call("/auth/refresh", "POST", undefined, "", a.cookie)).status, 401);
});
