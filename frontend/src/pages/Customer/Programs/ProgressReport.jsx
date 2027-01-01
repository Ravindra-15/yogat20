/**
 * ============================================
 * CUSTOMER MODULE — Progress Report Page
 * ============================================
 * The user's habit history across the whole plan, on ONE screen (client, 1 Jan):
 *  - Weekly / Monthly switch
 *  - a period bar:  ‹ Previous · Week 6 (Current) · 13 – 19 Dec · Next ›
 *    steps through every week or month of the plan with a smooth slide;
 *    phones can also swipe; dots (or "Week 6 of 12") show the position;
 *    "Back to current" jumps home
 *  - top cards: averages for the period on screen
 *  - Weekly → 7-day bar chart (tap a day for details);
 *    Monthly → the whole month in one chart + a day-by-day table
 *  - switching Weekly ↔ Monthly keeps you in the same part of the plan
 *  - month-priced plans (yogat20) step through 30-day months and the plan's
 *    7-day weeks; week-priced plans use the API's own weeks
 *
 * ✅ COPY-PASTE SAFE: programId comes from the URL.
 * Route: /programs/:id/progress-report
 * ============================================
 */

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";

import CustomerNavbar from "../../../components/customer/layout/CustomerNavbar";
import CustomerFooter from "../../../components/customer/layout/CustomerFooter";
import { getProgressReport } from "../../../services/habitProgressService";
import DayBarChart from "./components/DayBarChart";
import MonthOverview from "./components/MonthOverview";
import useTrialLockRedirect from "../../../hooks/useTrialLockRedirect";
import { buildPeriods, currentIndex, indexForDate, anchorDate, clampIndex } from "../../../utils/progressPeriods";

// 🎨 Program theme colour for the chart (tabs, selected day, today)
const CHART_ACCENT = "#F97316";
const MAX_DOTS = 12; // more periods than this → "Week 6 of 20" instead of dots
const SWIPE_PX = 60;

// 📊 A row of "Avg {tracker}" cards — the summary for the period on screen
const HabitStatsGrid = ({ stats }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
    {stats.map((h) => (
      <div
        key={h.habitId}
        className="bg-white rounded-2xl border border-[#E7EAF3] shadow-[0_1px_3px_rgba(16,24,40,0.04)] px-4 py-4 text-center"
      >
        <p className="text-xs text-[#9CA3AF] font-medium mb-1.5">Avg {h.trackerName}</p>
        <p className="text-xl sm:text-2xl font-bold" style={{ color: h.colorHex || "#1F2937" }}>
          {h.avgValue} <span className="text-sm font-semibold text-[#6B7280]">{h.unit}</span>
        </p>
        <p className="text-[11px] text-[#9CA3AF] mt-1">
          {h.daysLogged} {h.daysLogged === 1 ? "day" : "days"} logged
        </p>
      </div>
    ))}
  </div>
);

// 🔁 slide: the new period comes in from the side you're heading to
const slide = {
  enter: (dir) => ({ x: dir === 0 ? 0 : dir > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir === 0 ? 0 : dir > 0 ? -48 : 48, opacity: 0 }),
};

// 📊 The report itself (cards + navigator + chart). Used by the full page below
// and inline on the program dashboard ("View Past Logs"). refreshKey reloads it.
export function ProgressReportBody({ id, refreshKey = 0 }) {
  const [habits, setHabits] = useState([]);
  const [groups, setGroups] = useState([]);
  const [periodType, setPeriodType] = useState("month"); // plan pricing: "month" | "week"
  // loading = the latest request (program + refreshKey) hasn't finished yet
  const requestKey = `${id}:${refreshKey}`;
  const [loadedKey, setLoadedKey] = useState(null);
  const loading = loadedKey !== requestKey;
  const [view, setView] = useState("month"); // what's on screen: "week" | "month"
  const [monthIdx, setMonthIdx] = useState(0);
  const [weekIdx, setWeekIdx] = useState(0);
  const [dir, setDir] = useState(0); // -1 previous, +1 next, 0 no slide
  const [chartTab, setChartTab] = useState("overall"); // kept while moving between periods
  const reduceMotion = useReducedMotion();
  const touch = useRef(null);

  const { months, weeks } = useMemo(() => buildPeriods(groups, periodType, habits), [groups, periodType, habits]);

  // 📥 Load the progress report — opens on the current month and current week.
  // A reply that arrives after the user moved on (new program / refresh) is ignored.
  useEffect(() => {
    let alive = true;
    const key = requestKey;
    getProgressReport(id)
      .then((data) => {
        if (!alive) return;
        const hs = data.habits || [];
        const gs = data.months || [];
        const pt = data.periodType || "month";
        const built = buildPeriods(gs, pt, hs);
        setHabits(hs);
        setGroups(gs);
        setPeriodType(pt);
        setMonthIdx(currentIndex(built.months));
        setWeekIdx(currentIndex(built.weeks));
        setDir(0);
      })
      .catch((err) => {
        if (!alive) return;
        toast.error(err?.response?.data?.message || "Failed to load progress report");
        setHabits([]);
        setGroups([]);
      })
      .finally(() => alive && setLoadedKey(key));
    return () => {
      alive = false;
    };
  }, [id, requestKey]);

  const list = view === "week" ? weeks : months;
  const idx = clampIndex(view === "week" ? weekIdx : monthIdx, list.length);
  const period = list[idx] || null;
  const homeIdx = currentIndex(list);
  const canPrev = idx > 0;
  const canNext = idx < list.length - 1;

  // ‹ › — one step at a time, sliding in the direction of travel
  const goTo = (next) => {
    const target = clampIndex(next, list.length);
    if (target === idx) return;
    setDir(target > idx ? 1 : -1);
    (view === "week" ? setWeekIdx : setMonthIdx)(target);
  };

  // Weekly ↔ Monthly: stay in the same part of the plan
  const switchView = (to) => {
    if (to === view) return;
    const date = anchorDate(period);
    const other = to === "week" ? weeks : months;
    const found = indexForDate(other, date);
    const target = found >= 0 ? found : currentIndex(other);
    (to === "week" ? setWeekIdx : setMonthIdx)(target);
    setDir(0);
    setView(to);
  };

  // 👆 phone swipe on the chart (ignored inside the scrollable table)
  const onTouchStart = (e) => {
    if (e.target.closest?.("[data-no-swipe]")) return (touch.current = null);
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    goTo(dx < 0 ? idx + 1 : idx - 1); // swipe left → next, right → previous
  };

  // ⌨️ ← / → keys while the period bar is focused
  const onNavKey = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(idx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(idx + 1);
    }
  };

  const unit = view === "week" ? "week" : "month";
  const topStats = period?.habitStats?.length ? period.habitStats : [];
  const navBtn =
    "inline-flex items-center justify-center gap-1 h-10 min-w-10 px-2.5 sm:px-3.5 rounded-xl border border-[#F3D9C7] bg-white text-sm font-semibold text-[#374151] transition-colors hover:border-orange-300 hover:text-orange-600 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-[#F3D9C7] disabled:hover:text-[#374151] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400";

  if (loading) {
    return (
      <div className="bg-white rounded-[24px] border border-[#E7EAF3] py-16 text-center">
        <p className="text-sm text-[#9CA3AF]">Loading your report...</p>
      </div>
    );
  }

  return (
    <>
      {/* 📊 TOP CARDS — averages for the period on screen */}
      {topStats.length > 0 && (
        <div className="mb-6" aria-live="polite">
          <HabitStatsGrid stats={topStats} />
        </div>
      )}

      <div className="bg-[#FFF4ED] rounded-[24px] p-4 sm:p-6">
        {/* header: title + Weekly / Monthly */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base sm:text-lg font-bold text-[#1F2937]">Your Progress</h2>
          {months.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-white/70 rounded-xl" role="tablist" aria-label="Show progress by">
              {[
                { key: "week", label: "Weekly" },
                { key: "month", label: "Monthly" },
              ].map((v) => (
                <button
                  key={v.key}
                  type="button"
                  role="tab"
                  aria-selected={view === v.key}
                  onClick={() => switchView(v.key)}
                  className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                    view === v.key ? "bg-orange-500 text-white shadow-sm" : "text-[#6B7280] hover:text-[#1F2937]"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {months.length === 0 || !period ? (
          <div className="bg-white rounded-2xl py-12 text-center">
            <p className="text-sm text-[#6B7280]">No progress data yet.</p>
            <p className="text-xs text-[#9CA3AF] mt-1">Start logging from the My Health page.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl overflow-hidden">
            {/* 🧭 PERIOD BAR — ‹ Previous · Week 6 (Current) · dates · Next › */}
            <div className="px-3 sm:px-5 pt-4 pb-3 border-b border-[#F3F4F6]" onKeyDown={onNavKey}>
              <div className="flex items-center justify-between gap-2">
                <button type="button" className={navBtn} onClick={() => goTo(idx - 1)} disabled={!canPrev} aria-label={`Previous ${unit}`} title={`Previous ${unit}`}>
                  <ChevronLeft size={18} />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                <div className="min-w-0 text-center" aria-live="polite" aria-atomic="true">
                  <p className="text-sm sm:text-base font-bold text-[#1F2937] flex items-center justify-center gap-2">
                    {period.label}
                    {period.isCurrent && (
                      <span className="text-[10px] font-bold uppercase tracking-wide text-white bg-orange-500 px-2 py-0.5 rounded-full">Current</span>
                    )}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#6B7280] mt-0.5">{period.range}</p>
                </div>

                <button type="button" className={navBtn} onClick={() => goTo(idx + 1)} disabled={!canNext} aria-label={`Next ${unit}`} title={`Next ${unit}`}>
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* position: dots (tap to jump) or "Week 6 of 20"; back to current */}
              <div className="flex items-center justify-center gap-3 mt-3 min-h-[20px]">
                {list.length > 1 && list.length <= MAX_DOTS ? (
                  <div className="flex items-center gap-1.5" aria-label={`${period.label} of ${list.length}`}>
                    {list.map((p, i) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => goTo(i)}
                        aria-label={`Go to ${p.label}`}
                        aria-current={i === idx ? "true" : undefined}
                        className="h-2 rounded-full transition-all duration-300"
                        style={{ width: i === idx ? 18 : 8, backgroundColor: i === idx ? CHART_ACCENT : p.isCurrent ? "#FDBA74" : "#E5E7EB" }}
                      />
                    ))}
                  </div>
                ) : list.length > MAX_DOTS ? (
                  <span className="text-[11px] font-medium text-[#9CA3AF]">
                    {period.label} of {list.length}
                  </span>
                ) : null}
                {idx !== homeIdx && (
                  <button type="button" onClick={() => goTo(homeIdx)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline">
                    <RotateCcw size={11} />
                    Back to current
                  </button>
                )}
              </div>
            </div>

            {/* 📈 the period's chart — slides in; phones can swipe */}
            <div className="relative overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.div
                  key={`${view}-${period.key}`}
                  custom={dir}
                  variants={slide}
                  initial={reduceMotion ? false : "enter"}
                  animate="center"
                  exit={reduceMotion ? undefined : "exit"}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="px-4 sm:px-5 pt-4"
                >
                  {view === "week" ? (
                    <DayBarChart days={period.days} habits={habits} tab={chartTab} onTab={setChartTab} accent={CHART_ACCENT} />
                  ) : (
                    <MonthOverview days={period.days} habits={habits} tab={chartTab} onTab={setChartTab} accent={CHART_ACCENT} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default function ProgressReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  useTrialLockRedirect(id, "pastLogs"); // 🔒 trial → dashboard "buy a plan" screen

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex flex-col">
      <CustomerNavbar />

      <main className="flex-1">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* 🔙 Header */}
          <div className="flex items-center gap-3 mb-1">
            <button
              onClick={() => navigate(`/programs/${id}/add-progress`)}
              className="text-[#6B7280] hover:text-[#5B4FF7] transition-colors"
              aria-label="Back"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2937]">Your Progress Report</h1>
          </div>
          <p className="text-[#9CA3AF] text-sm mb-6 sm:ml-9">Track your consistency over time.</p>

          <ProgressReportBody id={id} />
        </div>
      </main>

      <CustomerFooter />
    </div>
  );
}
