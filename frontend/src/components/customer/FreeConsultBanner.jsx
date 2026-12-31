/**
 * Yoga T20 — shown on Book Doctor and the doctor page: the dates the member
 * can book for, and which free consultation this booking uses
 * ("Free Consultation 1 of 4"), or that it will be paid.
 */
import { CalendarClock, Gift, Info } from "lucide-react";
import useYogaBookingWindow, { fmtDay } from "../../hooks/useYogaBookingWindow";

const FreeConsultBanner = ({ compact = false }) => {
  const { data } = useYogaBookingWindow();
  if (!data?.hasPlan) return null;
  const fc = data.freeConsults || {};
  const opensLater = data.opensAt && new Date(data.opensAt) > new Date();
  // ⏩ before consultations open only ONE can be booked ahead (server rule) —
  // once it's booked, say when the rest open instead of offering the next card
  const advanceUsed = opensLater && (fc.cards || []).some((c) => c.status === "booked");
  const next = advanceUsed ? null : fc.next;

  return (
    <div className={`rounded-2xl border border-orange-200 bg-orange-50/70 ${compact ? "p-3.5" : "p-4 sm:p-5"} flex flex-col sm:flex-row sm:items-center gap-3`}>
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
          {next ? <Gift size={18} className="text-orange-600" /> : <Info size={18} className="text-orange-600" />}
        </div>
        <div className="min-w-0">
          {next ? (
            <>
              <p className="text-sm sm:text-base font-bold text-gray-900">
                You're booking Free Consultation {next.cardIndex}
                {fc.total ? <span className="font-semibold text-gray-500"> of {fc.total}</span> : null}
              </p>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                Free for an appointment between <strong>{fmtDay(next.validFrom)}</strong> and{" "}
                <strong>{fmtDay(next.validUntil)}</strong>. {fc.remaining > 1 ? `${fc.remaining} free consultations left.` : "This is your last free consultation."}
              </p>
            </>
          ) : advanceUsed ? (
            <>
              <p className="text-sm sm:text-base font-bold text-gray-900">Your first consultation is booked</p>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                You can book only one consultation in advance. You can book more from <strong>{fmtDay(data.opensAt)}</strong>.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm sm:text-base font-bold text-gray-900">No free consultations left</p>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">You can still book a doctor — the consultation fee applies.</p>
            </>
          )}
        </div>
      </div>
      {data.opensAt && data.closesAt && (
        <p className="text-xs text-gray-600 inline-flex items-center gap-1.5 sm:max-w-[260px]">
          <CalendarClock size={14} className="text-orange-500 shrink-0" />
          {opensLater ? "Appointments open " : "Book for "}
          {fmtDay(data.opensAt)} – {fmtDay(data.closesAt)}
        </p>
      )}
    </div>
  );
};

export default FreeConsultBanner;
