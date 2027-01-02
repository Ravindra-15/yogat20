/**
 * ⏰ Daily log reminder popup (client, 29 Dec)
 * "After 8 PM until the next day, if the user hasn't logged their progress,
 *  show a popup. Until they fill it in, don't let them close it."
 *
 *  - members with a paid Yoga T20 plan only (trial users can't log)
 *  - the SERVER decides which day is missing, in the user's timezone:
 *    from 8 PM → today; before 8 PM → yesterday (see dailyLogReminder.service)
 *  - no ✕, Esc and clicking outside do nothing; Save unlocks once every tracker
 *    has a value; a small "Sign out" link so nobody is stuck on a shared device
 *  - checks on sign-in, on page change, when the tab comes back, every 10 min
 *    and right at 8 PM; never on sign-in / payment / legal pages
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ClipboardList, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import useYogaBookingWindow from "../../hooks/useYogaBookingWindow";
import { getPendingLog, saveDayProgress, buildHabitIconSrc } from "../../services/habitProgressService";
import { rangeFor, parseValue, allFilled, toPayload, dayLabel } from "../../utils/dailyLogForm";
import { PROGRAM_ID } from "../../utils/programConfig";

const RECHECK_MS = 10 * 60 * 1000;
const SKIP = [
  /^\/(signup|login|verify-otp|forgot-password|reset-otp|reset-password)/,
  /^\/(privacy-policy|terms-of-use)/,
  /^\/profile-step-/,
  /^\/checkout/,
  /^\/booking\//,
  /^\/billing\/receipt/,
  /^\/body-profile/,
  /^\/programs\/[^/]+\/(tenure|checkout|paypal|success)/,
  /^\/admin/,
  /^\/doctor/,
];

// ms until the next 8 PM on this device (the server still decides what's due)
const msUntil8pm = () => {
  const now = new Date();
  const at = new Date(now);
  at.setHours(20, 0, 5, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at - now;
};

export default function DailyLogGate() {
  const { token, logout } = useAuth() || {};
  const { hasPlan } = useYogaBookingWindow(); // paid plan (not trial)
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null); // { date, evening, habits } while the popup is open
  // values belong to one day: a different day always starts with an empty form
  const [form, setForm] = useState({ date: null, values: {} });
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const skipHere = SKIP.some((re) => re.test(pathname));

  const check = useCallback(async () => {
    if (!token || !hasPlan || skipHere || busy.current) return;
    busy.current = true;
    try {
      const d = await getPendingLog(PROGRAM_ID);
      if (d?.required && Array.isArray(d.habits) && d.habits.length) {
        setPending((cur) => (cur?.date === d.date ? cur : { date: d.date, evening: !!d.evening, habits: d.habits }));
      } else {
        setPending(null);
      }
    } catch {
      // can't reach the server → never block the app over a reminder
    } finally {
      busy.current = false;
    }
  }, [token, hasPlan, skipHere]);

  // sign-in / plan known / page change → check; then every 10 min, on tab focus, and at 8 PM
  useEffect(() => {
    if (!token || !hasPlan) return undefined;
    const first = setTimeout(check, 800);
    const every = setInterval(check, RECHECK_MS);
    const at8 = setTimeout(check, msUntil8pm());
    const onFocus = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      clearTimeout(at8);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [token, hasPlan, pathname, check]);

  // 🔒 while open: page can't scroll, Esc does nothing
  const open = !!pending && !skipHere && !!token;
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const blockEsc = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEsc, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", blockEsc, true);
    };
  }, [open]);

  if (!open) return null;

  const habits = pending.habits;
  const values = form.date === pending.date ? form.values : {};
  const ready = allFilled(habits, values);
  const setVal = (id, v) =>
    setForm((cur) => ({ date: pending.date, values: { ...(cur.date === pending.date ? cur.values : {}), [id]: v } }));

  const save = async () => {
    if (!ready || saving) return;
    setSaving(true);
    try {
      await saveDayProgress({ programId: PROGRAM_ID, date: pending.date, values: toPayload(habits, values) });
      toast.success(pending.evening ? "Today's progress saved. Well done!" : "Yesterday's progress saved. Thank you!");
      setPending(null);
      window.dispatchEvent(new CustomEvent("yogat20:progress-saved", { detail: { date: pending.date } }));
    } catch (err) {
      const code = err?.response?.data?.code;
      const msg = err?.response?.data?.message;
      if (code === "TRIAL_LOCKED") {
        setPending(null); // plan ended while the popup was open
      } else if (err?.response?.status === 400) {
        toast.error(msg || "Please check your values.");
        check(); // e.g. midnight passed — ask for the right day
      } else {
        toast.error(msg || "Couldn't save. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const signOut = () => {
    setPending(null);
    logout?.();
    navigate("/", { replace: true });
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/60 flex items-center justify-center px-4 py-6 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-log-title"
        aria-describedby="daily-log-desc"
        className="relative bg-white rounded-3xl w-full max-w-lg shadow-2xl my-auto"
      >
        <div className="px-6 sm:px-7 pt-7 pb-4 border-b border-gray-100">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center mb-3">
            <ClipboardList size={22} className="text-orange-500" />
          </div>
          <h2 id="daily-log-title" className="text-xl font-bold text-gray-900">
            {pending.evening ? "Log today's progress" : "Log yesterday's progress"}
          </h2>
          <p id="daily-log-desc" className="text-sm text-gray-600 mt-1">
            {dayLabel(pending.date)} · Fill in every tracker to continue. It takes less than a minute.
          </p>
        </div>

        <form
          className="px-6 sm:px-7 py-5 space-y-4 max-h-[60vh] overflow-y-auto"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {habits.map((h) => {
            const id = String(h._id);
            const r = rangeFor(h);
            const raw = values[id];
            const v = parseValue(raw);
            const sliderVal = v === null ? r.min : Math.min(Math.max(v, r.min), r.max);
            return (
              <div key={id} className="rounded-2xl border border-gray-100 px-4 py-3">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label htmlFor={`log-${id}`} className="flex items-center gap-2 min-w-0 text-sm font-semibold text-gray-800">
                    {h.iconUrl ? (
                      <img src={buildHabitIconSrc(h.iconUrl)} alt="" className="w-6 h-6 object-contain shrink-0" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: h.colorHex || "#F97316" }} />
                    )}
                    <span className="truncate">{h.trackerName}</span>
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      id={`log-${id}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={r.step}
                      value={raw ?? ""}
                      placeholder="—"
                      onChange={(e) => setVal(id, e.target.value)}
                      aria-invalid={raw !== undefined && raw !== "" && v === null}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-gray-200 text-right text-sm font-semibold text-gray-900 focus:outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400"
                    />
                    <span className="text-xs text-gray-500 max-w-[70px] truncate" title={h.unit}>{h.unit}</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={r.min}
                  max={r.max}
                  step={r.step}
                  value={sliderVal}
                  onChange={(e) => setVal(id, e.target.value)}
                  aria-label={`${h.trackerName} slider`}
                  className={`w-full accent-orange-500 ${v === null ? "opacity-50" : ""}`}
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                  <span>{r.min}</span>
                  {r.goal != null && <span>Goal {r.goal}</span>}
                  <span>{r.max}</span>
                </div>
              </div>
            );
          })}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>

        <div className="px-6 sm:px-7 pb-6 pt-2">
          <button
            type="button"
            onClick={save}
            disabled={!ready || saving}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {ready ? "Save progress" : "Fill in every tracker to save"}
          </button>
          <button type="button" onClick={signOut} className="w-full mt-2 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600">
            Not you? Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
