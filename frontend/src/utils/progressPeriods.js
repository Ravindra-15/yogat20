// 🗓️ Progress report periods for the single-screen Weekly / Monthly navigator.
// Turns the report API's period groups into two flat lists the user steps
// through with ‹ › (client, 1 Jan):
//   months — one entry per plan period ("Month 1", "Month 2" …)
//   weeks  — every 7 days of the plan in order ("Week 1" = plan days 1–7 …);
//            week-priced plans use the API's own weeks
// Each entry: { key, kind, number, label, days, habitStats, isCurrent, range }
// The API only returns periods up to the current one, so nothing is "future".

const round1 = (n) => Math.round(n * 10) / 10;

const asDate = (key) => new Date(`${key}T00:00:00Z`);
const fmt = (key, opts) => asDate(key).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });

/** "15 Nov – 14 Dec" · "1 – 7 Dec" · "3 Dec" */
export const rangeLabel = (days = []) => {
  if (!days.length) return "";
  const a = days[0].date;
  const b = days[days.length - 1].date;
  if (a === b) return fmt(a, { day: "numeric", month: "short" });
  const sameMonth = fmt(a, { month: "short", year: "numeric" }) === fmt(b, { month: "short", year: "numeric" });
  return sameMonth
    ? `${fmt(a, { day: "numeric" })} – ${fmt(b, { day: "numeric", month: "short" })}`
    : `${fmt(a, { day: "numeric", month: "short" })} – ${fmt(b, { day: "numeric", month: "short" })}`;
};

/** per-tracker averages for any set of days — same rules as the server (1 decimal, 0 if nothing logged) */
export const statsFromDays = (days = [], habits = []) =>
  habits.map((h) => {
    const id = String(h.habitId);
    const vals = days.filter((d) => !d.isFuture).map((d) => d.values?.[id]).filter((v) => v != null && !Number.isNaN(Number(v)));
    const sum = vals.reduce((a, v) => a + Number(v), 0);
    return {
      habitId: h.habitId,
      trackerName: h.trackerName,
      unit: h.unit,
      colorHex: h.colorHex,
      avgValue: vals.length ? round1(sum / vals.length) : 0,
      totalValue: round1(sum),
      daysLogged: vals.length,
    };
  });

const hasToday = (days) => days.some((d) => d.isToday);

/** build { months, weeks } from the API groups (oldest first) */
export const buildPeriods = (groups = [], periodType = "month", habits = []) => {
  const list = Array.isArray(groups) ? groups : [];

  const months = list.map((g) => {
    const days = periodType === "week" ? (g.weeks || []).flatMap((w) => w.days || []) : g.days || [];
    return {
      key: `m${g.monthNumber}`,
      kind: "month",
      number: g.monthNumber,
      label: `Month ${g.monthNumber}`,
      days,
      habitStats: periodType === "month" && Array.isArray(g.habitStats) ? g.habitStats : statsFromDays(days, habits),
      isCurrent: !!g.isCurrent || hasToday(days),
      range: rangeLabel(days),
    };
  });

  let weeks;
  if (periodType === "week") {
    weeks = list.flatMap((g) =>
      (g.weeks || []).map((w) => ({
        key: `w${w.weekNumber}`,
        kind: "week",
        number: w.weekNumber,
        label: `Week ${w.weekNumber}`,
        days: w.days || [],
        habitStats: Array.isArray(w.habitStats) ? w.habitStats : statsFromDays(w.days || [], habits),
        isCurrent: !!w.isCurrent || hasToday(w.days || []),
        range: rangeLabel(w.days || []),
      }))
    );
  } else {
    const all = months.flatMap((m) => m.days);
    weeks = [];
    for (let i = 0; i < all.length; i += 7) {
      const days = all.slice(i, i + 7);
      const n = i / 7 + 1;
      weeks.push({
        key: `w${n}`,
        kind: "week",
        number: n,
        label: `Week ${n}`,
        days,
        habitStats: statsFromDays(days, habits),
        isCurrent: hasToday(days),
        range: rangeLabel(days),
      });
    }
  }
  return { months, weeks };
};

/** where to open: the current period, else the latest one with a past day, else the last */
export const currentIndex = (periods = []) => {
  if (!periods.length) return 0;
  const cur = periods.findIndex((p) => p.isCurrent);
  if (cur >= 0) return cur;
  for (let i = periods.length - 1; i >= 0; i--) if (periods[i].days.some((d) => !d.isFuture)) return i;
  return periods.length - 1;
};

/** index of the period containing this date key ("2026-12-14"), or -1 */
export const indexForDate = (periods = [], dateKey) =>
  dateKey ? periods.findIndex((p) => p.days.some((d) => d.date === dateKey)) : -1;

/** the date a period "points at" when switching view: today if inside it, else its last past day, else its first day */
export const anchorDate = (period) => {
  if (!period || !period.days.length) return null;
  return (
    period.days.find((d) => d.isToday)?.date ||
    [...period.days].reverse().find((d) => !d.isFuture)?.date ||
    period.days[0].date
  );
};

/** clamp an index into a list */
export const clampIndex = (i, len) => Math.max(0, Math.min(Math.max(0, len - 1), i));
