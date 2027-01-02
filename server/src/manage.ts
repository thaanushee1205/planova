import express, { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.string().uuid();
const kind = z.enum(["income", "expense", "bill", "job", "invoice", "chore", "trip", "content", "snippet", "meal", "workout", "grocery", "routine", "budget", "jar"]);
const record = z.object({ kind, title: z.string().trim().min(1).max(200), date: date.nullable().optional(), amount: z.number().int().min(0).max(2_000_000_000).nullable().optional(), status: z.string().max(40).optional(), details: z.string().max(20000).optional() });
const listed = { id: true, name: true, expires: true } as const;

export function manage(db: PrismaClient) {
  const r = Router();
  r.get("/records/:kind", async (q, s) => { s.json(await db.record.findMany({ where: { userId: s.locals.userId, kind: kind.parse(q.params.kind) }, orderBy: { date: "desc" } })); });
  r.post("/records", async (q, s) => { s.status(201).json(await db.record.create({ data: { ...record.parse(q.body), userId: s.locals.userId } })); });
  r.patch("/records/:id", async (q, s) => {
    const x = await db.record.updateMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId }, data: record.omit({ kind: true }).partial().parse(q.body) });
    s.status(x.count ? 204 : 404).end();
  });
  r.delete("/records/:id", async (q, s) => { const x = await db.record.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } }); s.status(x.count ? 204 : 404).end(); });

  r.get("/documents", async (_q, s) => { s.json(await db.document.findMany({ where: { userId: s.locals.userId }, select: listed, orderBy: { name: "asc" } })); });
  r.post("/documents", express.raw({ type: "application/octet-stream", limit: "5mb" }), async (q, s) => {
    const meta = z.object({ name: z.string().trim().min(1).max(200), expires: date.optional() }).parse(q.query);
    if (!Buffer.isBuffer(q.body) || !q.body.length) return void s.status(400).json({ error: "Choose a file" });
    s.status(201).json(await db.document.create({ data: { ...meta, data: new Uint8Array(q.body), userId: s.locals.userId }, select: listed }));
  });
  r.get("/documents/:id/file", async (q, s) => {
    const doc = await db.document.findFirst({ where: { id: id.parse(q.params.id), userId: s.locals.userId } });
    if (!doc) return void s.status(404).end();
    s.attachment(doc.name).type("application/octet-stream").set("X-Content-Type-Options", "nosniff").send(Buffer.from(doc.data));
  });
  r.delete("/documents/:id", async (q, s) => { const x = await db.document.deleteMany({ where: { id: id.parse(q.params.id), userId: s.locals.userId } }); s.status(x.count ? 204 : 404).end(); });
  // body-size errors from the upload parser
  r.use((err: any, _q: express.Request, s: express.Response, next: express.NextFunction) => (err?.type === "entity.too.large" ? void s.status(413).json({ error: "That is too large" }) : next(err)));
  return r;
}
