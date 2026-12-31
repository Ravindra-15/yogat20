// 🎁 One place that reads the free-consult cards (GET /customer/free-consults)
// and says how many are ready now, coming later, booked, done or missed.
// Used by the dashboard chip/cards and by My Plans & Billings, so both always
// show the same numbers.
//
// A card can still say "available" for a while after its window has ended
// (the nightly job flips it to "expired"), so the dates decide, not only the
// stored status.

/** Live state of one card: ready | locked | booked | completed | cancelled | expired */
export const cardState = (card, now = new Date()) => {
  const status = card?.status;
  if (status === "available") {
    const from = card.validFrom ? new Date(card.validFrom) : null;
    const until = card.validUntil ? new Date(card.validUntil) : null;
    if (until && until <= now) return "expired";
    if (from && from > now) return "locked";
    return "ready";
  }
  if (["booked", "completed", "cancelled", "expired"].includes(status)) return status;
  return "expired"; // unknown status → treat as not usable
};

/**
 * ⏩ The one consultation that can be booked IN ADVANCE from the dashboard
 * (client, 29 Dec: "first one only", dates inside the allowed window).
 * Only when nothing is ready to book now and nothing is booked yet: then the
 * lowest-numbered not-yet-open card. Otherwise null. Matches the server rule
 * (one advance booking at a time; if it's cancelled the next one can be booked).
 */
export const advanceBookableCard = (cards = [], now = new Date()) => {
  const list = Array.isArray(cards) ? cards : [];
  const states = list.map((c) => cardState(c, now));
  if (states.includes("ready") || states.includes("booked")) return null;
  const locked = list.filter((c, i) => states[i] === "locked");
  if (!locked.length) return null;
  return [...locked].sort((a, b) => (a.cardIndex || 0) - (b.cardIndex || 0))[0];
};

/**
 * @returns {{
 *   total:number, ready:number, locked:number, booked:number,
 *   completed:number, cancelled:number, expired:number,
 *   remaining:number,          // ready + locked (still to be used)
 *   nextUnlock: Date|null,     // earliest date a locked card opens
 *   readyUntil: Date|null,     // earliest end date among ready cards
 *   nextBooked: object|null,   // soonest booked appointment (future first)
 * }}
 */
export const summarizeConsultCards = (cards = [], now = new Date()) => {
  const s = {
    total: 0,
    ready: 0,
    locked: 0,
    booked: 0,
    completed: 0,
    cancelled: 0,
    expired: 0,
    remaining: 0,
    nextUnlock: null,
    readyUntil: null,
    nextBooked: null,
  };
  const bookedAppts = [];
  for (const card of Array.isArray(cards) ? cards : []) {
    s.total += 1;
    const st = cardState(card, now);
    s[st] += 1;
    if (st === "locked") {
      const d = new Date(card.validFrom);
      if (!s.nextUnlock || d < s.nextUnlock) s.nextUnlock = d;
    }
    if (st === "ready" && card.validUntil) {
      const d = new Date(card.validUntil);
      if (!s.readyUntil || d < s.readyUntil) s.readyUntil = d;
    }
    if (st === "booked" && card.appointment?.scheduledAt) bookedAppts.push(card.appointment);
  }
  s.remaining = s.ready + s.locked;
  if (bookedAppts.length) {
    const t = (a) => new Date(a.scheduledAt).getTime();
    const future = bookedAppts.filter((a) => t(a) >= now.getTime()).sort((a, b) => t(a) - t(b));
    s.nextBooked = future[0] || bookedAppts.sort((a, b) => t(b) - t(a))[0];
  }
  return s;
};
