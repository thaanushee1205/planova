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
import { tasks } from "./tasks.js";
import { account } from "./account.js";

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
app.use("/api", account(db), tasks(db));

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
