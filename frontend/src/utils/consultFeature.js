// 🩺 Home page "Doctor Consultation" card — worded as a PLAN FEATURE (client, 29 Dec):
// "Up to 4 free 1-on-1 doctor consultations with your Yoga T20 plan".
// Plans give 1 free consultation per 3 months, so the number comes from the
// longest plan on sale (12 months → 4), never typed in.

export const CONSULT_EVERY_MONTHS = 3;
export const FALLBACK_MAX_CONSULTS = 4; // if the plans can't be loaded

const monthsOf = (p) => Number(p?.durationMonths) || parseInt(p?.planName, 10) || 0;

/** most free consultations any plan on sale includes */
export const maxConsultsFromPlans = (plans) => {
  const list = Array.isArray(plans) ? plans : [];
  const best = list.reduce((m, p) => Math.max(m, Math.floor(monthsOf(p) / CONSULT_EVERY_MONTHS)), 0);
  return best > 0 ? best : FALLBACK_MAX_CONSULTS;
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Card wording + button for whoever is looking.
 * @returns {{ badge, text, cta, action: "book" | "plans" }}
 */
export const consultCardCopy = ({ hasPlan, onTrial, loggedIn, maxConsults, myTotal = 0, myRemaining = 0 }) => {
  const max = Number(maxConsults) > 0 ? Number(maxConsults) : FALLBACK_MAX_CONSULTS;
  if (hasPlan) {
    if (myTotal > 0) {
      if (myRemaining > 0) {
        return {
          badge: "Included in your plan",
          text: `Your plan includes ${plural(myTotal, "free 1-on-1 doctor consultation")}. ${myRemaining} left to book.`,
          cta: "Book Free Consultation",
          action: "book",
        };
      }
      return {
        badge: "Included in your plan",
        text: `You've used all ${plural(myTotal, "free consultation")} on your plan. You can still book a doctor.`,
        cta: "Book a Doctor",
        action: "book",
      };
    }
    return {
      badge: "Plan feature",
      text: `Plans of ${CONSULT_EVERY_MONTHS} months or more include free 1-on-1 doctor consultations. You can book a doctor anytime.`,
      cta: "Book a Doctor",
      action: "book",
    };
  }
  const offer = `Up to ${plural(max, "free 1-on-1 doctor consultation")} with your Yoga T20 plan: 1 for every ${CONSULT_EVERY_MONTHS} months.`;
  return {
    badge: "Plan feature",
    text: onTrial ? `You're on a free trial. ${offer}` : loggedIn ? offer : offer,
    cta: "View Plans",
    action: "plans",
  };
};
