/**
 * useYogaBookingWindow() → { loading, data, hasPlan }
 * Yoga T20: does this user have a paid plan, which dates can they book a
 * doctor for, and which free consultation is next. Shared by the Book Doctor
 * guard, menu, footer, banner, calendar and checkout; kept for 30 seconds.
 */
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { fetchYogaBookingWindow } from "../services/customerFreeConsultService";

const TTL = 30 * 1000;

export const fmtDay = (d) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const isoDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

// which free consultation an appointment on this date uses: the earliest-
// expiring one still valid for it (null → paid)
export const cardForSlot = (data, slot) => {
  const t = new Date(slot).getTime();
  const now = Date.now();
  return (
    (data?.freeConsults?.cards || [])
      .filter((c) => c.status === "available" && new Date(c.validFrom).getTime() <= t && new Date(c.validUntil).getTime() > Math.max(t, now))
      .sort((a, b) => new Date(a.validUntil) - new Date(b.validUntil) || a.cardIndex - b.cardIndex)[0] || null
  );
};
let cache = null; // { token, at, promise }
let last = null; // { token, data }

export const loadYogaBookingWindow = (token, force = false) => {
  if (!token) return Promise.resolve(null);
  if (!force && cache && cache.token === token && Date.now() - cache.at < TTL) return cache.promise;
  const promise = fetchYogaBookingWindow().then((data) => {
    last = { token, data };
    return data;
  });
  cache = { token, at: Date.now(), promise };
  promise.catch(() => {
    if (cache?.promise === promise) cache = null;
  });
  return promise;
};

export const clearYogaBookingWindow = () => {
  cache = null;
  last = null;
};

const useYogaBookingWindow = () => {
  const { token } = useAuth() || {};
  const known = token && last?.token === token ? last.data : null;
  const [state, setState] = useState({ token, data: known, loading: !!token && !known });

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    loadYogaBookingWindow(token)
      .then((data) => alive && setState({ token, data, loading: false }))
      .catch(() => alive && setState({ token, data: null, loading: false }));
    return () => {
      alive = false;
    };
  }, [token]);

  if (!token) return { loading: false, data: null, hasPlan: false, onTrial: false };
  const current = state.token === token ? state : { data: known, loading: !known };
  return {
    loading: current.loading,
    data: current.data,
    hasPlan: !!current.data?.hasPlan,
    onTrial: !!current.data?.onTrial, // 🆓 free trial, no paid plan
  };
};

export default useYogaBookingWindow;
