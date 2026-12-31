// 🎁 Weekly Refer & Earn popup timing (client, 31 Dec): once a week, closes after 7 s.
export const REFER_PROMO_EVERY_MS = 7 * 24 * 60 * 60 * 1000;
export const REFER_PROMO_AUTOCLOSE_MS = 7000;

/** pure: is the weekly popup due? (never shown, bad value, or 7+ days ago) */
export const referPromoDue = (lastShownMs, nowMs = Date.now()) =>
  !(Number(lastShownMs) > 0) || nowMs - Number(lastShownMs) >= REFER_PROMO_EVERY_MS;
