/**
 * Guard for /refer-and-earn: only members with an active Yoga T20 plan.
 * Anyone else who opens the URL directly (visitor, no plan, free trial)
 * gets the "purchase a plan" message and is sent to the home page.
 * The server refuses them too (403, no referral code), so this is UX, not
 * the only lock.
 */
import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useCanRefer from "../../hooks/useCanRefer";
import { notifyReferNeedsPlan } from "../../utils/referAccess";

const NoAccess = () => {
  useEffect(() => {
    notifyReferNeedsPlan();
  }, []);
  return <Navigate to="/" replace />;
};

export default function ReferralRoute({ children }) {
  const { loading, canRefer } = useCanRefer();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400" aria-busy="true">
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }
  if (!canRefer) return <NoAccess />;
  return children;
}
