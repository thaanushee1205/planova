import { test } from "node:test";
import assert from "node:assert/strict";
import { clockTime, offsetFor, weekDays, streak, nextDate, totals, due, shouldAlert, phaseOf, defaultSchedule, yearProgress } from "../src/format";
test("12-hour clock handles midnight and noon", () => {
  assert.equal(clockTime("00:05", "12"), "12:05 AM");
  assert.equal(clockTime("12:00", "12"), "12:00 PM");
  assert.equal(clockTime(null, "24"), "");
});
test("Monday week start", () => {
  assert.equal(weekDays(1)[0], "Mon");
  assert.equal(offsetFor(0, 1), 6);
});
test("streak survives until today is over, and breaks on a gap", () => {
  assert.equal(streak(["2026-12-30", "2026-12-31"], "2027-01-01"), 2);
  assert.equal(streak(["2026-12-29", "2027-01-01"], "2027-01-01"), 1);
});
test("money totals stay within the month", () => {
  const rows = [{ kind: "income", amount: 1000, date: "2027-01-01" }, { kind: "expense", amount: 250, date: "2027-01-31" }, { kind: "expense", amount: 99, date: "2026-12-31" }];
  assert.deepEqual(totals(rows, "2027-01"), { income: 1000, expense: 250, left: 750 });
});
test("monthly repeat clamps to the last day", () => assert.equal(nextDate("2027-01-31", "monthly"), "2027-02-28"));
test("reminders wait for their time and skip stale alerts", () => {
  const now = new Date(2027, 0, 1, 10, 0);
  const at = (time: string | null) => ({ date: "2027-01-01", time });
  assert.equal(due([at("09:59"), at("10:01"), at(null)], now).length, 2);
  assert.equal(shouldAlert(at("08:00"), now), false);
});

import { addMonths, alertAt, formatDate, weekOf } from "../src/format";
test("week, month and date helpers", () => {
  assert.equal(weekOf("2027-01-01", 1)[0], "2026-12-28");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(formatDate("2027-01-02", "dmy"), "02/01/2027");
  assert.deepEqual(alertAt("2027-01-02", "00:05", 10), { date: "2027-01-01", time: "23:55" });
});
test("the day moves through four phases", () => {
  for (const [h, m, phase] of [[5, 29, "night"], [5, 30, "sunrise"], [7, 0, "day"], [17, 0, "sunset"], [19, 0, "night"]] as const) assert.equal(phaseOf(new Date(2027, 0, 1, h, m), defaultSchedule), phase);
});
test("year progress counts completed days", () => {
  assert.deepEqual(yearProgress("2027-01-02", 2027), { elapsed: 1, remaining: 364, percent: 0, quarter: 1 });
  assert.equal(yearProgress("2028-03-01", 2027).remaining, 0);
});
