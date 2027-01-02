import { Router } from "express";
import type { PrismaClient, Prisma } from "@prisma/client";
import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.string().uuid();
const priority = z.enum(["NONE", "LOW", "MEDIUM", "HIGH", "URGENT"]);
const status = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
const task = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  notes: z.string().max(10000),
  date: date.nullable(),
  startDate: date.nullable(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  priority,
  status,
  done: z.boolean(),
  projectId: id.nullable(),
  tags: z.string().max(300),
  reminder: z.number().int().min(0).max(10080).nullable(),
  repeat: z.enum(["", "daily", "weekly", "monthly"]),
  area: z.enum(["", "work", "personal", "finance", "health", "home", "learning", "social"]),
  archived: z.boolean(),
}).partial();
type Input = z.infer<typeof task>;
const project = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(2000).optional(),
  color: z.enum(["sage", "lavender", "blush", "mist", "forest"]).optional(),
  deadline: date.nullable().optional(),
});
const withSubtasks = { subtasks: true } as const;

// "status" is the richer field; "done" is kept in step for older clients
function changes({ archived, done, status, ...rest }: Input) {
  const next = status ?? (done === undefined ? undefined : done ? "DONE" : "TODO");
  return {
    ...rest,
    ...(next && { status: next, done: next === "DONE" }),
    ...(archived !== undefined && { archivedAt: archived ? new Date() : null }),
  };
}

export function nextDate(from: string, repeat: string) {
  const [y, m, d] = from.split("-").map(Number);
  const next = repeat === "monthly"
    ? new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())))
    : new Date(Date.UTC(y, m - 1, d + (repeat === "weekly" ? 7 : 1)));
  return next.toISOString().slice(0, 10);
}

export function tasks(db: PrismaClient) {
  const r = Router();
  // a task may only point at the signed-in user's own project
  const owns = async (userId: string, projectId?: string | null) => !projectId || (await db.project.count({ where: { id: projectId, userId } })) > 0;

  // Completing a repeating task creates the next one and moves the repeat onto it,
  // so reopening and completing again cannot make duplicates.
  async function complete(userId: string, where: Prisma.TaskWhereInput) {
    await db.$transaction(async (tx) => {
      const open = await tx.task.findMany({ where: { AND: [where, { userId, done: false }] }, include: withSubtasks });
      for (const t of open) {
        await tx.task.update({ where: { id: t.id }, data: { done: true, status: "DONE", completedAt: new Date(), repeat: "" } });
        if (!t.repeat || !t.date) continue;
        const { id: _id, createdAt: _c, updatedAt: _u, subtasks, ...copy } = t;
        const due = nextDate(t.date, t.repeat);
        const shift = Date.parse(due) - Date.parse(t.date);
        await tx.task.create({
          data: {
            ...copy, date: due, status: "TODO", done: false, completedAt: null, archivedAt: null,
            startDate: t.startDate && new Date(Date.parse(t.startDate) + shift).toISOString().slice(0, 10),
            subtasks: { create: subtasks.map((s) => ({ title: s.title })) },
          },
        });
      }
    });
  }

  r.get("/projects", async (_q, s) => {
    s.json(await db.project.findMany({ where: { userId: s.locals.userId }, orderBy: { name: "asc" }, select: { id: true, name: true, description: true, color: true, deadline: true } }));
  });
  r.post("/projects", async (q, s) => {
    const { id: made, name, description, color, deadline } = await db.project.create({ data: { ...project.parse(q.body), userId: s.locals.userId } });
    s.status(201).json({ id: made, name, description, color, deadline });
  });
  r.patch("/projects/:id", async (q, s) => {
    const x = await db.project.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data: project.partial().parse(q.body) });
    s.status(x.count ? 204 : 404).end();
  });
  r.delete("/projects/:id", async (q, s) => {
    const x = await db.project.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    s.status(x.count ? 204 : 404).end();
  });

  r.get("/tasks", async (_q, s) => {
    s.json(await db.task.findMany({ where: { userId: s.locals.userId }, include: withSubtasks, orderBy: [{ date: "asc" }, { time: "asc" }, { createdAt: "asc" }] }));
  });
  r.post("/tasks", async (q, s) => {
    const input = task.required({ title: true }).parse(q.body);
    if (!(await owns(s.locals.userId, input.projectId))) return void s.status(404).json({ error: "Project not found" });
    const data = changes(input);
    s.status(201).json(await db.task.create({ data: { ...data, title: input.title, completedAt: data.done ? new Date() : null, userId: s.locals.userId }, include: withSubtasks }));
  });

  r.put("/tasks/order", async (q, s) => {
    const ids = z.array(id).max(500).parse(q.body.ids);
    await db.$transaction(ids.map((taskId, position) => db.task.updateMany({ where: { id: taskId, userId: s.locals.userId }, data: { position } })));
    s.status(204).end();
  });
  r.post("/tasks/bulk", async (q, s) => {
    const { ids, action, value } = z.object({ ids: z.array(id).min(1).max(500), action: z.enum(["complete", "reopen", "archive", "restore", "delete", "priority", "project"]), value: z.string().nullable().optional() }).parse(q.body);
    const userId: string = s.locals.userId;
    const where = { id: { in: ids }, userId };
    if (action === "complete") await complete(userId, { id: { in: ids } });
    else if (action === "delete") await db.task.deleteMany({ where });
    else if (action === "reopen") await db.task.updateMany({ where, data: { done: false, status: "TODO", completedAt: null } });
    else if (action === "priority") await db.task.updateMany({ where, data: { priority: priority.parse(value) } });
    else if (action === "project") {
      const projectId = id.nullable().parse(value || null);
      if (!(await owns(userId, projectId))) return void s.status(404).json({ error: "Project not found" });
      await db.task.updateMany({ where, data: { projectId } });
    } else await db.task.updateMany({ where, data: { archivedAt: action === "archive" ? new Date() : null } });
    s.status(204).end();
  });
  r.post("/tasks/:id/duplicate", async (q, s) => {
    const found = await db.task.findFirst({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, include: withSubtasks });
    if (!found) return void s.status(404).end();
    const { id: _id, createdAt: _c, updatedAt: _u, subtasks, ...copy } = found;
    s.status(201).json(await db.task.create({
      data: { ...copy, title: `${found.title} (copy)`.slice(0, 200), done: false, status: "TODO", completedAt: null, archivedAt: null, subtasks: { create: subtasks.map((x) => ({ title: x.title })) } },
      include: withSubtasks,
    }));
  });
  r.patch("/tasks/:id", async (q, s) => {
    const input = task.parse(q.body);
    const userId: string = s.locals.userId;
    if (!(await owns(userId, input.projectId))) return void s.status(404).json({ error: "Project not found" });
    const where = { id: id.parse(q.params.id), userId };
    const found = await db.task.findFirst({ where });
    if (!found) return void s.status(404).end();
    const { done, status: next, ...rest } = changes(input);
    const finishing = next === "DONE" && !found.done;
    await db.task.update({ where: { id: found.id }, data: { ...rest, ...(!finishing && next && { status: next, done, completedAt: done ? found.completedAt : null }) } });
    if (finishing) await complete(userId, { id: found.id });
    s.status(204).end();
  });
  r.delete("/tasks/:id", async (q, s) => {
    const x = await db.task.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    s.status(x.count ? 204 : 404).end();
  });
  return r;
}
