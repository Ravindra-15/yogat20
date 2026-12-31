/**
 * 🎁 Weekly "refer Yoga T20 to your friends" popup on the dashboard
 * (client, 31 Dec).
 *  - members with an active Yoga T20 plan only (the only ones who can refer)
 *  - at most once a week per member (saved in this browser)
 *  - closes by itself after 7 seconds (a bar shows the time left), or by the
 *    ✕ / Esc / tapping outside; "Refer now" opens the Refer & Earn page
 *  - waits until no other popup is open, so it never stacks on one
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gift, X } from "lucide-react";
import useCanRefer from "../../hooks/useCanRefer";
import { REFER_PROMO_AUTOCLOSE_MS, referPromoDue } from "../../utils/referPromo";

const userKey = () => {
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    const u = raw ? JSON.parse(raw) : null;
    return `referPromoAt_yogat20_${u?._id || u?.id || "me"}`;
  } catch {
    return "referPromoAt_yogat20_me";
  }
};

// any open dialog or full-screen overlay (the dashboard's birthday / plan-expiry popups are plain overlays)
const otherPopupOpen = () => !!document.querySelector('[role="dialog"], [aria-modal="true"], .fixed.inset-0');

export default function ReferPromoModal() {
  const navigate = useNavigate();
  const { loading, canRefer } = useCanRefer();
  const [open, setOpen] = useState(false);

  // 🗓️ due? → wait for a quiet moment (no other popup) → show and remember the day
  useEffect(() => {
    if (loading || !canRefer) return undefined;
    if (!referPromoDue(localStorage.getItem(userKey()))) return undefined;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 60) return clearInterval(timer); // give up after ~2 min of other popups
      if (otherPopupOpen()) return;
      clearInterval(timer);
      localStorage.setItem(userKey(), String(Date.now()));
      setOpen(true);
    }, 2000);
    return () => clearInterval(timer);
  }, [loading, canRefer]);

  // ⏱️ auto-close after 7 s; Esc closes too
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => setOpen(false), REFER_PROMO_AUTOCLOSE_MS);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[105] bg-black/40 flex items-center justify-center px-4" onClick={() => setOpen(false)}>
      <style>{`@keyframes referPromoBar { from { transform: scaleX(1); } to { transform: scaleX(0); } }`}</style>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="refer-promo-title"
        className="relative bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>
        <div className="px-7 pt-8 pb-6">
          <div className="w-14 h-14 rounded-full bg-orange-50 ring-8 ring-orange-50/60 flex items-center justify-center mx-auto mb-4">
            <Gift size={24} className="text-orange-500" />
          </div>
          <h2 id="refer-promo-title" className="text-xl font-bold text-gray-900 mb-2">
            Refer Yoga T20 to your friends
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed mb-5">
            Get <strong>30 free days</strong> of Yoga T20 for every friend who joins, and a <strong>free doctor consultation</strong> for every 3.
          </p>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/refer-and-earn");
            }}
            className="w-full py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors"
          >
            Refer now
          </button>
        </div>
        {/* time left before it closes by itself */}
        <div className="h-1 bg-orange-100" aria-hidden="true">
          <div
            className="h-full bg-orange-500 origin-left motion-reduce:hidden"
            style={{ animation: `referPromoBar ${REFER_PROMO_AUTOCLOSE_MS}ms linear forwards` }}
          />
        </div>
      </div>
    </div>
  );
}
