// Yoga T20 - Refer and Earn Section
// Landing page + dashboard (embedded). "Learn More" opens the Refer & Earn
// page only for members with an active Yoga T20 plan; everyone else gets the
// "purchase a plan" message (client, 31 Dec). On the dashboard, members also
// see 3 progress cards at the top left (pass `progress`).

import { Send, Trophy, Users, UserPlus, BadgeCheck, Gift } from "lucide-react";
import { useNavigate } from "react-router-dom";
import useCanRefer from "../../../../hooks/useCanRefer";
import { notifyReferNeedsPlan } from "../../../../utils/referAccess";

function StepCircle({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-full bg-gray-900 flex items-center justify-center shadow-md mb-4 relative z-10">
        <Icon size={20} className="text-white" />
      </div>
      <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
        {title}
        <br />
        {subtitle}
      </p>
    </div>
  );
}

// 📊 compact progress card (dashboard)
function MiniStat({ icon: Icon, label, value, hint, accent = false }) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 min-w-0 flex items-center gap-3 ${
        accent ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-gray-100 text-gray-900"
      }`}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accent ? "bg-white/20" : "bg-orange-50"}`}>
        <Icon size={17} className={accent ? "text-white" : "text-orange-500"} />
      </div>
      <div className="min-w-0">
        <p className="text-lg font-bold leading-tight">{value}</p>
        <p className={`text-[11px] font-medium leading-snug ${accent ? "text-white/90" : "text-gray-500"}`}>{label}</p>
        {hint && <p className={`text-[10px] leading-snug ${accent ? "text-white/80" : "text-gray-400"}`}>{hint}</p>}
      </div>
    </div>
  );
}

// embedded → used inside the program dashboard (no landing-page padding / container)
export default function ReferAndEarnSection({ embedded = false, progress = null }) {
  const Heading = embedded ? "h2" : "h1";
  const navigate = useNavigate();
  const { loading, canRefer } = useCanRefer();

  // 🔒 members → refer page; visitors / no plan / free trial → message only.
  // While the plan check is still loading, the page's own guard decides.
  const handleLearnMore = () => {
    if (canRefer || loading) navigate("/refer-and-earn");
    else notifyReferNeedsPlan();
  };

  const p = progress;
  const days = Number(p?.freeDaysEarned) || 0;
  const consults = Number(p?.consultsEarned) || 0;

  return (
    <section aria-label="Refer and Earn" className={embedded ? "" : "py-12 sm:py-16 lg:py-20 bg-white"}>
      <div className={embedded ? "" : "max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8"}>
        <div className={`relative overflow-hidden bg-gray-50 rounded-3xl border border-gray-100 px-6 sm:px-12 py-10 sm:py-14${embedded ? "" : " mb-10"}`}>
          {/* Top-right decorative image */}
          <img
            src="/images/referandearn.png"
            alt=""
            className="absolute -top-6 -right-6 sm:-top-24 sm:-right-24 lg:-top-28 lg:-right-28 w-20 sm:w-64 lg:w-80 pointer-events-none select-none"
          />

          {/* 📊 member's progress — top left (dashboard) */}
          {embedded && canRefer && p && (
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 lg:max-w-[60%] gap-3 mb-8" aria-label="Your referral progress">
              <MiniStat icon={UserPlus} label="Friends joined" value={Number(p.signedUp) || 0} hint="Signed up with your link" />
              <MiniStat icon={BadgeCheck} label="Successful referrals" value={Number(p.successful) || 0} hint="Bought a plan" />
              <MiniStat
                icon={Gift}
                accent
                label="Rewards earned"
                value={`${days} day${days === 1 ? "" : "s"}${consults ? ` + ${consults}` : ""}`}
                hint={`${consults ? `${consults} free consultation${consults === 1 ? "" : "s"} · ` : ""}${
                  Number(p.nextConsultIn) === 1 ? "1 more referral" : `${Number(p.nextConsultIn) || 3} more referrals`
                } to your next free consultation`}
              />
            </div>
          )}

          <div className="relative z-10 text-center max-w-3xl mx-auto">
            <Heading className="text-3xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-2">
              Refer and Earn
            </Heading>
            <p className="text-base sm:text-lg text-gray-600">
              Wellness is better with friends{" "}
              <span className="inline-block">👋</span>
            </p>
          </div>

          {/* 3 steps with dashed connector */}
          <div className="relative z-10 mt-10 sm:mt-14">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-4 relative">
              {/* Dashed line — desktop only */}
              <div
                className="hidden sm:block absolute top-6 left-[16.66%] right-[16.66%] border-t-2 border-dashed border-gray-300"
                aria-hidden
              />

              <StepCircle icon={Send} title="Share your" subtitle="invite link" />
              <StepCircle icon={Trophy} title="Your friend gets 30" subtitle="Days of Yoga T20" />
              <StepCircle icon={Users} title="You receive 30 Days of" subtitle="Yoga T20 Subscription" />
            </div>
            <p className="relative z-10 text-center text-xs sm:text-sm text-gray-500 mt-6">
              Plus a free doctor consultation for every 3 friends who join.
            </p>
          </div>

          {/* CTA button */}
          <div className="relative z-10 mt-10 sm:mt-12 text-center">
            <button
              type="button"
              onClick={handleLearnMore}
              className="bg-orange-500 hover:bg-orange-600 text-white text-sm sm:text-base font-semibold px-10 sm:px-14 py-3 rounded-full shadow-[0_4px_14px_rgba(249,115,22,0.35)] transition-colors"
            >
              Learn More !
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
