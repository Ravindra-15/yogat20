// ⏰ Daily log popup helpers (client, 29 Dec): slider range per tracker and
// "is every tracker filled?" — kept pure so they can be tested.

/** slider range + step for a tracker, from the admin's min / max / goal */
export const rangeFor = (h) => {
  const goal = h?.averageGoal != null && Number.isFinite(Number(h.averageGoal)) ? Number(h.averageGoal) : null;
  let min = h?.minThreshold != null && Number.isFinite(Number(h.minThreshold)) ? Number(h.minThreshold) : 0;
  let max = h?.maxThreshold != null && Number.isFinite(Number(h.maxThreshold)) ? Number(h.maxThreshold) : goal != null ? Math.max(goal * 2, 1) : 10;
  if (goal != null && goal < min) min = Math.min(min, goal); // odd admin settings: keep the goal reachable
  if (goal != null && goal > max) max = goal;
  if (max <= min) max = min + 1;
  const span = max - min;
  const step = span <= 2 ? 0.01 : span <= 12 ? 0.1 : span <= 200 ? 1 : 10;
  return { min: Math.max(0, min), max, step, goal };
};

/** a typed value → number, or null if empty / invalid / negative */
export const parseValue = (raw) => {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** every tracker has a valid value? */
export const allFilled = (habits = [], values = {}) =>
  habits.length > 0 && habits.every((h) => parseValue(values[String(h._id)]) !== null);

/** body for POST /customer/habit-progress/day */
export const toPayload = (habits = [], values = {}) =>
  habits.map((h) => ({ habitId: String(h._id), value: parseValue(values[String(h._id)]) }));

/** "Thursday, 1 January" for a YYYY-MM-DD key (read as a calendar date) */
export const dayLabel = (key) =>
  key ? new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "";
