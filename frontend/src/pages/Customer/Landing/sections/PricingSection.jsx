// Yoga T20 - Pricing Section

import { useEffect, useState } from "react";
import { useCurrency } from "../../../../hooks/useCurrency";
import { useNavigate } from "react-router-dom";
import { Check, X } from "lucide-react";
import { getSubscriptionRedirect } from "../../../../utils/subscriptionGuard";
import { getProgramPlans, getComparisonTable } from "../../../../services/programPlanService";

// shown until the admin's table loads (and if it can't be loaded)
const DEFAULT_FEATURES = [
  "Online Yoga",
  "Pranayama",
  "Meditation techniques",
  "Chair Yoga",
  "Mudras",
  "Strength training",
  "Pillates",
  "Dance yoga",
  "Face yoga",
  "Online massage workshop",
  "Fasting therapy",
  "Healthy diet and nutrition awareness",
  "Free doctor consultation *",
  "Flexible Batch timings",
];

const PROGRAM_ID = "yogat20";


const calcMonthlyPrice = (plan) => {
  const months = plan.durationMonths || parseMonths(plan.planName) || 1;
  if (months <= 0) return plan.offerPrice;
  return Math.round(plan.offerPrice / months);
};

const parseMonths = (planName) => {
  if (!planName) return null;
  const m = String(planName).match(/(\d+)\s*month/i);
  return m ? parseInt(m[1], 10) : null;
};

export default function PricingSection() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  // 📊 comparison points from the admin: [{ key, label, crossed: [planId] }]
  const [rows, setRows] = useState(() => DEFAULT_FEATURES.map((label, i) => ({ key: `p${i + 1}`, label, crossed: [] })));
  const [rowsReady, setRowsReady] = useState(false); // table waits for its points (no flash of the original list)

  useEffect(() => {
    let alive = true;
    getComparisonTable(PROGRAM_ID)
      .then((t) => alive && Array.isArray(t?.rows) && t.rows.length && setRows(t.rows))
      .catch(() => {}) // keep the original list
      .finally(() => alive && setRowsReady(true));
    return () => {
      alive = false;
    };
  }, []);
  const { convert } = useCurrency();

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const fetched = await getProgramPlans(PROGRAM_ID, {
          landingOnly: true,
        });
        if (!mounted) return;
        setPlans(fetched.slice(0, 2));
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
  }, []);

  const handleBuy = (planName) => {
    const intendedPath = `/programs/${PROGRAM_ID}/tenure`;
    const redirect = getSubscriptionRedirect(intendedPath);
    navigate(redirect || intendedPath);
  };

  return (
    <section id="pricing" className="py-12 sm:py-16 lg:py-20 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* HEADING */}
        <div className="text-center mb-8 sm:mb-10">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-3">
            Simple, <span className="text-orange-500">transparent pricing</span>
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm lg:text-base">
            Pricing Options which are affordable
          </p>
        </div>

        {/* PRICING CARDS */}
        {loading ? (
          <div className="flex justify-center mb-4">
            <p className="text-sm text-gray-400 py-10">Loading plans...</p>
          </div>
        ) : plans.length === 0 ? (
          <div className="flex justify-center">
            <p className="text-sm text-gray-400 py-4">
              No plans available right now. Please check back soon.
            </p>
          </div>
        ) : (
          // <div className="flex flex-col md:flex-row items-stretch justify-end gap-4 mb-6 sm:mb-8 max-w-[calc(50%+40px)] ml-auto pr-0 sm:pr-2">
            // phones / small tablets: one row you swipe left and right · md and up: side by side as before
            <div className="flex flex-row items-stretch justify-start md:justify-center gap-4 md:gap-5 mb-8 sm:mb-10 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 pt-3 pb-3 md:mx-0 md:px-0 md:pt-0 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {plans.map((plan, idx) => {
              const isBestseller = plan.isBestseller || idx === 0;
              const monthlyPrice = calcMonthlyPrice(plan);

              return (
                <div
                  key={plan._id}
                  className={`relative rounded-[24px] sm:rounded-[28px] border transition-all duration-300 w-[82%] sm:w-[60%] shrink-0 snap-center md:shrink md:w-[300px] lg:w-[330px] px-5 sm:px-6 py-5 flex flex-col ${
                    // className={`relative rounded-[20px] sm:rounded-[24px] border transition-all duration-300 w-full md:w-[230px] lg:w-[260px] px-4 sm:px-5 py-4 flex flex-col ${
                    isBestseller
                      ? "bg-[#0F5A53] border-[#0F5A53] text-white shadow-lg"
                      : "bg-white border-gray-200 text-gray-800 shadow-sm"
                  }`}
                >
                  {/* Bestseller badge */}
                  <div className="min-h-[24px] mb-3">
                    {isBestseller && (
                      <div className="flex items-center gap-1 text-yellow-400 text-xs font-semibold">
                        <span>★</span>
                        <span>Bestseller</span>
                      </div>
                    )}
                  </div>

                  {/* Plan name + offer badge */}
                  <div className="flex items-start justify-between mb-2">
                    <h3
                      className={`text-[18px] sm:text-[20px] leading-none font-bold ${
                        isBestseller ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {plan.planName}
                    </h3>

                    {plan.offerBadge && (
                      <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-1 rounded-md">
                        {plan.offerBadge}
                      </span>
                    )}
                  </div>

                  {/* Original price (strike-through) */}
                  <p
                    className={`text-xs sm:text-sm line-through mb-2 min-h-[18px] sm:min-h-[20px] ${
                      isBestseller ? "text-teal-200" : "text-gray-400"
                    }`}
                  >
                    {plan.originalPrice > plan.offerPrice
                      ? convert(plan.originalPrice)
                      : "\u00A0"}
                  </p>

                  {/* Monthly price */}
                  <div className="mb-5 sm:mb-6">
                    <span
                      className={`text-[24px] sm:text-[28px] font-extrabold leading-none ${
                        isBestseller ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {convert(monthlyPrice)}
                    </span>
                    <span
                      className={`ml-2 text-xs sm:text-sm font-medium ${
                        isBestseller ? "text-gray-100" : "text-gray-600"
                      }`}
                    >
                      / month
                    </span>
                  </div>

                  {/* Buy button */}
                  <div className="mt-auto">
                    <button
                      onClick={() => handleBuy(plan.planName)}
                      className="w-full h-10 rounded-xl bg-orange-500 hover:bg-orange-600 transition-all text-white text-xs sm:text-sm font-semibold shadow-md"
                    >
                      Buy now !
                    </button>
                  </div>

                  {/* Corner dot for bestseller */}
                  {isBestseller && (
                    <div className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-orange-500" />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* COMPARISON TABLE — points + ✓ / ✗ per plan from the admin.
            One column per plan shown above (admin's "show on website" plans);
            no plans shown → no table. Fits the screen on phones, compact columns. */}
        {!loading && rowsReady && plans.length > 0 && (() => {
          const cols = plans;
          return (
            <div className={`${cols.length === 1 ? "max-w-xl" : "max-w-3xl"} mx-auto rounded-[20px] sm:rounded-[28px] border-2 border-[#0F5A53]/15 shadow-sm bg-white overflow-hidden`}>
              <table className="w-full table-fixed">
                <colgroup>
                  <col className={cols.length > 2 ? "w-[40%]" : "w-[52%] sm:w-[56%]"} />
                  {cols.map((c) => (
                    <col key={c._id} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="border-b-2 border-[#0F5A53]/20">
                    <th className="text-left px-3 sm:px-6 py-3 sm:py-4 text-gray-500 font-semibold text-[12px] sm:text-sm uppercase tracking-wide">
                      Features
                    </th>
                    {cols.map((plan, idx) => (
                      <th
                        key={plan._id}
                        className={`px-1.5 sm:px-4 py-3 sm:py-4 text-center font-bold leading-tight text-[13px] sm:text-[18px] lg:text-[20px] border-l-2 border-[#0F5A53]/15 break-words ${
                          idx === 0 ? "text-[#0F5A53] bg-[#EAF7F5]" : "text-gray-800"
                        }`}
                      >
                        {plan.planName}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key} className="border-b border-[#0F5A53]/10 last:border-b-0">
                      <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-gray-900 font-semibold text-[13px] sm:text-[16px] lg:text-[17px] leading-snug break-words">
                        {row.label}
                      </td>
                      {cols.map((plan, idx) => {
                        const included = !(row.crossed || []).includes(String(plan._id));
                        return (
                          <td
                            key={plan._id}
                            className={`px-1 sm:px-4 py-2.5 sm:py-3.5 text-center border-l-2 border-[#0F5A53]/15 ${idx === 0 ? "bg-[#EAF7F5]" : ""}`}
                          >
                            {included ? (
                              <Check size={18} className="text-teal-600 mx-auto stroke-[3]" aria-label="Included" />
                            ) : (
                              <X size={18} className="text-rose-500 mx-auto stroke-[3]" aria-label="Not included" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>
    </section>
  );
}
