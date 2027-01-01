import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";

const ask = z.object({ mode: z.enum(["plan", "draft"]), text: z.string().trim().min(1).max(4000), today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const proposal = z.object({ tasks: z.array(z.object({
  title: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
})).max(15) });

// sends only the text the user typed and today's date; never writes to the database
export function ai() {
  const r = Router();
  r.post("/ai", rateLimit({ windowMs: 60_000, limit: 10 }), async (q, s) => {
    const { mode, text, today } = ask.parse(q.body);
    const key = process.env.OPENAI_API_KEY;
    if (!key) return void s.status(503).json({ error: "Add OPENAI_API_KEY to server/.env to use the assistant" });
    const system = mode === "plan"
      ? `Today is ${today}. Turn the user's note into a realistic plan. Reply with JSON: {"tasks":[{"title","date":"YYYY-MM-DD" or null,"time":"HH:mm" or null,"priority":"LOW"|"MEDIUM"|"HIGH"}]}. Do not overlap times.`
      : "You help with captions, scripts, content ideas, journal prompts, habits, project plans and summaries. Use only what the user gives you. Reply in plain text.";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-5.6-terra", messages: [{ role: "system", content: system }, { role: "user", content: text }], ...(mode === "plan" && { response_format: { type: "json_object" } }) }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) { console.error("OpenAI", res.status, await res.text()); return void s.status(502).json({ error: `OpenAI refused the request (${res.status}). See the server log.` }); }
    const content: string = ((await res.json()) as any).choices?.[0]?.message?.content ?? "";
    if (mode === "draft") return void s.json({ text: content });
    let parsed;
    try { parsed = proposal.parse(JSON.parse(content)); }
    catch { return void s.status(502).json({ error: "The assistant's plan was unreadable. Try again." }); }
    s.json(parsed);
  });
  return r;
}
