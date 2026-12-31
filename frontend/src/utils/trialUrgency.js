// 🆓 Free-trial countdown: how urgent it looks and what it says.
// Client (29 Dec): the "days left" colour starts changing once 7 days are left.
//   more than 7 days  → normal  (orange, as before)
//   4 to 7 days       → warning (amber)
//   3 days or fewer   → urgent  (red)
// Used by the dashboard trial banner, the plans page and the free-trial modal,
// so all of them change colour on the same day.

export const TRIAL_WARNING_DAYS = 7;
export const TRIAL_URGENT_DAYS = 3;

/** "normal" | "warning" | "urgent" — anything that isn't a number is "normal" */
export const trialUrgency = (daysLeft) => {
  if (typeof daysLeft !== "number" || Number.isNaN(daysLeft)) return "normal";
  if (daysLeft <= TRIAL_URGENT_DAYS) return "urgent";
  if (daysLeft <= TRIAL_WARNING_DAYS) return "warning";
  return "normal";
};

/** "ends today" (0 or less) · "1 day left" · "5 days left" */
export const trialDaysText = (daysLeft) => {
  if (typeof daysLeft !== "number" || Number.isNaN(daysLeft)) return "";
  if (daysLeft <= 0) return "ends today";
  if (daysLeft === 1) return "1 day left";
  return `${Math.floor(daysLeft)} days left`;
};

// Tailwind classes per level (full strings so Tailwind keeps them in the build)
export const TRIAL_TONE = {
  normal: {
    box: "bg-orange-50 border-orange-100",
    text: "text-orange-800",
    strong: "text-orange-800",
    iconBg: "bg-orange-500",
    icon: "text-orange-500",
    link: "text-orange-600",
  },
  warning: {
    box: "bg-amber-50 border-amber-300",
    text: "text-amber-900",
    strong: "text-amber-700",
    iconBg: "bg-amber-500",
    icon: "text-amber-600",
    link: "text-amber-700",
  },
  urgent: {
    box: "bg-red-50 border-red-300",
    text: "text-red-900",
    strong: "text-red-600",
    iconBg: "bg-red-500",
    icon: "text-red-500",
    link: "text-red-600",
  },
};

export const trialTone = (daysLeft) => TRIAL_TONE[trialUrgency(daysLeft)];
