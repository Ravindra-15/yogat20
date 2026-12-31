// Zealtho Programs - Select Tenure
// Plan picker between landing PricingSection and ProgramCheckout
// Plans fetched dynamically from API (admin-configured pricing)

import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { getSubscriptionRedirect } from "../../../utils/subscriptionGuard";
import { getProgramPlans } from "../../../services/programPlanService";
import { getPurchaseRules } from "../../../services/programService";
import { useCurrency } from "../../../hooks/useCurrency";
import { fetchTrialStatus } from "../../../services/customerFreeTrialService";
import { trialTone, trialDaysText } from "../../../utils/trialUrgency";

const programNames = {
  yogat20: "Yoga T20",
  diabmukt: "Diabmukt",
  mommyfit: "MommyFit",
  slimfitter: "Slimfitter",
};

// 📏 plan length in months (0 = unknown → never hidden)
const planMonths = (p) => Number(p?.durationMonths) || parseInt(p?.planName, 10) || 0;

export default function SelectTenure() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const programName = programNames[id] || id;

  const [plans, setPlans] = useState([]);
  const [isNewSubscriber, setIsNewSubscriber] = useState(false);
  const [loading, setLoading] = useState(true);
  const { convert } = useCurrency();

  // 🆓 Buying during a free trial is allowed (client, 17 Dec): the trial
  // ends and the plan starts the moment payment goes through. The trial
  // state is only used for the info banner now.
  const [trialInfo, setTrialInfo] = useState(null);
  useEffect(() => {
    if (id !== "yogat20") return;
    let mounted = true;
    fetchTrialStatus()
      .then((data) => {
        if (mounted) setTrialInfo(data);
      })
      .catch(() => {
        // soft fail — if the check itself fails, don't block the page;
        // the backend still enforces this at purchase time regardless.
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const onTrial = trialInfo?.state === "active_trial";
  const isTrialBlocked = false; // purchases are never blocked by a trial any more

  // 🔒 Subscription guard (existing logic preserved)
  useEffect(() => {
    const redirect = getSubscriptionRedirect(`/programs/${id}/tenure`);
    if (redirect) navigate(redirect, { replace: true });
  }, [id, navigate]);

  // 📥 Load plans
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        // Subscription flow shows ALL active plans (not just landing-visible)
        const [fetched, rules] = await Promise.all([
          getProgramPlans(id),
          getPurchaseRules(id).catch(() => null),
        ]);
        // const fetched = await getProgramPlans(id, { landingOnly: true });
        if (!mounted) return;
        // 📏 new subscribers start with a plan of at least 3 months
        const isNew = !rules?.isExtension;
        setIsNewSubscriber(isNew);
        const minMonths = rules?.minMonthsForNew || 3;
        setPlans(isNew ? (fetched || []).filter((p) => !planMonths(p) || planMonths(p) >= minMonths) : fetched);
      } catch (err) {
        console.error("Failed to load plans:", err);
        if (mounted) setPlans([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  // ⬅️ Back: pages that link here pass `canGoBack`, so the previous history entry
  // is a real page to return to. Everyone else goes to the landing page — after
  // sign-up or a failed payment the previous entry is a profile step or PayPal.
  const handleBack = () => {
    if (location.state?.canGoBack) navigate(-1);
    else navigate("/", { replace: true });
  };

  const handleSelect = (plan) => {
    if (isTrialBlocked) return; // defensive — button is already hidden in this state
    navigate(`/programs/${id}/checkout`, {
      state: {
        tenure: plan.planName,
        price: plan.offerPrice,
        programId: id,
        programName,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-900/80 flex items-center justify-center px-4 py-12 overflow-y-auto">
      <div className="relative bg-white rounded-3xl shadow-xl w-full max-w-lg px-8 py-10">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          title="Back"
          className="absolute top-2 left-2 sm:top-4 sm:left-4 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:text-orange-600 hover:bg-orange-50 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">
            Select your Plan
          </h2>
          <p className="text-sm text-gray-500">
            Hey{" "}
            <span className="text-orange-500 font-semibold">{programName}</span>
            , Select your Program Duration
          </p>
        </div>

        {/* 🆓 Trial banner — shown above the plans, doesn't hide them.
            User can browse/compare pricing, just can't check out yet. */}
        {!loading && onTrial && (
          // 🎨 colour follows how close the trial is to ending (utils/trialUrgency)
          <div className={`flex items-start gap-3 border rounded-2xl px-4 py-3 mb-6 ${trialTone(trialInfo?.daysRemaining).box}`}>
            <Clock size={18} className={`${trialTone(trialInfo?.daysRemaining).icon} flex-shrink-0 mt-0.5`} />
            <p className="text-sm text-gray-700">
              <span className="font-semibold">
                You're on a free trial
                {typeof trialInfo?.daysRemaining === "number" && (
                  <>
                    {" — "}
                    <span className={trialTone(trialInfo.daysRemaining).strong}>{trialDaysText(trialInfo.daysRemaining)}</span>
                  </>
                )}
              </span>
              . Buy a plan now and it starts right away — your trial ends and you get the full program.
            </p>
          </div>
        )}

        {/* Loading state */}
        {loading ? (
          <p className="text-center text-sm text-gray-400 py-10">
            Loading plans...
          </p>
        ) : plans.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500 mb-4">
              {isNewSubscriber
                ? "New subscribers start with a plan of 3 months or more — none is available right now."
                : "No plans available right now. Please check back soon."}
            </p>
            <button
              onClick={() => navigate(`/programs/${id}`)}
              className="text-sm text-orange-500 hover:underline font-medium"
            >
              ← Back to program
            </button>
          </div>
        ) : (
          <div
            className={`grid gap-4 ${
              plans.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
            }`}
          >
            {plans.map((plan, idx) => {
              const isBestseller = plan.isBestseller || idx === 0;
              return (
                <div
                  key={plan._id}
                  className={`relative border rounded-2xl p-5 flex flex-col transition-all ${
                    isTrialBlocked
                      ? "cursor-default opacity-70"
                      : "cursor-pointer hover:border-orange-400 hover:shadow-md"
                  } ${isBestseller ? "border-orange-300 bg-orange-50/30" : "border-gray-200"}`}
                  onClick={() => !isTrialBlocked && handleSelect(plan)}
                >
                  {isBestseller && (
                    <div className="absolute -top-2 left-4 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                      ★ Bestseller
                    </div>
                  )}

                  <div className="flex items-center justify-between mb-2 mt-1">
                    <span className="font-semibold text-gray-800 text-base">
                      {plan.planName}
                    </span>
                    {plan.offerBadge && (
                      <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {plan.offerBadge}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-gray-400 line-through mb-1 min-h-[16px]">
                    {plan.originalPrice > plan.offerPrice
                      ? convert(plan.originalPrice)
                      : "\u00A0"}
                  </p>

                  <p className="text-2xl font-bold text-gray-800 mb-4">
                    {convert(plan.offerPrice)}
                  </p>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(plan);
                    }}
                    disabled={isTrialBlocked}
                    className={`w-full text-sm font-semibold py-2.5 rounded-full transition-colors mt-auto ${
                      isTrialBlocked
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : "bg-orange-500 hover:bg-orange-600 text-white shadow-[0_4px_14px_rgba(249,115,22,0.35)]"
                    }`}
                  >
                    {isTrialBlocked ? "Available After Trial" : "Select Plan"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
