// 🔒 Free-trial users can't open the standalone Past Logs / Add Progress pages
// (e.g. by typing the URL): send them to the dashboard, which shows the
// "buy a plan" screen for that feature. Soft-fails: if the subscription can't
// be loaded the page stays as it is (the server still refuses trial logging).
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { fetchMySubscription } from "../services/customerBillingService";

export default function useTrialLockRedirect(programId, feature) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!programId) return undefined;
    let alive = true;
    fetchMySubscription(programId)
      .then((res) => {
        if (alive && res?.subscription?.isTrial) {
          navigate(`/programs/${programId}/dashboard?locked=${feature}`, { replace: true });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [programId, feature, navigate]);
}
