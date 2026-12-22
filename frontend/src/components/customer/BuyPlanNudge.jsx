/**
 * 🛒 Yoga T20 only — "buy a plan" popup for members who signed in but have
 * NO plan (no paid plan and no free trial running).
 *  - shows at most once every 2 hours per user (NUDGE_EVERY_MS), and again by
 *    itself if they stay on the site that long
 *  - keeps it short: no prices, no plan contents, no feature details
 *  - never on sign-in / onboarding / payment / legal pages, admin or doctor
 *  - trial users don't get it: their dashboard already has its own upgrade screens
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { hasActiveProgramSubscription } from "../../utils/subscriptionCheck";
import { getSubscriptionRedirect } from "../../utils/subscriptionGuard";
import { PROGRAM_ID } from "../../utils/programConfig";

export const NUDGE_EVERY_MS = 2 * 60 * 60 * 1000; // 2 hours

// pages where a popup would get in the way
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

const storedUserId = () => {
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    const u = raw ? JSON.parse(raw) : null;
    return u?._id || u?.id || "me";
  } catch {
    return "me";
  }
};
const keyFor = () => `buyPlanNudgeAt_${PROGRAM_ID}_${storedUserId()}`;
const lastShown = () => Number(localStorage.getItem(keyFor())) || 0;

export default function BuyPlanNudge() {
  const { token } = useAuth() || {};
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const checking = useRef(false);

  const skipHere = SKIP.some((re) => re.test(pathname));

  // due? → ask the server fresh (they may have just bought) → show
  const tryShow = useCallback(async () => {
    if (!token || skipHere || open || checking.current) return;
    if (Date.now() - lastShown() < NUDGE_EVERY_MS) return;
    // arriving to apply for the free trial, or another popup already open → not now
    if (window.location.search.includes("openTrial=1")) return;
    if (document.querySelector('[role="dialog"], [aria-modal="true"], .fixed.inset-0')) return;
    // still in sign-up onboarding (profile steps not finished) → not yet
    if (getSubscriptionRedirect("/") !== null) return;
    checking.current = true;
    try {
      const subscribed = await hasActiveProgramSubscription(); // paid OR trial
      if (subscribed) return;
      localStorage.setItem(keyFor(), String(Date.now()));
      setOpen(true);
    } finally {
      checking.current = false;
    }
  }, [token, skipHere, open]);

  // check on sign-in and on every page change; then wake up when the next one is due
  useEffect(() => {
    clearTimeout(timer.current);
    if (!token || skipHere) return undefined;
    const t = setTimeout(tryShow, 1500); // let the page settle first
    const wait = Math.max(NUDGE_EVERY_MS - (Date.now() - lastShown()), 0) + 1000;
    timer.current = setTimeout(tryShow, Math.min(wait, 2 ** 31 - 1));
    return () => {
      clearTimeout(t);
      clearTimeout(timer.current);
    };
  }, [token, pathname, skipHere, tryShow]);

  // signed out / moved to a skipped page → close
  useEffect(() => {
    if (!token || skipHere) setOpen(false);
  }, [token, skipHere]);

  if (!open) return null;

  const close = () => setOpen(false);
  const viewPlans = () => {
    setOpen(false);
    navigate(`/programs/${PROGRAM_ID}/tenure`, { state: { canGoBack: true } });
  };

  return (
    <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center px-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-plan-nudge-title"
        className="relative bg-white rounded-3xl w-full max-w-sm p-7 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={close} aria-label="Close" className="absolute top-5 right-5 text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>

        <div className="w-14 h-14 rounded-full bg-orange-50 ring-8 ring-orange-50/60 flex items-center justify-center mx-auto mb-4">
          <Sparkles size={24} className="text-orange-500" />
        </div>

        <h2 id="buy-plan-nudge-title" className="text-xl font-bold text-gray-900 mb-2">
          Start your Yoga T20 journey
        </h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-6">
          Choose a plan to unlock your daily yoga sessions, habit tracking and doctor consultations.
        </p>

        <button
          type="button"
          onClick={viewPlans}
          className="w-full py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors"
        >
          View Plans
        </button>
        <button type="button" onClick={close} className="w-full mt-2 py-2.5 rounded-full text-sm font-medium text-gray-500 hover:text-gray-700">
          Maybe later
        </button>
      </div>
    </div>
  );
}
