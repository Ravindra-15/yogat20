// Yoga T20 — "Free N-Day Trial" CTA banner (N = admin's trial length)
import { Sparkles, Check } from "lucide-react";

export default function FreeTrialCTASection({ onStartTrial, days = 14 }) {
  const PERKS = ["No payment required", "Daily trial videos", `${days} day${days === 1 ? "" : "s"}, no strings`];
  return (
    <section className="py-10 sm:py-12 bg-white">
      <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* 🎨 same flat theme orange as the other landing cards (bg-orange-400) */}
        <div className="bg-orange-400 rounded-3xl px-6 sm:px-10 py-9 sm:py-11 text-center">
          <div className="inline-flex items-center gap-1.5 bg-white/20 text-white text-xs font-semibold px-3 py-1 rounded-full mb-4">
            <Sparkles size={13} />
            Limited Time
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-3">
            Try YogaT20 Free for {days} Day{days === 1 ? "" : "s"}
          </h2>
          <p className="text-sm sm:text-base text-white/90 mb-6 max-w-xl mx-auto">
            Daily yoga videos on your dashboard — no payment required to start.
          </p>

          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 mb-7">
            {PERKS.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-white/95">
                <Check size={14} strokeWidth={3} />
                {p}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={onStartTrial}
            className="inline-flex items-center justify-center px-7 py-3 rounded-full text-sm font-semibold text-orange-500 bg-white hover:bg-gray-50 transition-colors shadow-sm"
          >
            Start Your Free Trial
          </button>
        </div>
      </div>
    </section>
  );
}
