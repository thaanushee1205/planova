import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.string().uuid();
const text = z.string().trim().min(1).max(200);
const goal = z.object({ title: text, description: z.string().max(5000).optional(), targetDate: date.nullable().optional(), progress: z.number().int().min(0).max(100).optional() });
const book = z.object({ title: text, author: z.string().trim().max(100).optional(), pages: z.number().int().min(1).max(20000), current: z.number().int().min(0).max(20000).optional() });
const dayLog = z.object({ water: z.number().int().min(0).max(50), sleep: z.number().min(0).max(24).nullable(), mood: z.string().max(20), journal: z.string().max(20000), note: z.string().max(5000), reflection: z.string().max(5000) }).partial();

export function life(db: PrismaClient) {
  const r = Router();
  r.get("/goals", async (_q, s) => { s.json(await db.goal.findMany({ where: { userId: s.locals.userId }, orderBy: { targetDate: "asc" } })); });
  r.post("/goals", async (q, s) => { s.status(201).json(await db.goal.create({ data: { ...goal.parse(q.body), userId: s.locals.userId } })); });
  r.patch("/goals/:id", async (q, s) => {
    const x = await db.goal.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data: goal.partial().parse(q.body) });
    s.status(x.count ? 204 : 404).end();
  });
  r.delete("/goals/:id", async (q, s) => {
    const x = await db.goal.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    s.status(x.count ? 204 : 404).end();
  });

  r.patch("/habits/:id", async (q, s) => {
    const data = z.object({ name: text, perWeek: z.number().int().min(1).max(7) }).partial().parse(q.body);
    const x = await db.habit.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data });
    s.status(x.count ? 204 : 404).end();
  });

  const page = z.object({ title: text, body: z.string().max(50000).optional(), folder: z.string().trim().max(40).optional(), pinned: z.boolean().optional() });
  r.get("/notes", async (_q, s) => { s.json(await db.note.findMany({ where: { userId: s.locals.userId }, orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }] })); });
  r.post("/notes", async (q, s) => { s.status(201).json(await db.note.create({ data: { ...page.parse(q.body), userId: s.locals.userId } })); });
  r.patch("/notes/:id", async (q, s) => {
    const x = await db.note.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data: page.partial().parse(q.body) });
    s.status(x.count ? 204 : 404).end();
  });
  r.delete("/notes/:id", async (q, s) => { const x = await db.note.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } }); s.status(x.count ? 204 : 404).end(); });

  r.get("/books", async (_q, s) => { s.json(await db.book.findMany({ where: { userId: s.locals.userId }, orderBy: { title: "asc" } })); });
  r.post("/books", async (q, s) => { s.status(201).json(await db.book.create({ data: { ...book.parse(q.body), userId: s.locals.userId } })); });
  r.patch("/books/:id", async (q, s) => {
    const where = { id: id.parse(q.params.id), userId: s.locals.userId };
    const { current } = book.pick({ current: true }).required().parse(q.body);
    const found = await db.book.findFirst({ where });
    if (!found) return void s.status(404).end();
    await db.book.update({ where: { id: found.id }, data: { current: Math.min(current!, found.pages) } });
    s.status(204).end();
  });
  r.delete("/books/:id", async (q, s) => {
    const x = await db.book.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    s.status(x.count ? 204 : 404).end();
  });

  r.get("/habits", async (_q, s) => { s.json(await db.habit.findMany({ where: { userId: s.locals.userId }, include: { logs: true }, orderBy: { name: "asc" } })); });
  r.post("/habits", async (q, s) => { s.status(201).json(await db.habit.create({ data: { name: text.parse(q.body.name), perWeek: z.coerce.number().int().min(1).max(7).default(7).parse(q.body.perWeek), userId: s.locals.userId } })); });
  r.put("/habits/:id/:date", async (q, s) => {
    const key = { habitId: id.parse(q.params.id), date: date.parse(q.params.date) };
    if (!(await db.habit.count({ where: { id: key.habitId, userId: s.locals.userId } }))) return void s.status(404).end();
    if (z.boolean().parse(q.body.done)) await db.habitLog.upsert({ where: { habitId_date: key }, create: key, update: {} });
    else await db.habitLog.deleteMany({ where: key });
    s.status(204).end();
  });
  r.delete("/habits/:id", async (q, s) => {
    const x = await db.habit.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    s.status(x.count ? 204 : 404).end();
  });

  r.get("/days/:date", async (q, s) => {
    const key = { userId: s.locals.userId as string, date: date.parse(q.params.date) };
    s.json((await db.dayLog.findUnique({ where: { userId_date: key } })) ?? { ...key, water: 0, sleep: null, mood: "", journal: "", note: "", reflection: "" });
  });
  r.put("/days/:date", async (q, s) => {
    const key = { userId: s.locals.userId as string, date: date.parse(q.params.date) };
    const data = dayLog.parse(q.body);
    s.json(await db.dayLog.upsert({ where: { userId_date: key }, create: { ...key, ...data }, update: data }));
  });
  const event = z.object({ title: text, date, time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional() });
  const log = z.object({ date, kind: z.enum(["food", "workout", "selfcare"]), name: text, amount: z.number().int().min(0).max(20000).nullable().optional() });
  r.get("/events", async (_q, s) => { s.json(await db.event.findMany({ where: { userId: s.locals.userId }, orderBy: [{ date: "asc" }, { time: "asc" }] })); });
  r.post("/events", async (q, s) => { s.status(201).json(await db.event.create({ data: { ...event.parse(q.body), userId: s.locals.userId } })); });
  r.delete("/events/:id", async (q, s) => { const x = await db.event.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } }); s.status(x.count ? 204 : 404).end(); });
  r.get("/logs/:date", async (q, s) => { s.json(await db.log.findMany({ where: { userId: s.locals.userId, date: date.parse(q.params.date) } })); });
  r.post("/logs", async (q, s) => { s.status(201).json(await db.log.create({ data: { ...log.parse(q.body), userId: s.locals.userId } })); });
  r.delete("/logs/:id", async (q, s) => { const x = await db.log.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } }); s.status(x.count ? 204 : 404).end(); });

  // checklists: subtasks belong to a task, milestones to a goal; ownership is checked through the parent
  for (const [path, table, parent, owner] of [["subtasks", db.subtask, db.task, "task"], ["milestones", db.milestone, db.goal, "goal"]] as const) {
    const items = table as any, parents = parent as any;
    const mine = (userId: string, itemId: string) => ({ id: id.parse(itemId), parent: { userId } });
    r.get(`/${path}/:parentId`, async (q, s) => { s.json(await items.findMany({ where: { parentId: id.parse(q.params.parentId), parent: { userId: s.locals.userId } } })); });
    r.post(`/${path}/:parentId`, async (q, s) => {
      const parentId = id.parse(q.params.parentId);
      if (!(await parents.count({ where: { id: parentId, userId: s.locals.userId } }))) return void s.status(404).json({ error: `That ${owner} no longer exists` });
      s.status(201).json(await items.create({ data: { parentId, title: text.parse(q.body.title) } }));
    });
    r.patch(`/${path}/:id`, async (q, s) => { const x = await items.updateMany({ where: mine(s.locals.userId, q.params.id), data: { done: z.boolean().parse(q.body.done) } }); s.status(x.count ? 204 : 404).end(); });
    r.delete(`/${path}/:id`, async (q, s) => { const x = await items.deleteMany({ where: mine(s.locals.userId, q.params.id) }); s.status(x.count ? 204 : 404).end(); });
  }

  r.get("/search", async (q, s) => {
    s.json(await db.dayLog.findMany({ where: { userId: s.locals.userId, journal: { contains: text.parse(q.query.q) } }, orderBy: { date: "desc" }, take: 20 }));
  });
  r.put("/books/:id/notes", async (q, s) => {
    const x = await db.book.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data: { notes: z.string().max(10000).parse(q.body.notes) } });
    s.status(x.count ? 204 : 404).end();
  });
  return r;
}
