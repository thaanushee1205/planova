import express, { type Request, type Response, type NextFunction } from "express";
import cookies from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { z, ZodError } from "zod";
import { fileURLToPath } from "node:url";
import { life } from "./life.js";
import { manage } from "./manage.js";
import { ai } from "./ai.js";

const secret = process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET is not set");
const db = new PrismaClient();
const app = express();
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));
app.use(express.json({ limit: "100kb" }), cookies());

const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const cookie = { httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/api/auth" };

async function startSession(res: Response, user: { id: string; name: string }) {
  const token = randomBytes(32).toString("hex");
  const maxAge = 30 * 864e5;
  await db.session.create({ data: { tokenHash: hash(token), userId: user.id, expiresAt: new Date(Date.now() + maxAge) } });
  res.cookie("refresh", token, { ...cookie, maxAge });
  res.json({ name: user.name, access: jwt.sign({ sub: user.id }, secret!, { expiresIn: "15m" }) });
}

const creds = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(8).max(72) });
const limit = rateLimit({ windowMs: 15 * 60_000, limit: 20 });

app.post("/api/auth/register", limit, async (req, res) => {
  const { email, password, name } = creds.extend({ name: z.string().trim().min(1).max(60) }).parse(req.body);
  if (await db.user.findUnique({ where: { email } })) return void res.status(409).json({ error: "That email already has an account" });
  await startSession(res, await db.user.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12) } }));
});
app.post("/api/auth/login", limit, async (req, res) => {
  const { email, password } = creds.parse(req.body);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return void res.status(401).json({ error: "Wrong email or password" });
  await startSession(res, user);
});
app.post("/api/auth/refresh", async (req, res) => {
  const tokenHash = hash(req.cookies.refresh ?? "");
  const s = await db.session.findUnique({ where: { tokenHash }, include: { user: true } });
  // rotate: each refresh token works once
  const used = await db.session.deleteMany({ where: { tokenHash } });
  if (!s || !used.count || s.expiresAt < new Date()) {
    if (!req.cookies.refresh) return void res.json({ name: null, access: null });
    return void res.status(401).json({ error: "Signed out" });
  }
  await startSession(res, s.user);
});
app.post("/api/auth/logout", async (req, res) => {
  await db.session.deleteMany({ where: { tokenHash: hash(req.cookies.refresh ?? "") } });
  res.clearCookie("refresh", cookie).status(204).end();
});

app.use(["/api/tasks", "/api/me", "/api/projects", "/api/life"], (req, res, next) => {
  try {
    const t = jwt.verify(req.headers.authorization?.slice(7) ?? "", secret) as { sub: string };
    res.locals.userId = t.sub;
    next();
  } catch { res.status(401).json({ error: "Sign in again" }); }
});
const task = z.object({
  title: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  done: z.boolean().optional(),
  projectId: z.string().uuid().nullable().optional(),
});
// a task may only point at the signed-in user's own project
const owns = async (userId: string, id?: string | null) => !id || (await db.project.count({ where: { id, userId } })) > 0;
const project = z.object({ name: z.string().trim().min(1).max(80) });
app.get("/api/projects", async (_req, res) => {
  res.json(await db.project.findMany({ where: { userId: res.locals.userId }, orderBy: { name: "asc" }, select: { id: true, name: true } }));
});
app.post("/api/projects", async (req, res) => {
  res.status(201).json(await db.project.create({ data: { ...project.parse(req.body), userId: res.locals.userId }, select: { id: true, name: true } }));
});
app.delete("/api/projects/:id", async (req, res) => {
  const r = await db.project.deleteMany({ where: { id: z.string().uuid().parse(req.params.id), userId: res.locals.userId } });
  res.status(r.count ? 204 : 404).end();
});
const prefs = z.object({ name: z.string().trim().min(1).max(60), theme: z.enum(["system", "light", "dark"]), weekStart: z.union([z.literal(0), z.literal(1)]), clock: z.enum(["12", "24"]) }).partial();
const me = { name: true, theme: true, weekStart: true, clock: true } as const;
app.get("/api/me", async (_req, res) => {
  res.json(await db.user.findUniqueOrThrow({ where: { id: res.locals.userId }, select: me }));
});
app.patch("/api/me", async (req, res) => {
  res.json(await db.user.update({ where: { id: res.locals.userId }, data: prefs.parse(req.body), select: me }));
});
app.get("/api/tasks", async (_req, res) => {
  res.json(await db.task.findMany({ where: { userId: res.locals.userId }, orderBy: [{ date: "asc" }, { time: "asc" }, { createdAt: "asc" }] }));
});
app.post("/api/tasks", async (req, res) => {
  const data = task.parse(req.body);
  if (!(await owns(res.locals.userId, data.projectId))) return void res.status(404).json({ error: "Project not found" });
  res.status(201).json(await db.task.create({ data: { ...data, userId: res.locals.userId } }));
});
app.patch("/api/tasks/:id", async (req, res) => {
  const data = task.partial().parse(req.body);
  if (!(await owns(res.locals.userId, data.projectId))) return void res.status(404).json({ error: "Project not found" });
  const r = await db.task.updateMany({ where: { id: z.string().uuid().parse(req.params.id), userId: res.locals.userId }, data });
  res.status(r.count ? 204 : 404).end();
});
app.delete("/api/tasks/:id", async (req, res) => {
  const r = await db.task.deleteMany({ where: { id: z.string().uuid().parse(req.params.id), userId: res.locals.userId } });
  res.status(r.count ? 204 : 404).end();
});

app.use("/api/life", life(db), manage(db), ai());

// production: one process serves the built web app and the API
const dist = fileURLToPath(new URL("../../web/dist", import.meta.url));
app.use(express.static(dist));
app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile("index.html", { root: dist }));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) return void res.status(400).json({ error: `Check the ${err.issues[0].path.join(".")} field` });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
});
export { app, db };
