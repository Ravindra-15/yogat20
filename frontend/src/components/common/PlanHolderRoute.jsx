/**
 * Yoga T20: Book Doctor (and its checkout) is only for logged-in members
 * with a paid Yoga T20 plan.
 *  - logged out      → Login, then back here (?next=)
 *  - no paid plan    → the plans page, with a short note
 */
import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import useYogaBookingWindow from "../../hooks/useYogaBookingWindow";
import { PROGRAM_ID } from "../../utils/programConfig";

const NoPlan = ({ onTrial }) => {
  useEffect(() => {
    toast(
      onTrial
        ? "You can take doctor appointments once you purchase a plan."
        : "Book Doctor is available once you have a Yoga T20 plan.",
      { id: "book-doctor-plan" }
    );
  }, [onTrial]);
  return <Navigate to={`/programs/${PROGRAM_ID}/tenure`} replace />;
};

const PlanHolderRoute = ({ children }) => {
  const { token } = useAuth() || {};
  const location = useLocation();
  const { loading, hasPlan, onTrial } = useYogaBookingWindow();

  if (!token) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400" aria-busy="true">
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }
  if (!hasPlan) return <NoPlan onTrial={onTrial} />;
  return children;
};

// 🆓 Free-trial users can't use doctor appointments yet → plans page with a
// note. Everyone else (incl. past members viewing old appointments) passes.
const TrialNote = () => {
  useEffect(() => {
    toast("You can take doctor appointments once you purchase a plan.", { id: "trial-appointments" });
  }, []);
  return <Navigate to={`/programs/${PROGRAM_ID}/tenure`} replace />;
};

export const NoTrialRoute = ({ children }) => {
  const { loading, onTrial } = useYogaBookingWindow();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400" aria-busy="true">
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }
  if (onTrial) return <TrialNote />;
  return children;
};

export default PlanHolderRoute;
