// 🔒 Refer & Earn is for members with an active Yoga T20 plan only (client, 31 Dec).
// Everyone else (visitors, signed-in users without a plan, free-trial users)
// gets this message instead of the page. The server enforces the same rule:
// /customer/referral/me answers 403 PLAN_REQUIRED and never sends them a code.
import toast from "react-hot-toast";

export const REFER_PLAN_MESSAGE = "Purchase a plan to access Refer & Earn benefits.";

/** one toast at a time, however many times it's triggered */
export const notifyReferNeedsPlan = () => toast(REFER_PLAN_MESSAGE, { id: "refer-needs-plan", icon: "🔒" });

/** true when an API error is the server's "no active plan" answer */
export const isPlanRequiredError = (err) =>
  err?.response?.status === 403 && err?.response?.data?.code === "PLAN_REQUIRED";
