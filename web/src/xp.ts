// XP is worked out from saved records, so it needs no new table and cannot drift from them
export const LEVEL = 250;
export function growth(tasks: { done: boolean }[], habits: { logs: unknown[] }[], books: { current: number }[], goals: { progress: number }[]) {
  const parts = {
    Tasks: tasks.filter((t) => t.done).length * 10,
    Habits: habits.reduce((n, h) => n + h.logs.length, 0) * 5,
    Reading: books.reduce((n, b) => n + b.current, 0),
    Goals: goals.filter((g) => g.progress === 100).length * 100,
  };
  const xp = Object.values(parts).reduce((a, b) => a + b, 0);
  return { parts, xp, level: Math.floor(xp / LEVEL) + 1, into: xp % LEVEL };
}
