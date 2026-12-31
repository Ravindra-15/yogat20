// Yoga T20 Programs - Program Dashboard
// 3 yoga-type cards (Normal / Chair / High Intensity).
// Clicking "Start" opens that type's YouTube URL AND starts the 24hr countdown
// (markVideoComplete), so the NEXT day the queue serves the next video.
// No central video section, no manual "Mark as Complete". No backend change.

import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  Play,
  Check,
  Plus,
  Bell,
  Calendar,
  ChevronUp,
  Stethoscope,
  Lock,
  Gift,
  Video,
  Clock,
  X,
  History as HistoryIcon,
} from "lucide-react";
import HabitTrackerForm from "./components/HabitTrackerForm";
import { ProgressReportBody } from "./ProgressReport";
import TrialFeatureLockModal from "../../../components/customer/TrialFeatureLockModal";
import toast from "react-hot-toast";
import CustomerNavbar from "../../../components/customer/layout/CustomerNavbar";
import CustomerFooter from "../../../components/customer/layout/CustomerFooter";
import ReferAndEarnSection from "../Landing/sections/ReferAndEarnSection";
import {
  getYogaTypes,
  getCurrentVideo,
  markVideoComplete,
} from "../../../services/clinicalVideoService";
import { listMyAppointments } from "../../../services/customerAppointmentService";
import { fetchMyProfile } from "../../../services/customerProfileService";
import { fetchMySubscription } from "../../../services/customerBillingService";
import { fetchMyFreeConsultCards } from "../../../services/customerFreeConsultService";
import { getViewerTimezone, getZonedDateStr } from "../../../utils/time";
import { summarizeConsultCards, cardState, advanceBookableCard } from "../../../utils/freeConsultSummary";
import { trialUrgency, trialTone, trialDaysText } from "../../../utils/trialUrgency";
import useCanRefer from "../../../hooks/useCanRefer";
import { fetchMyReferral } from "../../../services/customerReferralService";
import ReferPromoModal from "../../../components/customer/ReferPromoModal";

const programTitles = {
  yogat20: "Yoga T20",
  diabmukt: "Diabmukt",
  mommyfit: "MommyFit",
  slimfitter: "Slimfitter",
};

// 🧘 The 3 yoga queues
const YOGA_TYPES = {
  normal_yoga: { id: "normal_yoga", label: "Normal Yoga" },
  chair_yoga: { id: "chair_yoga", label: "Chair Yoga" },
  high_intensity: { id: "high_intensity", label: "High Intensity Yoga" },
};

// 🧘 The 3 cards shown on the dashboard. Clicking "Start" plays that queue's
// current video on YouTube and advances the queue (starts the 24hr countdown).
const YOGA_CARDS = [
  {
    id: "normal_yoga",
    label: "Your daily practice",
    bold: "Normal Yoga",
    image: "/images/normalyogaimg.png", // ⚠️ add this asset to /public/images
  },
  {
    id: "chair_yoga",
    label: "Tired today ? Do some",
    bold: "Chair Yoga",
    image: "/images/chairyogaimg.png",
  },
  {
    id: "high_intensity",
    label: "Motivated Enough for",
    bold: "High Intensity Yoga",
    image: "/images/highintesityyogaimg.png",
  },
];

// 🧘 Yoga types are managed by the super admin: build one card per visible
// type, keeping the original artwork for the 3 built-in types.
const DEFAULT_CARD_IMAGE = "/images/normalyogaimg.png";
const cardsFromTypes = (types) =>
  types.map((t) => {
    const builtIn = YOGA_CARDS.find((c) => c.id === t.key);
    return {
      id: t.key,
      label: builtIn?.label || (t.description ? t.description.slice(0, 40) : "Today's practice"),
      bold: t.label,
      image: builtIn?.image || DEFAULT_CARD_IMAGE,
    };
  });
const GRID_COLS = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" };

// ─── Progress Ring (self-contained component, no overflow) ──────────────────
function ProgressRing() {
  const SIZE = 200;
  const CX = 100;
  const STROKE = 13;
  const rings = [
    { label: "Sleep", color: "#F97316", value: 75, r: 84 },
    { label: "Sleep", color: "#A855F7", value: 60, r: 67 },
    { label: "Water", color: "#3B82F6", value: 45, r: 50 },
    { label: "Steps", color: "#22C55E", value: 85, r: 33 },
  ];

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        style={{ transform: "rotate(-90deg)" }}
      >
        {rings.map(({ color, value, r }) => {
          const circ = 2 * Math.PI * r;
          const dash = (value / 100) * circ;
          return (
            <g key={r}>
              {/* Track */}
              <circle
                cx={CX}
                cy={CX}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={STROKE}
                opacity={0.12}
              />
              {/* Progress */}
              <circle
                cx={CX}
                cy={CX}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={STROKE}
                strokeDasharray={`${dash} ${circ}`}
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        {rings.map(({ label, color, value, r }) => (
          <div key={r} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="text-xs text-gray-500 font-medium">
              {label}{" "}
              <span className="font-bold" style={{ color }}>
                {value}%
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// 📅 Format date as "Monday, Feb 23"
const formatToday = () =>
  new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "2-digit",
  });

// 🕒 Returns "Good Morning/Afternoon/Evening" based on current hour
const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
};

// 📅 Format appointment date relative
const formatAppointmentDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const zone = getViewerTimezone();
  const timeStr = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone, // 🌍 viewer's own zone, not the browser's bare default
  });

  // 🌍 "Today"/"Tomorrow" compared by real CALENDAR DATE in the viewer's
  // own zone, not raw millisecond division (which can misjudge which
  // calendar day an appointment falls on near midnight).
  const todayStr = getZonedDateStr(new Date(), zone);
  const targetStr = getZonedDateStr(d, zone);
  const diffDays = Math.round(
    (new Date(`${targetStr}T00:00:00.000Z`) - new Date(`${todayStr}T00:00:00.000Z`)) /
      (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Tomorrow, ${timeStr}`;
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days, ${timeStr}`;
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: zone })}, ${timeStr}`;
};

// 📅 Short date for card validity (e.g. "Jul 20")
const formatShortDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: getViewerTimezone(), // 🌍 viewer's own zone
      })
    : "";

// 🎁 Free consultations entitled by plan tenure.
// Monthly: floor(months/3). Weekly: floor(weeks/12). Capped at 4 for display.
const entitlementFromSubscription = (sub) => {
  if (!sub || !sub.isActive) return 0;
  // weekly tenure like "24 Weeks"
  const weekMatch = String(sub.tenure || "").match(/(\d+)\s*week/i);
  if (weekMatch)
    return Math.min(4, Math.floor(parseInt(weekMatch[1], 10) / 12));
  // monthly tenure like "6 Months" (fallback to totalWeeks if present)
  const monthMatch = String(sub.tenure || "").match(/(\d+)\s*month/i);
  if (monthMatch)
    return Math.min(4, Math.floor(parseInt(monthMatch[1], 10) / 3));
  return 0;
};

export default function ProgramDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const programTitle = programTitles[id] || "Program";

  // 📈 inline Add-Progress expand state
  const [showProgress, setShowProgress] = useState(false);
  // 🔒 free-trial "buy a plan" screen: null | "progress" (Add Progress) | "pastLogs" (View Past Logs)
  const [trialLock, setTrialLock] = useState(null);
  const topRef = useRef(null); // scroll target after saving
  const consultRef = useRef(null); // "Your Free Consultations" section (top chip scrolls here)
  const progressRef = useRef(null); // scroll target when auto-opening from navbar

  const [searchParams, setSearchParams] = useSearchParams();

  // called after habits saved → collapse + scroll user to top
  // 📊 inline Past Logs (Progress Report) — opens under the header like Add Progress
  const [showReport, setShowReport] = useState(false);
  const [reportKey, setReportKey] = useState(0); // +1 on every open → fresh data; 0 = never opened
  const reportRef = useRef(null);
  const panelTimer = useRef(null);
  useEffect(() => () => clearTimeout(panelTimer.current), []);

  // ⏲️ An open Add Progress / Past Logs panel closes by itself after 5 minutes
  // with no activity inside it — typing, tapping or scrolling there resets the
  // clock, so a half-filled form is never lost in the middle of entry.
  const PANEL_IDLE_MS = 5 * 60 * 1000;
  const idleTimer = useRef(null);
  const anyPanelOpen = showProgress || showReport;
  const armPanelIdle = () => {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      setShowProgress(false);
      setShowReport(false);
    }, PANEL_IDLE_MS);
  };
  useEffect(() => {
    if (!anyPanelOpen) {
      clearTimeout(idleTimer.current);
      return undefined;
    }
    idleTimer.current = setTimeout(() => {
      setShowProgress(false);
      setShowReport(false);
    }, PANEL_IDLE_MS);
    return () => clearTimeout(idleTimer.current);
  }, [anyPanelOpen, PANEL_IDLE_MS]);
  const bumpPanelIdle = () => {
    if (anyPanelOpen) armPanelIdle();
  };

  // Add Progress / Past Logs: only one open at a time. Opening one first
  // closes the other smoothly (300ms), then expands the new one.
  const togglePanel = (which) => {
    clearTimeout(panelTimer.current);
    const isAdd = which === "add";
    // 🔒 free-trial users: progress logging AND past logs are plan features →
    // nothing expands, the "buy a plan" screen opens instead
    if (typeof trialDaysLeft === "number") {
      setShowReport(false);
      setShowProgress(false);
      setTrialLock(isAdd ? "progress" : "pastLogs");
      return;
    }
    if (isAdd ? showProgress : showReport) {
      (isAdd ? setShowProgress : setShowReport)(false);
      return;
    }
    const open = () => {
      if (isAdd) setShowProgress(true);
      else {
        setReportKey((k) => k + 1);
        setShowReport(true);
      }
      panelTimer.current = setTimeout(() => {
        (isAdd ? progressRef : reportRef).current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 320);
    };
    if (isAdd ? showReport : showProgress) {
      (isAdd ? setShowReport : setShowProgress)(false);
      panelTimer.current = setTimeout(open, 320);
    } else {
      open();
    }
  };

  const handleProgressSaved = () => {
    setShowProgress(false);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // auto-open the habit form + scroll to it when arriving with ?openProgress=1
  useEffect(() => {
    if (searchParams.get("openProgress") === "1") {
      setShowReport(false);
      setShowProgress(true);
      // clear the param so refresh/back doesn't re-trigger
      searchParams.delete("openProgress");
      setSearchParams(searchParams, { replace: true });
      // wait for expand animation to start, then scroll to the form
      const t = setTimeout(() => {
        progressRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 250);
      return () => clearTimeout(t);
    }
  }, [searchParams, setSearchParams]);

  // 🎬 Pre-fetched current video for EACH yoga type.
  // Shape per entry: { video, completedToday, dayIndex, isScheduled } | null
  const [videosByType, setVideosByType] = useState({});
  // 🧘 cards for the admin's visible yoga types (built-in 3 until loaded / on error)
  const [yogaCards, setYogaCards] = useState(YOGA_CARDS);
  const [typesReady, setTypesReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    getYogaTypes(id)
      .then((types) => {
        if (mounted && types.length) setYogaCards(cardsFromTypes(types));
      })
      .catch(() => {})
      .finally(() => mounted && setTypesReady(true));
    return () => {
      mounted = false;
    };
  }, [id]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [startingType, setStartingType] = useState(null); // type currently advancing

  const [nextAppointment, setNextAppointment] = useState(null);
  const [userName, setUserName] = useState(""); // logged-in user's display name

  // 🩺 free-consultation cards state
  const [upcomingAppointments, setUpcomingAppointments] = useState([]); // plan-credit bookings (this program)
  const [allUpcoming, setAllUpcoming] = useState([]); // every upcoming appointment
  const [entitlement, setEntitlement] = useState(0);
  // 🆓 Free trial countdown — set only when the active subscription is a trial
  const [trialDaysLeft, setTrialDaysLeft] = useState(null);
  const [planCreditsLeft, setPlanCreditsLeft] = useState(0);

  // 🔒 trial found out after a panel was already opened (tapped while the
  // subscription was still loading) → close it; Past Logs shows the plan screen.
  // Also picks up ?locked=pastLogs|progress from the standalone report pages.
  useEffect(() => {
    if (typeof trialDaysLeft !== "number") return;
    if (showReport) {
      setShowReport(false);
      setTrialLock("pastLogs");
    }
    const locked = searchParams.get("locked");
    if (locked === "pastLogs" || locked === "progress") {
      setTrialLock(locked);
      searchParams.delete("locked");
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trialDaysLeft, showReport]);

  // 🎁 NEW per-card free-consult system
  const [consultCards, setConsultCards] = useState([]); // [{_id,cardIndex,status,validFrom,validUntil,appointment,isBookableNow}]
  const [bookableCount, setBookableCount] = useState(0);
  const [showAllCards, setShowAllCards] = useState(false);

  // 🎁 Refer & Earn progress for the dashboard cards — members only (the server
  // refuses anyone without an active plan with 403, so nothing to show then)
  const { canRefer } = useCanRefer();
  const [referProgress, setReferProgress] = useState(null);
  useEffect(() => {
    if (!canRefer) {
      setReferProgress(null);
      return undefined;
    }
    let alive = true;
    fetchMyReferral()
      .then((d) => alive && setReferProgress(d?.stats || null))
      .catch(() => alive && setReferProgress(null));
    return () => {
      alive = false;
    };
  }, [canRefer]);

  // 🎂 birthday wish popup (user closes manually — no auto-close)
  const [birthdayPopupOpen, setBirthdayPopupOpen] = useState(false);

  // 🔔 plan-expiry welcome popup
  const [expiryPopupOpen, setExpiryPopupOpen] = useState(false);
  const [expiryInfo, setExpiryInfo] = useState(null);
  const expiryTimerRef = useRef(null);

  // auto-close the expiry popup after 5s (only once it's actually visible, i.e. birthday popup closed)
  useEffect(() => {
    if (!expiryPopupOpen || birthdayPopupOpen) return;
    expiryTimerRef.current = setTimeout(() => setExpiryPopupOpen(false), 5000);
    return () => clearTimeout(expiryTimerRef.current);
  }, [expiryPopupOpen, birthdayPopupOpen]);

  // close popup early + clear timer
  const closeExpiryPopup = () => {
    if (expiryTimerRef.current) clearTimeout(expiryTimerRef.current);
    setExpiryPopupOpen(false);
  };

  // 📥 Load the current video for all three queues at once.
  // Pre-fetching is required so window.open() on click is synchronous and
  // does NOT get blocked by the browser's popup blocker.
  useEffect(() => {
    if (!typesReady) return undefined;
    let mounted = true;
    (async () => {
      setLoadingVideos(true);
      try {
        const types = yogaCards.map((c) => c.id);
        const results = await Promise.all(
          types.map((t) => getCurrentVideo(id, t).catch(() => null)),
        );
        if (!mounted) return;
        const map = {};
        types.forEach((t, i) => {
          map[t] = results[i];
        });
        setVideosByType(map);
      } finally {
        if (mounted) setLoadingVideos(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id, typesReady, yogaCards]);

  // 📥 Load next appointment (once on mount)
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        // fetch ALL appointments so cancelled/completed free consults still hold a card
        const result = await listMyAppointments({
          bucket: "all",
          limit: 50,
        });
        if (!mounted) return;
        const appointments = result?.appointments || [];

        // free-consult appointments for THIS program (any state) → fill cards, oldest first
        //
        const planAppts = appointments
          .filter((a) => a.paidWithPlanCredit && a.platform === id)
          .sort((a, b) => {
            const aCancelled = a.status === "cancelled" ? 1 : 0;
            const bCancelled = b.status === "cancelled" ? 1 : 0;
            // active cards first; cancelled pushed to the end
            if (aCancelled !== bCancelled) return aCancelled - bCancelled;
            // within the same group, keep chronological order
            return new Date(a.scheduledAt) - new Date(b.scheduledAt);
          });
        setUpcomingAppointments(planAppts);

        // upcoming (any booking, not cancelled) → separate "Upcoming Appointment" card
        const upcoming = appointments
          .filter(
            (a) =>
              new Date(a.scheduledAt) >= new Date() &&
              ["pending", "confirmed"].includes(a.status),
          )
          .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
        setNextAppointment(upcoming[0] || null);
        setAllUpcoming(upcoming);
      } catch (err) {
        console.error("Failed to load appointments:", err);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  // 📥 Load per-card free consultations for THIS program
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await fetchMyFreeConsultCards(id);
        if (!mounted) return;
        setConsultCards(data?.cards || []);
        setBookableCount(data?.bookableCount || 0);
      } catch {
        // soft fail — section just shows nothing extra
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  // 📥 Load the logged-in user's name + plan free-consult credits for the greeting/cards
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const profile = await fetchMyProfile();
        if (mounted) {
          setUserName(profile?.fullName || profile?.nickName || "");
          // read only THIS program's plan credits from the per-program map
          setPlanCreditsLeft(profile?.planFreeConsults?.[id] || 0);

          // 🎂 birthday popup — show once per birthday per session
          if (profile?.dob) {
            const dob = new Date(profile.dob);
            const now = new Date();
            const isBirthday =
              !isNaN(dob.getTime()) &&
              dob.getUTCMonth() === now.getUTCMonth() &&
              dob.getUTCDate() === now.getUTCDate();
            if (isBirthday) {
              const sessionTag = (
                localStorage.getItem("token") ||
                sessionStorage.getItem("token") ||
                ""
              ).slice(-12);
              const bdayKey = `birthdayPopupShown_${id}_${sessionTag}`;
              if (sessionStorage.getItem(bdayKey) !== "1") {
                setBirthdayPopupOpen(true);
                sessionStorage.setItem(bdayKey, "1");
              }
            }
          }
        }
      } catch {
        // soft fail — greeting shows without a name
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // 📥 Load active subscription → compute free-consult entitlement + expiry popup
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetchMySubscription(id);
        const sub = res?.subscription || null;
        if (!mounted) return;
        setEntitlement(entitlementFromSubscription(sub));
        setTrialDaysLeft(sub?.isTrial ? sub.daysUntilExpiry : null);

        // 🔔 show expiry popup ONCE per session (not on every refresh/visit)
        const sessionTag = (
          localStorage.getItem("token") ||
          sessionStorage.getItem("token") ||
          ""
        ).slice(-12);
        const popupKey = `expiryPopupShown_${id}_${sessionTag}`;
        const alreadyShown = sessionStorage.getItem(popupKey) === "1";
        if (
          !alreadyShown &&
          sub?.isActive &&
          typeof sub.daysUntilExpiry === "number" &&
          sub.daysUntilExpiry <= 7 &&
          !res?.pendingRenewal
        ) {
          // store it but only OPEN after the birthday popup is dismissed (birthday has priority)
          setExpiryInfo({
            daysLeft: sub.daysUntilExpiry,
            endDate: sub.endDate,
            programName: sub.programName,
            isTrial: !!sub.isTrial,
          });
          sessionStorage.setItem(popupKey, "1"); // mark shown for this session
          // open immediately only if no birthday popup is up
          setExpiryPopupOpen(true);
        }
      } catch {
        // soft fail — no cards shown if subscription can't load
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  // ▶️ Start a queue: open the YouTube video AND begin the 24hr countdown.
  // Visiting the video IS the trigger — no separate "Mark Complete" needed.
  const handleStart = (type) => {
    const data = videosByType[type];
    if (!data?.video?.videoUrl) {
      toast.error(`No ${yogaCards.find((c) => c.id === type)?.bold || YOGA_TYPES[type]?.label || "yoga"} video available yet.`);
      return;
    }

    // Open synchronously (inside the click handler) so it isn't popup-blocked.
    window.open(data.video.videoUrl, "_blank", "noopener,noreferrer");

    // Already watched today → just reopened it, nothing to advance.
    if (data.completedToday) return;

    // Start the countdown: marking complete advances the queue for tomorrow.
    setStartingType(type);
    (async () => {
      try {
        await markVideoComplete(data.video._id);
        // Refresh this queue so the UI reflects "watched today";
        // the next video unlocks on the next day's visit.
        const refreshed = await getCurrentVideo(id, type).catch(() => ({
          ...data,
          completedToday: true,
        }));
        setVideosByType((prev) => ({ ...prev, [type]: refreshed }));
      } catch (err) {
        // Soft fail — the user still got the video open.
        console.error("Failed to start countdown:", err);
      } finally {
        setStartingType(null);
      }
    })();
  };

  // 🩺 free consultations status line under the greeting — one message per case
  const consultSummary = summarizeConsultCards(consultCards);
  // ⏩ the single consultation that can be booked ahead (first one only), or null
  const advanceCard = advanceBookableCard(consultCards);
  const goConsults = () => consultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const goPlans = () => navigate(`/programs/${id}/tenure`, { state: { canGoBack: true } });
  const consultChip = (() => {
    const s = consultSummary;
    // trial (or no cards yet on a trial) → invite to unlock the first one
    if (typeof trialDaysLeft === "number" && s.total === 0) {
      return { text: "Unlock your 1st free doctor consultation with a plan", action: "View Plans", onClick: goPlans, locked: true };
    }
    if (s.total === 0) return null; // still loading, or this plan has no free consultations
    const usedAny = s.completed + s.booked + s.cancelled + s.expired > 0;
    if (s.ready > 0) {
      const text =
        s.ready === 1
          ? `Your ${usedAny ? "next" : "1st"} free consultation is ready to book${s.readyUntil ? ` (until ${formatShortDate(s.readyUntil)})` : ""}`
          : `${s.ready} free consultations ready to book`;
      return { text, action: "Book now", onClick: () => navigate("/book-doctor") };
    }
    if (s.booked > 0 && s.nextBooked) {
      return { text: `Free consultation booked: ${formatAppointmentDate(s.nextBooked.scheduledAt)}`, action: "View", onClick: goConsults };
    }
    if (s.locked > 0 && s.nextUnlock) {
      // ⏩ nothing ready or booked → the next one can be booked ahead, for a date from nextUnlock
      if (advanceCard) {
        return {
          text: `Book your ${usedAny ? "next" : "1st"} free consultation in advance, for a date from ${formatShortDate(s.nextUnlock)}`,
          action: "Book now",
          onClick: () => navigate("/book-doctor"),
        };
      }
      return {
        text: `Your ${usedAny ? "next" : "1st"} free consultation unlocks on ${formatShortDate(s.nextUnlock)}`,
        action: "View",
        onClick: goConsults,
        locked: true,
      };
    }
    // nothing left to use
    return {
      text: `You've used all ${s.total} free consultation${s.total === 1 ? "" : "s"}`,
      action: "Book a doctor",
      onClick: () => navigate("/book-doctor"),
    };
  })();

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex flex-col">
      {/* 🎂 BIRTHDAY WISH POPUP (manual close; theme-neutral so it pastes into any program) */}
      {birthdayPopupOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md px-6 py-8 sm:px-8 text-center relative overflow-hidden">
            {/* festive top band */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-pink-400 via-amber-400 to-purple-500" />

            <button
              type="button"
              onClick={() => setBirthdayPopupOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {/* cake illustration */}
            <img
              src="/images/birthday-cake.png"
              alt="Birthday cake"
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain mx-auto mb-4"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />

            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 mb-1">
              Happy Birthday{userName ? `, ${userName}` : ""}! 🎉
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed mb-5">
              Wishing you a day full of joy and good health. Thank you for being
              part of the {programTitle} family — here's to another year of
              progress and wellness! 🎂
            </p>

            <button
              type="button"
              onClick={() => setBirthdayPopupOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 px-7 py-2.5 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 transition-colors shadow-[0_6px_18px_rgba(168,85,247,0.3)]"
            >
              Thank you! 🎈
            </button>
          </div>
        </div>
      )}

      {/* 🔔 PLAN-EXPIRY WELCOME POPUP (auto-closes in 5s) — waits until birthday popup is closed */}
      {expiryPopupOpen && expiryInfo && !birthdayPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md px-7 py-8 text-center relative">
            <button
              type="button"
              onClick={closeExpiryPopup}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#EEF2FF] to-[#F5F7FF] flex items-center justify-center mx-auto mb-4 ring-8 ring-[#F5F7FF]/60">
              <Clock size={28} className="text-orange-500" />
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
              {expiryInfo.isTrial
                ? expiryInfo.daysLeft <= 0
                  ? "Your free trial ends today"
                  : expiryInfo.daysLeft === 1
                    ? "Your free trial ends tomorrow"
                    : `Your free trial ends in ${expiryInfo.daysLeft} days`
                : expiryInfo.daysLeft <= 0
                  ? "Your plan expires today"
                  : expiryInfo.daysLeft === 1
                    ? "Your plan expires tomorrow"
                    : `Your plan expires in ${expiryInfo.daysLeft} days`}
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed mb-5">
              {expiryInfo.isTrial
                ? `Upgrade to a full ${expiryInfo.programName} plan to keep your videos, progress tracking, and free consultations going without a break.`
                : `Renew your ${expiryInfo.programName} plan to keep your videos, progress tracking, and free consultations going without a break.`}
            </p>

            <button
              type="button"
              onClick={() => {
                closeExpiryPopup();
                navigate(expiryInfo.isTrial ? `/programs/${id}/tenure` : "/my-plans-and-billings", { state: { canGoBack: true } });
              }}
              className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors"
            >
              {expiryInfo.isTrial ? "Upgrade Now" : "Renew Now"}
            </button>
          </div>
        </div>
      )}

      {/* blink animation for active free-consult card border */}
      <style>{`
        @keyframes consultBlink {
          0%, 100% { border-color: #FED7AA; box-shadow: 0 0 0 0 rgba(249,115,22,0); }
          50% { border-color: #F97316; box-shadow: 0 0 0 4px rgba(249,115,22,0.15); }
        }
        .consult-blink { animation: consultBlink 1.4s ease-in-out infinite; }
      `}</style>
      <CustomerNavbar />

      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
          {/* ══════════════════════════════════════════════════ */}
          {/* 🆓 FREE TRIAL COUNTDOWN                             */}
          {/* ══════════════════════════════════════════════════ */}
          {typeof trialDaysLeft === "number" && (
            // 🎨 colour changes once 7 days are left, red in the last 3 (utils/trialUrgency)
            <div
              role={trialUrgency(trialDaysLeft) === "normal" ? undefined : "status"}
              className={`border rounded-2xl px-5 py-3 flex items-center justify-between gap-3 flex-wrap transition-colors ${trialTone(trialDaysLeft).box}`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${trialTone(trialDaysLeft).iconBg}`}>
                  <Clock size={15} className="text-white" />
                </div>
                <p className={`text-sm ${trialTone(trialDaysLeft).text}`}>
                  <span className="font-bold">Free Trial</span> —{" "}
                  <span className={trialUrgency(trialDaysLeft) === "normal" ? "" : `font-bold ${trialTone(trialDaysLeft).strong}`}>
                    {trialDaysText(trialDaysLeft)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/programs/${id}/tenure`, { state: { canGoBack: true } })}
                className={`text-xs font-semibold hover:underline flex-shrink-0 ${trialTone(trialDaysLeft).link}`}
              >
                Upgrade Now
              </button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════ */}
          {/* GREETING CARD + PROGRESS RING                      */}
          {/* ══════════════════════════════════════════════════ */}
          <div
            ref={topRef}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-7 sm:px-8"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              {/* Left */}
              <div className="flex-1 min-w-0">
                <p className="text-orange-500 font-semibold text-sm mb-1">
                  {programTitle}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#1F2937] leading-tight">
                  {getGreeting()},{" "}
                  <span className="text-orange-500">{userName || "there"}</span>
                </h2>
                <p className="text-gray-400 text-sm mt-1">
                  Let's track your wellness journey for today
                </p>
                {/* 🩺 free consultations status — one clear line for every case; same numbers as the section below */}
                {consultChip && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={consultChip.onClick}
                      className="inline-flex items-center gap-2 max-w-full rounded-full border border-orange-100 hover:border-orange-300 bg-orange-50 pl-1.5 pr-3.5 py-1.5 text-xs sm:text-sm font-semibold text-orange-700 text-left transition-colors"
                    >
                      <span className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
                        {consultChip.locked ? <Lock size={12} className="text-white" /> : <Stethoscope size={13} className="text-white" />}
                      </span>
                      <span>
                        {consultChip.text}
                        <span className="font-medium opacity-70"> · {consultChip.action}</span>
                      </span>
                    </button>
                  </div>
                )}
                {/* 📊 ring shown here on mobile only (below greeting) */}
                <div className="sm:hidden mt-5 flex justify-center">
                  <ProgressRing />
                </div>

                {/* Date box */}
                <button
                  onClick={() =>
                    showReport
                      ? reportRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                      : togglePanel("report")
                  }
                  className="mt-5 bg-[#FFF7ED] border border-[#E7EAF3] rounded-2xl px-4 py-3 inline-flex items-center gap-4 w-full sm:w-auto text-left hover:border-orange-500 transition-colors"
                >
                  <div>
                    <p className="text-xs text-[#9CA3AF] mb-0.5">Today</p>
                    <p className="font-bold text-[#1F2937] text-sm leading-tight">
                      {formatToday()}
                    </p>
                    <p className="text-xm text-[#76787c] mt-1">
                      Click to view your past logs
                    </p>
                  </div>
                  <img
                    src="/images/calendar.png"
                    alt="calendar"
                    className="w-20 h-20 object-contain shrink-0"
                  />
                </button>
                <div className="mt-5 flex items-center gap-2 sm:gap-3">
                  <button
                    onClick={() => togglePanel("add")}
                    className="flex flex-1 sm:flex-none min-w-0 items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap bg-orange-500 hover:bg-orange-600 text-white text-[13px] sm:text-sm font-semibold px-3 sm:px-6 py-2.5 rounded-full shadow-[0_8px_20px_rgba(91,79,247,0.22)] transition-all duration-200"
                  >
                    {showProgress ? <ChevronUp size={15} className="shrink-0 max-[379px]:hidden" /> : <Plus size={15} className="shrink-0 max-[379px]:hidden" />}
                    {showProgress ? "Hide Progress" : "Add Progress"}
                  </button>
                  <button
                    onClick={() => togglePanel("report")}
                    className="flex flex-1 sm:flex-none min-w-0 items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap bg-white border-2 border-orange-500 text-orange-600 hover:bg-orange-50 text-[13px] sm:text-sm font-semibold px-3 sm:px-6 py-2 rounded-full transition-all duration-200"
                  >
                    {showReport ? <ChevronUp size={15} className="shrink-0 max-[379px]:hidden" /> : <HistoryIcon size={15} className="shrink-0 max-[379px]:hidden" />}
                    {showReport ? "Hide Past Logs" : "View Past Logs"}
                  </button>
                </div>
              </div>

              {/* Right — progress ring (desktop only; mobile renders it under the greeting) */}
              <div className="shrink-0 mx-auto sm:mx-0 hidden sm:block">
                <ProgressRing />
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════ */}
          {/* 📈 INLINE ADD-PROGRESS (animated expand)            */}
          {/* ══════════════════════════════════════════════════ */}
          <div
            onPointerDown={bumpPanelIdle}
            onKeyDown={bumpPanelIdle}
            onInput={bumpPanelIdle}
            onWheel={bumpPanelIdle}
            onTouchMove={bumpPanelIdle}
          >
          <div
            ref={progressRef}
            className={`grid transition-all duration-300 ease-in-out ${
              showProgress && typeof trialDaysLeft !== "number"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="pt-1 pb-1">
                <p className="text-sm font-bold text-gray-800 mb-3 px-1">
                  Log Today's Progress
                </p>
                <HabitTrackerForm
                  programId={id}
                  onSaved={handleProgressSaved}
                />
              </div>
            </div>
          </div>

          {/* 📊 INLINE PAST LOGS — Progress Report (animated expand) */}
          <div
            ref={reportRef}
            inert={!showReport || typeof trialDaysLeft === "number"}
            className={`grid scroll-mt-24 transition-all duration-300 ease-in-out ${
              showReport && typeof trialDaysLeft !== "number"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              {reportKey > 0 && (
                <div className="pt-1 pb-1">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <p className="text-sm font-bold text-gray-800">Your Progress Report</p>
                    <button
                      onClick={() => togglePanel("report")}
                      className="text-xs font-semibold text-gray-500 hover:text-gray-800"
                    >
                      Close
                    </button>
                  </div>
                  <ProgressReportBody id={id} refreshKey={reportKey} />
                </div>
              )}
            </div>
          </div>
          </div>

          {/* ══════════════════════════════════════════════════ */}
          {/* 🧘 CHOOSE YOUR PRACTICE — 3 CARDS                  */}
          {/* ══════════════════════════════════════════════════ */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 pt-6">
              <p className="text-gray-800 font-bold text-base">
                Choose your practice for today
              </p>
              <p className="text-gray-400 text-xs mt-0.5">
                Pick a style and hit Start — your video opens and the next one
                unlocks at 4 AM tomorrow.
              </p>
            </div>

            <div className={`grid grid-cols-1 ${GRID_COLS[yogaCards.length] || "sm:grid-cols-2 lg:grid-cols-4"} sm:divide-x sm:divide-orange-200`}>
              {yogaCards.map((card) => {
                const data = videosByType[card.id];
                const video = data?.video;
                const completedToday = data?.completedToday;
                const dayIndex = data?.dayIndex;
                const busy = startingType === card.id;

                // Button label / state
                let btnLabel = "Start";
                if (loadingVideos) btnLabel = "Loading...";
                else if (!video) btnLabel = "Coming soon";
                else if (busy) btnLabel = "Opening...";
                else if (completedToday) btnLabel = "Watch Again";

                const disabled = loadingVideos || !video || busy;

                return (
                  <div
                    key={card.id}
                    className="flex flex-col items-center text-center px-4 sm:px-8 py-8 sm:py-10"
                  >
                    {/* Illustration */}
                    <div className="w-full h-32 sm:h-72 mb-5">
                      <img
                        src={card.image}
                        alt={card.bold}
                        className="w-full h-full object-contain mix-blend-multiply"
                      />
                    </div>

                    {/* Tagline */}
                    <p className="text-gray-400 text-xs sm:text-sm leading-snug">
                      {card.label}
                    </p>
                    <p className="text-gray-800 font-bold text-sm sm:text-base mt-0.5">
                      {card.bold}
                    </p>

                    {/* Current video hint (today's queue item) */}
                    {video ? (
                      <p className="text-[11px] text-gray-400 mt-1 line-clamp-1 max-w-[12rem]">
                        {dayIndex != null && (
                          <span className="font-semibold text-gray-500">
                            Day {String(dayIndex + 1).padStart(2, "0")} ·{" "}
                          </span>
                        )}
                        {video.title}
                      </p>
                    ) : (
                      !loadingVideos && (
                        <p className="text-[11px] text-gray-300 mt-1">
                          No video yet
                        </p>
                      )
                    )}

                    {/* CTA button */}
                    <button
                      onClick={() => handleStart(card.id)}
                      disabled={disabled}
                      className={`mt-4 inline-flex items-center gap-2 text-sm font-semibold px-10 sm:px-12 py-2.5 rounded-full transition-colors shadow-[0_4px_14px_rgba(249,115,22,0.25)] disabled:cursor-not-allowed disabled:opacity-60 ${
                        completedToday
                          ? "bg-green-500 hover:bg-green-600 text-white"
                          : "bg-orange-500 hover:bg-orange-600 text-white"
                      }`}
                    >
                      <Play size={13} fill="white" />
                      {btnLabel}
                    </button>

                    {/* Subtle note once watched today */}
                    {completedToday && (
                      <p className="text-[11px] text-gray-400 mt-2">
                        Next video unlocks tomorrow
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          
          {/* ══════════════════════════════════════════════════ */}
          {/* 🩺 FREE DOCTOR CONSULTATIONS (per-card system)     */}
          {/* ══════════════════════════════════════════════════ */}
          <div ref={consultRef} className="scroll-mt-24 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 bg-orange-50 rounded-lg flex items-center justify-center">
                <Stethoscope size={15} className="text-orange-500" />
              </div>
              <span className="font-semibold text-gray-800 text-sm">
                Your Free Consultations
              </span>
            </div>

            {consultCards.length === 0 ? (
              <div className="mt-4 bg-gray-50 rounded-xl px-5 py-4 text-center">
                <p className="text-sm text-gray-500">
                  {typeof trialDaysLeft === "number"
                    ? "You're on a free trial. Buy a plan to unlock your 1st free doctor consultation."
                    : "Buy a plan to unlock free doctor consultations."}
                </p>
                {typeof trialDaysLeft === "number" && (
                  <button
                    type="button"
                    onClick={() => navigate(`/programs/${id}/tenure`, { state: { canGoBack: true } })}
                    className="mt-3 inline-flex items-center justify-center px-5 py-2 rounded-full text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors"
                  >
                    View Plans
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 🔔 nudge — only if at least one card is bookable right now */}
                {bookableCount > 0 && (
                  <div className="mt-3 mb-4 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 flex items-center gap-2 shadow-[0_6px_18px_rgba(249,115,22,0.25)]">
                    <Gift size={16} className="text-white shrink-0" />
                    <p className="text-sm font-semibold text-white">
                      Book your free consultation
                      {bookableCount > 1 ? "s" : ""} before{" "}
                      {bookableCount > 1 ? "they expire" : "it expires"} (
                      {bookableCount} available now).
                    </p>
                  </div>
                )}

                {/* 🃏 cards grid — 2/row mobile, 3/row desktop; first 4 then Show all */}
                {(() => {
                  // sort: booked first → bookable-now → completed/cancelled/expired (used ones last)
                  const rank = (c) => {
                    const st = cardState(c);
                    if (st === "booked") return 0;
                    if (st === "ready") return 1;
                    if (st === "locked") return 2;
                    return 3; // completed / cancelled / expired
                  };
                  const sortedCards = [...consultCards].sort(
                    (a, b) => rank(a) - rank(b) || a.cardIndex - b.cardIndex
                  );
                  const visibleCards = showAllCards
                    ? sortedCards
                    : sortedCards.slice(0, 6);

                  const cardBase =
                    "rounded-2xl border-2 px-4 py-4 min-h-[120px] flex flex-col justify-center transition-all";

                  return (
                    <>
                     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mt-2">
                        {visibleCards.map((card) => {
                          const appt = card.appointment;
                          // live state: an "available" card whose window has ended counts as expired
                          const live = cardState(card);
                          const status = live === "ready" || live === "locked" ? "available" : live;

                          // 🎫 BOOKABLE card (available + window covers now)
                          if (live === "ready") {
                            return (
                              <button
                                key={card._id}
                                type="button"
                                onClick={() => navigate("/book-doctor")}
                                className={`${cardBase} text-left border-orange-200 bg-orange-50/40 hover:bg-orange-50 consult-blink`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
                                    <Stethoscope size={16} className="text-orange-600" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-gray-800">
                                      Free Consultation {card.cardIndex}
                                    </p>
                                    <p className="text-xs text-orange-600 font-medium mt-0.5">
                                      Tap to book →
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[10px] text-gray-400 mt-2">
                                  Valid until {formatShortDate(card.validUntil)}
                                </p>
                              </button>
                            );
                          }

                          // 🔒 NOT YET active (future window) — available but validFrom in future
                          // ⏩ BOOK IN ADVANCE — the first not-yet-open card, only while nothing is ready or booked.
                          // Book Doctor's calendar starts at the allowed date, and the server checks it again.
                          if (live === "locked" && advanceCard && String(advanceCard._id) === String(card._id)) {
                            return (
                              <button
                                key={card._id}
                                type="button"
                                onClick={() => navigate("/book-doctor")}
                                aria-label={`Book Free Consultation ${card.cardIndex} in advance, for a date from ${formatShortDate(card.validFrom)}`}
                                className={`${cardBase} text-left border-orange-200 bg-orange-50/40 hover:bg-orange-50`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
                                    <Calendar size={16} className="text-orange-600" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-gray-800">
                                      Free Consultation {card.cardIndex}
                                    </p>
                                    <p className="text-xs text-orange-600 font-medium mt-0.5">
                                      Book in advance →
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[10px] text-gray-400 mt-2">
                                  For a date from {formatShortDate(card.validFrom)} to {formatShortDate(card.validUntil)}
                                </p>
                              </button>
                            );
                          }

                          if (live === "locked") {
                            return (
                              <div
                                key={card._id}
                                className={`${cardBase} border-dashed border-gray-200 bg-gray-50/60 opacity-80`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-gray-200/70 flex items-center justify-center shrink-0">
                                    <Clock size={16} className="text-gray-400" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-gray-500">
                                      Consultation {card.cardIndex}
                                    </p>
                                    <p className="text-[11px] text-gray-400 mt-0.5">
                                      Unlocks {formatShortDate(card.validFrom)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          // ✅ BOOKED / COMPLETED / CANCELLED / EXPIRED → show appointment or status
                          const isCancelled = status === "cancelled";
                          const isCompleted = status === "completed";
                          const isExpired = status === "expired";
                          const canJoin =
                            status === "booked" &&
                            appt &&
                            !!appt.meetingLink &&
                            !!appt.meetingLinkSentAt;

                          const tone =
                            isCancelled || isExpired
                              ? { border: "border-gray-200", bg: "bg-gray-50", icon: "bg-gray-100", iconColor: "text-gray-400", badge: "text-gray-500 bg-gray-100", label: isExpired ? "Expired" : "Cancelled" }
                              : isCompleted
                              ? { border: "border-emerald-200", bg: "bg-emerald-50/50", icon: "bg-emerald-100", iconColor: "text-emerald-600", badge: "text-emerald-700 bg-emerald-100", label: "Completed" }
                              : { border: "border-emerald-200", bg: "bg-emerald-50/50", icon: "bg-emerald-100", iconColor: "text-emerald-600", badge: "text-emerald-700 bg-emerald-100", label: "Booked" };

                          return (
                            <div
                              key={card._id}
                              className={`${cardBase} ${tone.border} ${tone.bg} ${isCancelled || isExpired ? "opacity-80" : ""}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl ${tone.icon} flex items-center justify-center shrink-0`}>
                                  <Calendar size={16} className={tone.iconColor} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className={`text-sm font-bold truncate ${isCancelled || isExpired ? "text-gray-500 line-through" : "text-gray-800"}`}>
                                    {appt
                                      ? appt.doctorName || "Doctor"
                                      : `Consultation ${card.cardIndex}`}
                                  </p>
                                  <p className="text-xs text-gray-500 mt-0.5">
                                    {appt
                                      ? formatAppointmentDate(appt.scheduledAt)
                                      : isExpired
                                      ? "Not used in time"
                                      : ""}
                                  </p>
                                </div>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${tone.badge}`}>
                                  {tone.label}
                                </span>
                              </div>

                              {canJoin && (
                                <div className="mt-3 pt-3 border-t border-emerald-100 space-y-2">
                                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                                    <Video size={12} className="text-orange-500 shrink-0" />
                                    <a
                                      href={appt.meetingLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-orange-600 hover:underline truncate"
                                      title={appt.meetingLink}
                                    >
                                      {appt.meetingLink}
                                    </a>
                                  </div>
                                  <a
                                    href={appt.meetingLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors shadow-[0_4px_10px_rgba(249,115,22,0.25)]"
                                  >
                                    <Video size={12} />
                                    Join Now
                                  </a>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Show all / less toggle (only when some cards are hidden: first 6 shown) */}
                      {consultCards.length > 6 && (
                        <div className="flex justify-center mt-4">
                          <button
                            type="button"
                            onClick={() => setShowAllCards((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold text-orange-600 border border-orange-200 hover:bg-orange-50 transition-colors"
                          >
                            {showAllCards
                              ? "Show less"
                              : `Show all (${consultCards.length})`}
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </>
            )}
          </div>

          {/* ══════════════════════════════════════════════════ */}
          {/* 🎁 REFER & EARN — same section as the landing page */}
          {/* ══════════════════════════════════════════════════ */}
          <ReferAndEarnSection embedded progress={referProgress} />
          </div>
      </main>

      {/* 🔒 trial: Add Progress / View Past Logs → "buy a plan" screen (also when opened from the menu) */}
      {(trialLock || (showProgress && typeof trialDaysLeft === "number")) && (
        <TrialFeatureLockModal
          programId={id}
          feature={trialLock || "progress"}
          onClose={() => {
            setTrialLock(null);
            setShowProgress(false);
            setShowReport(false);
          }}
        />
      )}

      {/* 🎁 weekly "refer your friends" popup — members only, closes in 7 s */}
      <ReferPromoModal />

      <CustomerFooter />
    </div>
  );
}
