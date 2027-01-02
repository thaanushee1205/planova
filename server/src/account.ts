import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";

const prefs = z.object({
  name: z.string().trim().min(1).max(60),
  theme: z.enum(["system", "light", "dark"]),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  clock: z.enum(["12", "24"]),
  dateFormat: z.enum(["medium", "dmy", "mdy", "iso"]),
  reminders: z.boolean(),
}).partial();
const me = { name: true, email: true, theme: true, weekStart: true, clock: true, dateFormat: true, reminders: true } as const;

export function account(db: PrismaClient) {
  const r = Router();
  const limit = rateLimit({ windowMs: 15 * 60_000, limit: 20 });
  r.get("/me", async (_q, s) => { s.json(await db.user.findUniqueOrThrow({ where: { id: s.locals.userId }, select: me })); });
  r.patch("/me", async (q, s) => { s.json(await db.user.update({ where: { id: s.locals.userId }, data: prefs.parse(q.body), select: me })); });

  // changing the password signs out every other device
  r.post("/me/password", limit, async (q, s) => {
    const { current, next } = z.object({ current: z.string().min(1).max(72), next: z.string().min(8).max(72) }).parse(q.body);
    const user = await db.user.findUniqueOrThrow({ where: { id: s.locals.userId } });
    // 400, not 401: a wrong password here must not look like an expired session
    if (!(await bcrypt.compare(current, user.passwordHash))) return void s.status(400).json({ error: "Your current password is wrong" });
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
    // the refresh cookie is scoped to /api/auth, so every session ends and this device signs in again
    await db.session.deleteMany({ where: { userId: user.id } });
    s.status(204).end();
  });

  r.get("/me/export", async (_q, s) => {
    const userId: string = s.locals.userId;
    const where = { userId };
    const [profile, tasks, projects, goals, habits, days, books, events, records, logs, notes, documents] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: me }),
      db.task.findMany({ where, include: { subtasks: true } }),
      db.project.findMany({ where }),
      db.goal.findMany({ where, include: { milestones: true } }),
      db.habit.findMany({ where, include: { logs: true } }),
      db.dayLog.findMany({ where }),
      db.book.findMany({ where }),
      db.event.findMany({ where }),
      db.record.findMany({ where }),
      db.log.findMany({ where }),
      db.note.findMany({ where }),
      db.document.findMany({ where, select: { id: true, name: true, expires: true } }),
    ]);
    s.attachment("planova-export.json").json({ exportedAt: new Date().toISOString(), profile, tasks, projects, goals, habits, days, books, events, records, logs, notes, documents });
  });
  return r;
}
