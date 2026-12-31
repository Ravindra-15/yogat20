/**
 * useCanRefer() → { loading, canRefer }
 * A member can refer when they have an active PAID Yoga T20 plan — the same
 * check that unlocks Book Doctor (free trial doesn't count). Logged out →
 * { loading: false, canRefer: false }. Shares the cached booking-window call,
 * so it adds no extra request.
 */
import useYogaBookingWindow from "./useYogaBookingWindow";

export default function useCanRefer() {
  const { loading, hasPlan } = useYogaBookingWindow();
  return { loading, canRefer: !!hasPlan };
}
