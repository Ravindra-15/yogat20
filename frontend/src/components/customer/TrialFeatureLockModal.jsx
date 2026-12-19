// 🔒 Shown to FREE-TRIAL users who tap "Add Progress": a sample preview of
// progress tracking (dummy data, not theirs) + "purchase a plan to unlock".
// The server refuses progress logging for trial users too (TRIAL_LOCKED).
import { Lock, X, TrendingUp, Droplets, Footprints, Moon } from "lucide-react";
import { useNavigate } from "react-router-dom";

const SAMPLE_WEEK = [40, 65, 55, 80, 70, 90, 75]; // % — illustration only
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const SAMPLE_HABITS = [
  { icon: Droplets, label: "Water", value: "2.5 L" },
  { icon: Footprints, label: "Steps", value: "8,200" },
  { icon: Moon, label: "Sleep", value: "7.5 h" },
];

export default function TrialFeatureLockModal({ onClose, programId = "yogat20" }) {
  const navigate = useNavigate();
  return (
    <div className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center px-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-lock-title"
        className="relative bg-white rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-5 right-5 text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>

        {/* 🖼️ sample preview (dummy data) behind a lock */}
        <div className="relative rounded-2xl border border-gray-100 bg-gray-50 p-4 mb-5 overflow-hidden" aria-hidden="true">
          <div className="blur-[1.5px] select-none">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={15} className="text-orange-500" />
              <span className="text-xs font-semibold text-gray-700">Weekly Progress</span>
            </div>
            <div className="flex items-end gap-2 h-20 mb-4">
              {SAMPLE_WEEK.map((h, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full rounded-t-md bg-orange-400/80" style={{ height: `${h}%` }} />
                  <span className="text-[10px] text-gray-400">{DAYS[i]}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_HABITS.map(({ icon: Icon, label, value }) => (
                <div key={label} className="bg-white rounded-xl border border-gray-100 px-2 py-2 text-center">
                  <Icon size={14} className="text-orange-500 mx-auto mb-1" />
                  <p className="text-[10px] text-gray-400">{label}</p>
                  <p className="text-xs font-bold text-gray-700">{value}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center bg-white/40">
            <div className="w-12 h-12 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-lg">
              <Lock size={22} />
            </div>
          </div>
        </div>

        <h2 id="trial-lock-title" className="text-xl font-bold text-gray-900 text-center mb-2">
          Track your progress with a plan
        </h2>
        <p className="text-sm text-gray-600 text-center leading-relaxed mb-5">
          Logging daily habits and seeing your weekly &amp; monthly progress is part of the full program.
          Purchase a plan to unlock it — your plan starts right away.
        </p>
        <button
          type="button"
          onClick={() => navigate(`/programs/${programId}/tenure`, { state: { canGoBack: true } })}
          className="w-full py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors"
        >
          View Plans
        </button>
        <button type="button" onClick={onClose} className="w-full mt-2 py-2.5 rounded-full text-sm font-medium text-gray-500 hover:text-gray-700">
          Maybe later
        </button>
      </div>
    </div>
  );
}
