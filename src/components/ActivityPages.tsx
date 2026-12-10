import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronDown, X } from 'lucide-react';
import {
  ATTENDANCE_TIERS,
  type AccountSummary,
  type ActivityBonusSummaryResponse,
  type AttendanceSummaryResponse,
  type ClaimableBonusItem,
} from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration } from './SharedIcons';

// =========================================================================
// 1. EXACT ACTIVITY QUICK ICONS (100% MATCH TO SCREENSHOT 1 — PURE SVG)
//    - Activity Award (Coral-red squircle + hanging star medal)
//    - Betting rebate (Amber-gold squircle + white cashback wallet/card)
//    - Super Jackpot  (Mint-teal squircle + white two-handled trophy cup)
//    - First gift     (Lavender-purple squircle + white ribbon gift box)
//    - Invite Wheel   (Warm coral-red squircle + segmented prize wheel)
// =========================================================================

export const ActivityAwardIconSvg: React.FC = () => (
  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="actAwardBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ff9a8b" />
        <stop offset="100%" stopColor="#ff5f6d" />
      </linearGradient>
      <linearGradient id="actAwardMedal" x1="24" y1="16" x2="24" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#ffd7d2" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#actAwardBg)" />
    {/* Top Medal Ribbon V-Strap */}
    <path d="M15 9H33L29.5 19.5H18.5L15 9Z" fill="#ffd9d4" fillOpacity="0.92" />
    <path d="M21 9H27L25.5 19.5H22.5L21 9Z" fill="#ff7477" fillOpacity="0.45" />
    {/* Circular Medallion */}
    <circle cx="24" cy="28.5" r="10.5" fill="url(#actAwardMedal)" />
    <circle cx="24" cy="28.5" r="8.2" stroke="#ff7c7d" strokeWidth="1.2" strokeOpacity="0.35" />
    {/* Center 5-Point Star */}
    <path
      d="M24 22.8L25.65 26.2L29.4 26.75L26.7 29.35L27.35 33.05L24 31.3L20.65 33.05L21.3 29.35L18.6 26.75L22.35 26.2L24 22.8Z"
      fill="#ff6e74"
    />
  </svg>
);

export const BettingRebateIconSvg: React.FC = () => (
  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="actRebateBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffd046" />
        <stop offset="100%" stopColor="#f2920f" />
      </linearGradient>
      <linearGradient id="actRebateCard" x1="10" y1="12" x2="38" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fff9e8" />
        <stop offset="100%" stopColor="#ffe1a8" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#actRebateBg)" />
    {/* Back Flap / Upper Card Rim */}
    <rect x="13" y="11" width="22" height="10" rx="3" fill="#ffe7b5" fillOpacity="0.8" />
    {/* Main Wallet / Rebate Card Body */}
    <rect x="10.5" y="15.5" width="27" height="20.5" rx="4.5" fill="url(#actRebateCard)" />
    {/* Left Cashback Emblem Square */}
    <rect x="14.5" y="21.5" width="6.5" height="6.5" rx="1.6" fill="#f7a224" />
    {/* Right Clasp Tab */}
    <path d="M27.5 21H37.5V29.5H27.5C25.3 29.5 23.5 27.7 23.5 25.5V25C23.5 22.8 25.3 21 27.5 21Z" fill="#f59a16" />
    <circle cx="28.3" cy="25.25" r="2.1" fill="#fff8e6" />
  </svg>
);

export const SuperJackpotIconSvg: React.FC = () => (
  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="actJackpotBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#46ebb0" />
        <stop offset="100%" stopColor="#0fb594" />
      </linearGradient>
      <linearGradient id="actTrophyBody" x1="24" y1="11" x2="24" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#c9fff0" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#actJackpotBg)" />
    {/* Left & Right Trophy Handles */}
    <path
      d="M16 14.5H12.5C11.1 14.5 10 15.6 10 17V18.5C10 21.6 12.4 24.1 15.5 24.4L17 24.5"
      stroke="#e3fff7"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M32 14.5H35.5C36.9 14.5 38 15.6 38 17V18.5C38 21.6 35.6 24.1 32.5 24.4L31 24.5"
      stroke="#e3fff7"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Trophy Cup */}
    <path
      d="M15.5 11.5H32.5V21C32.5 25.8 28.7 29.5 24 29.5C19.3 29.5 15.5 25.8 15.5 21V11.5Z"
      fill="url(#actTrophyBody)"
    />
    {/* Stem & Pedestal Base */}
    <rect x="21.8" y="28.8" width="4.4" height="5.2" fill="#dcfff5" />
    <path d="M16.5 34.5C16.5 33.4 17.4 32.5 18.5 32.5H29.5C30.6 32.5 31.5 33.4 31.5 34.5V37H16.5V34.5Z" fill="#ffffff" />
    {/* Subtle Inner Shine */}
    <path d="M19.2 14.8V20.5" stroke="#18c79e" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.35" />
  </svg>
);

export const FirstGiftIconSvg: React.FC = () => (
  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="actFirstGiftBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ff9472" />
        <stop offset="100%" stopColor="#f9593b" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#actFirstGiftBg)" />
    {/* Gift Ribbon Bow Loops */}
    <path
      d="M24 16.5C24 16.5 20.8 10.5 17.5 11.5C15.2 12.2 15.6 15.6 18.5 16.5H24Z"
      fill="#efe6ff"
    />
    <path
      d="M24 16.5C24 16.5 27.2 10.5 30.5 11.5C32.8 12.2 32.4 15.6 29.5 16.5H24Z"
      fill="#efe6ff"
    />
    {/* Gift Box Lid */}
    <rect x="11" y="16.5" width="26" height="6.2" rx="2.2" fill="#ffffff" />
    {/* Gift Box Bottom */}
    <rect x="13" y="24" width="22" height="13.5" rx="2.5" fill="#f3ecff" />
    {/* Center Vertical Ribbon Cutout */}
    <rect x="22.1" y="16.5" width="3.8" height="21" fill="#f9593b" />
  </svg>
);

export const InviteWheelIconSvg: React.FC = () => (
  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="actWheelBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ff947d" />
        <stop offset="100%" stopColor="#ff5f57" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#actWheelBg)" />
    {/* Outer Wheel Rim */}
    <circle cx="24" cy="25" r="13" fill="#fff5f2" />
    <circle cx="24" cy="25" r="10.4" fill="#ffd4c8" />
    {/* Alternating Wheel Pie Slices */}
    <path d="M24 25L24 14.6A10.4 10.4 0 0 1 33 19.8Z" fill="#ff7669" />
    <path d="M24 25L33 30.2A10.4 10.4 0 0 1 24 35.4Z" fill="#ff7669" />
    <path d="M24 25L15 30.2A10.4 10.4 0 0 1 15 19.8Z" fill="#ff7669" />
    {/* Decorative Rim Dots */}
    <circle cx="24" cy="13.3" r="1.1" fill="#ff6a5f" />
    <circle cx="34.1" cy="19.1" r="1.1" fill="#ff6a5f" />
    <circle cx="34.1" cy="30.9" r="1.1" fill="#ff6a5f" />
    <circle cx="24" cy="36.7" r="1.1" fill="#ff6a5f" />
    <circle cx="13.9" cy="30.9" r="1.1" fill="#ff6a5f" />
    <circle cx="13.9" cy="19.1" r="1.1" fill="#ff6a5f" />
    {/* Top Pointer Triangle */}
    <path d="M24 9.5L26.8 14.2H21.2L24 9.5Z" fill="#ffffff" />
    {/* Center Hub */}
    <circle cx="24" cy="25" r="3.6" fill="#ffffff" stroke="#ff6c60" strokeWidth="1.5" />
    <circle cx="24" cy="25" r="1.5" fill="#ff6c60" />
  </svg>
);

// =========================================================================
// SHARED GOLDEN STAR COIN SVG (Used in Attendance Days & Attendance History)
// =========================================================================
const GoldStarCoinSvg: React.FC<{ size?: number }> = ({ size = 38 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className="shrink-0">
    <defs>
      <linearGradient id="attCoinOuter" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffe985" />
        <stop offset="50%" stopColor="#fbbd2c" />
        <stop offset="100%" stopColor="#e5890a" />
      </linearGradient>
      <linearGradient id="attCoinInner" x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffd752" />
        <stop offset="100%" stopColor="#f49b17" />
      </linearGradient>
    </defs>
    <circle cx="20" cy="20" r="18" fill="url(#attCoinOuter)" />
    <circle cx="20" cy="20" r="14" fill="url(#attCoinInner)" stroke="#fff2b2" strokeWidth="1.6" />
    <path
      d="M20 11.2L22.55 16.45L28.35 17.3L24.15 21.35L25.15 27.1L20 24.35L14.85 27.1L15.85 21.35L11.65 17.3L17.45 16.45L20 11.2Z"
      fill="#fff6cc"
    />
  </svg>
);

// Day 7 Treasure Gift Box Illustration (Pure SVG)
const Day7GiftBoxSvg: React.FC = () => (
  <svg width="92" height="72" viewBox="0 0 112 86" fill="none" aria-hidden="true" className="shrink-0">
    <defs>
      <linearGradient id="day7BoxFront" x1="16" y1="30" x2="88" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ff6e63" />
        <stop offset="100%" stopColor="#d92b3a" />
      </linearGradient>
      <linearGradient id="day7BoxLid" x1="12" y1="18" x2="92" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ff8878" />
        <stop offset="100%" stopColor="#eb3d48" />
      </linearGradient>
      <linearGradient id="day7Ribbon" x1="48" y1="12" x2="62" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fff0a6" />
        <stop offset="100%" stopColor="#f7a81b" />
      </linearGradient>
    </defs>
    {/* Soft Glow Shadow */}
    <ellipse cx="56" cy="78" rx="42" ry="6" fill="#ffffff" fillOpacity="0.55" />
    {/* Floating Gold Coins */}
    <circle cx="19" cy="26" r="7" fill="#ffc93c" stroke="#fff3b0" strokeWidth="1.4" />
    <circle cx="95" cy="30" r="6" fill="#ffb822" stroke="#fff3b0" strokeWidth="1.2" />
    <circle cx="91" cy="65" r="8" fill="#ffc93c" stroke="#fff3b0" strokeWidth="1.4" />
    {/* Ribbon Bow */}
    <path d="M56 26C56 26 42 8 34 15C29 19.5 37 26 46 26H56Z" fill="url(#day7Ribbon)" />
    <path d="M56 26C56 26 70 8 78 15C83 19.5 75 26 66 26H56Z" fill="url(#day7Ribbon)" />
    {/* Box Body */}
    <rect x="24" y="37" width="64" height="39" rx="6" fill="url(#day7BoxFront)" />
    {/* Box Lid */}
    <rect x="19" y="25" width="74" height="14" rx="4.5" fill="url(#day7BoxLid)" />
    {/* Gold Vertical & Horizontal Ribbons */}
    <rect x="50" y="25" width="12" height="51" fill="url(#day7Ribbon)" />
    <rect x="24" y="51" width="64" height="8" fill="url(#day7Ribbon)" fillOpacity="0.85" />
  </svg>
);

const formatInr = (val: number): string =>
  val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const ATTENDANCE_RULES = [
  'The higher the number of consecutive login days, the more rewards you get, up to 7 consecutive days',
  'During the activity, please check once a day',
  'Players with no deposit history cannot claim the bonus',
  'Deposit requirements must be met from day one',
  'The platform reserves the right to final interpretation of this activity',
  'When you encounter problems, please contact customer service',
];

// =========================================================================
// 2. ATTENDANCE PAGE (MAIN + GAME RULES + ATTENDANCE HISTORY)
// =========================================================================
interface AttendancePageProps {
  onBack: () => void;
  onAccountUpdated: (account: AccountSummary) => void;
  onBonusClaimed: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const AttendancePage: React.FC<AttendancePageProps> = ({
  onBack,
  onAccountUpdated,
  onBonusClaimed,
  setGlobalLoading,
  showToast,
}) => {
  const [subView, setSubView] = useState<'main' | 'rules' | 'history'>('main');
  const [data, setData] = useState<AttendanceSummaryResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAttendance = async (showLoader = true) => {
    if (showLoader) setGlobalLoading(true);
    try {
      const res = await api.getAttendanceSummary();
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      if (showLoader) setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAttendanceClick = async () => {
    if (isSubmitting) return;
    if (data?.checkedInToday) {
      showToast('Already checked in today');
      return;
    }

    setIsSubmitting(true);
    setGlobalLoading(true);
    try {
      const res = await api.checkInAttendance();
      setData(res.attendance);
      onAccountUpdated(res.account);
      onBonusClaimed();
      showToast(res.message);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Error 502\nConditions not met';
      showToast(rawMsg);
    } finally {
      setIsSubmitting(false);
      setGlobalLoading(false);
    }
  };

  const streak = data?.streak ?? 0;
  const totalAttendanceBonus = data?.totalAttendanceBonus ?? 0;
  const checkedInToday = data?.checkedInToday ?? false;
  const history = data?.history ?? [];

  // -----------------------------------------------------------------------
  // SUB-VIEW A: GAME RULES (100% Match to Screenshot 3)
  // -----------------------------------------------------------------------
  if (subView === 'rules') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
          <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back"
              className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Game Rules</h1>
          </header>

          <div className="px-3 pt-3 flex flex-col gap-4">
            {/* 3-Column Attendance Tiers Table */}
            <div className="rounded-[10px] overflow-hidden shadow-md border border-[#efe3dc]/60">
              <div className="grid grid-cols-3 bg-[#fff4ef] text-[#1f2433] text-[12.5px] font-medium text-center py-2.5 px-2 leading-[1.25] items-center">
                <span>Continuous attendance</span>
                <span>Accumulated amount</span>
                <span>Attendance bonus</span>
              </div>

              {ATTENDANCE_TIERS.map((tier, idx) => (
                <div
                  key={tier.day}
                  className={`grid grid-cols-3 text-center py-3 px-2 text-[13px] tabular-nums ${
                    idx % 2 === 0 ? 'bg-[#ffffff]' : 'bg-[#fff4ef]'
                  }`}
                >
                  <span className="text-[#f9593b] font-normal">{tier.day}</span>
                  <span className="text-[#f9593b] font-normal">
                    ₹{formatInr(tier.requiredDeposit)}
                  </span>
                  <span className="text-[#f9593b] font-normal">
                    ₹{formatInr(tier.bonus)}
                  </span>
                </div>
              ))}
            </div>

            {/* Rules Card with Centered Slanted Top Ribbon Header */}
            <div className="rounded-[10px] bg-[#ffffff] pb-5 shadow-md overflow-hidden border border-[#efe3dc]/50">
              <div className="flex justify-center">
                <div
                  className="w-[62%] h-[34px] bg-[#fff4ef] flex items-center justify-center text-[#1f2433] text-[14.5px] font-semibold tracking-wide"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 91% 100%, 9% 100%)',
                  }}
                >
                  Rules
                </div>
              </div>

              <div className="px-4 pt-4 flex flex-col gap-3">
                {ATTENDANCE_RULES.map((rule) => (
                  <div key={rule} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-[7px] h-[7px] rotate-45 bg-[#f9593b] mt-[6px] shrink-0 block"
                    />
                    <p className="text-[#4a5163] text-[12.5px] leading-[1.5] font-normal">
                      {rule}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------------
  // SUB-VIEW B: ATTENDANCE HISTORY (100% Match to Screenshot 2)
  // -----------------------------------------------------------------------
  if (subView === 'history') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
          <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back"
              className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">
              Attendance history
            </h1>
          </header>

          <div className="px-3 pt-3 flex flex-col gap-2.5 flex-1">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-[8px] bg-[#ffffff] px-3.5 py-3 flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="text-[#1f2433] text-[13.5px] font-normal leading-snug truncate">
                    Continuous attendance{item.day}Day
                  </div>
                  <div className="text-[#6d7485] text-[11.5px] mt-1 tabular-nums">
                    {item.createdAt}
                  </div>
                </div>

                {/* Cyan-Blue Pill with Golden Star Coin SVG & Reward Number */}
                <div className="h-[24px] min-w-[116px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] px-1 flex items-center relative shrink-0 shadow-sm">
                  <GoldStarCoinSvg size={18} />
                  <span className="flex-1 text-center pr-3 text-white text-[13px] font-medium tabular-nums leading-none">
                    {Number.isInteger(item.amount) ? item.amount : item.amount.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}

            {/* Matches Screenshot 2 & User instruction: "if nothing history show no more" */}
            <div className="py-4 text-center text-[#6d7485] text-[13px] font-normal">
              No more
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------------
  // MAIN ATTENDANCE VIEW (Banner Image + Overlaid Text & Buttons + 7 Days)
  // -----------------------------------------------------------------------
  const firstSixTiers = ATTENDANCE_TIERS.slice(0, 6);
  const seventhTier = ATTENDANCE_TIERS[6];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Top Navy Navigation Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Attendance</h1>
        </header>

        {/* Red Hero Banner Image with All Text & Action Buttons Overlaid */}
        <div className="relative w-full overflow-hidden shrink-0 bg-[#fa0a08]">
          <img
            src="/assets/attendance-banner.png"
            alt="Attendance bonus banner"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-[256px] object-cover object-right block select-none"
            onError={(e) => {
              e.currentTarget.src =
                'https://i.ibb.co/n88K238b/file-00000000635c821186e4fdb23a508d52.png';
            }}
          />

          {/* Subtle Left Readability Scrim so overlaid text is razor-sharp without dulling calendar art */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#ee0b08]/85 via-[#ee0b08]/35 to-transparent pointer-events-none"
          />

          {/* Overlaid Banner Content */}
          <div className="absolute inset-0 px-4 pt-3.5 pb-3.5 flex flex-col justify-between">
            <div className="max-w-[66%]">
              <h2 className="text-[#1f2433] text-[19px] font-bold leading-tight tracking-tight drop-shadow-sm">
                Attendance bonus
              </h2>
              <p className="mt-1 text-[#1f2433] text-[11.5px] leading-[1.35] font-normal">
                Get rewards based on consecutive login days
              </p>

              {/* White Slanted Consecutive Days Ribbon */}
              <div
                className="mt-2.5 inline-flex items-baseline gap-1 bg-white pl-3 pr-5 py-1.5 shadow-sm"
                style={{
                  clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)',
                }}
              >
                <span className="text-[#ef2e24] text-[11.5px] font-medium leading-none">
                  Attended consecutively
                </span>
                <span className="text-[#ef2e24] text-[15px] font-extrabold leading-none tabular-nums">
                  {streak}
                </span>
                <span className="text-[#ef2e24] text-[11.5px] font-medium leading-none">Day</span>
              </div>

              {/* Accumulated Bonus */}
              <div className="mt-2.5">
                <div className="text-[#1f2433] text-[11.5px] font-normal leading-tight">
                  Accumulated
                </div>
                <div className="text-[#1f2433] text-[20px] font-bold leading-tight mt-0.5 tabular-nums drop-shadow-sm">
                  ₹{formatInr(totalAttendanceBonus)}
                </div>
              </div>
            </div>

            {/* Bottom Two Action Buttons on the Banner Image */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSubView('rules')}
                className="h-[34px] rounded-full bg-gradient-to-r from-[#ffb649] to-[#ff7d1c] text-white text-[13px] font-medium shadow-[0_3px_10px_rgba(170,40,0,0.35)] active:scale-[0.98] transition-transform focus:outline-none"
              >
                Game Rules
              </button>
              <button
                type="button"
                onClick={() => setSubView('history')}
                className="h-[34px] rounded-full bg-gradient-to-r from-[#ffb649] to-[#ff7d1c] text-white text-[13px] font-medium shadow-[0_3px_10px_rgba(170,40,0,0.35)] active:scale-[0.98] transition-transform focus:outline-none"
              >
                Attendance history
              </button>
            </div>
          </div>
        </div>

        {/* 7-Day Attendance Reward Cards */}
        <div className="px-3 pt-3.5 flex flex-col gap-3">
          {/* Days 1 to 6 (3x2 Grid) */}
          <div className="grid grid-cols-3 gap-2.5">
            {firstSixTiers.map((tier) => {
              const isCompleted = streak >= tier.day;
              const isNextTarget = !checkedInToday && (data?.nextDay ?? 1) === tier.day;

              return (
                <div
                  key={tier.day}
                  className={`rounded-[10px] bg-[#ffffff] py-3 px-2 flex flex-col items-center justify-between text-center relative shadow-sm border ${
                    isCompleted
                      ? 'border-[#12b859]/70'
                      : isNextTarget
                      ? 'border-[#f9593b]'
                      : 'border-[#efe3dc]/50'
                  }`}
                >
                  {/* Top Reward Amount */}
                  <span className="text-[#1f2433] text-[14px] font-semibold leading-none tabular-nums">
                    ₹{formatInr(tier.bonus)}
                  </span>

                  {/* Center Coin Icon + Completed Check Badge */}
                  <div className="my-2.5 relative flex items-center justify-center">
                    <GoldStarCoinSvg size={38} />
                    {isCompleted && (
                      <span className="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full bg-[#12b859] border-2 border-[#efe3dc] flex items-center justify-center">
                        <svg width="10" height="10" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                          <path
                            d="M2.5 7.2L5.6 10.3L11.5 4"
                            stroke="#ffffff"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    )}
                  </div>

                  {/* Bottom Day Label */}
                  <span className="text-[#4a5163] text-[12px] font-normal leading-none">
                    {tier.day} Day
                  </span>
                </div>
              );
            })}
          </div>

          {/* Day 7 Full-Width Grand Reward Card */}
          {seventhTier && (
            <div
              className={`rounded-[10px] bg-[#ffffff] px-4 py-3.5 flex items-center justify-between shadow-sm border ${
                streak >= 7
                  ? 'border-[#12b859]/70'
                  : !checkedInToday && (data?.nextDay ?? 1) === 7
                  ? 'border-[#f9593b]'
                  : 'border-[#efe3dc]/50'
              }`}
            >
              <Day7GiftBoxSvg />
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <span className="text-[#1f2433] text-[17px] font-bold tabular-nums leading-tight">
                  ₹{formatInr(seventhTier.bonus)}
                </span>
                <span className="mt-1.5 text-[#4a5163] text-[13px] font-normal leading-none">
                  7 Day
                </span>
              </div>
            </div>
          )}

          {/* Primary Full-Width Attendance CTA Button */}
          <div className="pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleAttendanceClick}
              className={`w-full h-[44px] rounded-full text-white text-[15.5px] font-medium tracking-wide shadow-md active:scale-[0.99] transition-all focus:outline-none ${
                checkedInToday
                  ? 'bg-[#fff4ef] text-[#1f2433]'
                  : 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] shadow-[0_6px_18px_rgba(0,132,255,0.35)]'
              }`}
            >
              {checkedInToday ? 'Checked in today' : 'Attendance'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 3. BONUS DETAILS PAGE (100% Match to Screenshot 4 + Synced One-Time Claims)
// =========================================================================
const BONUS_FILTER_CATEGORIES = [
  'All',
  'Invitation Bonus',
  'Attendance Bonus',
  'VIP Level Reward',
  'VIP Monthly Reward',
] as const;

interface BonusDetailsPageProps {
  bonusSummary: ActivityBonusSummaryResponse | null;
  onBack: () => void;
  onRefreshData: () => Promise<void>;
  onAccountUpdated: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const BonusDetailsPage: React.FC<BonusDetailsPageProps> = ({
  bonusSummary,
  onBack,
  onRefreshData,
  onAccountUpdated,
  setGlobalLoading,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'collect' | 'received' | 'expired'>('collect');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  useEffect(() => {
    onRefreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredClaimable = useMemo(() => {
    const items = bonusSummary?.claimableBonuses ?? [];
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.type !== selectedCategory) return false;
      if (selectedDate && item.dateKey !== selectedDate) return false;
      return true;
    });
  }, [bonusSummary, selectedCategory, selectedDate]);

  const filteredReceived = useMemo(() => {
    const items = bonusSummary?.receivedBonuses ?? [];
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.type !== selectedCategory) return false;
      if (selectedDate && item.dateKey !== selectedDate) return false;
      return true;
    });
  }, [bonusSummary, selectedCategory, selectedDate]);

  const handleReceiveClaimable = async (item: ClaimableBonusItem) => {
    if (claimingId) return;
    setClaimingId(item.id);
    setGlobalLoading(true);
    try {
      if (item.kind === 'invitation' && typeof item.tier === 'number') {
        const res = await api.claimInvitationBonus(item.tier);
        onAccountUpdated(res.account);
        await onRefreshData();
        showToast(res.message || `Received ₹${formatInr(item.amount)}`);
      } else if (item.kind === 'vip_level' && typeof item.level === 'number') {
        const res = await api.claimVipLevelReward(item.level);
        onAccountUpdated(res.account);
        await onRefreshData();
        showToast(res.message || `Received ₹${formatInr(item.amount)}`);
      } else if (item.kind === 'vip_monthly') {
        const res = await api.claimVipMonthlyReward();
        onAccountUpdated(res.account);
        await onRefreshData();
        showToast(res.message || `Received ₹${formatInr(item.amount)}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim bonus');
      await onRefreshData();
    } finally {
      setClaimingId(null);
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Top Navy Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Bonus details</h1>
        </header>

        {/* Filter Row: All v | Choose a date v (Matches Screenshot 4) */}
        <div className="px-3 pt-3 grid grid-cols-2 gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowCategorySheet(true)}
            className="h-[38px] rounded-[6px] bg-[#ffffff] px-3 flex items-center justify-between text-[13px] text-[#f9593b] active:scale-[0.99] transition-transform focus:outline-none"
          >
            <span className="truncate">{selectedCategory}</span>
            <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0" />
          </button>

          <div className="relative h-[38px] rounded-[6px] bg-[#ffffff] px-3 flex items-center justify-between text-[13px] text-[#6d7485]">
            <span className={`truncate ${selectedDate ? 'text-[#f9593b]' : 'text-[#6d7485]'}`}>
              {selectedDate || 'Choose a date'}
            </span>
            <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Choose a date"
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </div>
        </div>

        {selectedDate && (
          <div className="px-3 pt-1.5 flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-[11.5px] text-[#f9593b] hover:text-[#f9593b]"
            >
              Clear date
            </button>
          </div>
        )}

        {/* 3-Tab Bar: To be collected | Received | Expired (Matches Screenshot 4) */}
        <div className="mt-2.5 grid grid-cols-3 border-b border-[#efe3dc] px-2 shrink-0">
          {(
            [
              { id: 'collect', label: 'To be collected' },
              { id: 'received', label: 'Received' },
              { id: 'expired', label: 'Expired' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2.5 text-[13.5px] font-normal transition-colors focus:outline-none whitespace-nowrap ${
                  isActive ? 'text-[#f9593b] font-medium' : 'text-[#6d7485] hover:text-[#f9593b]/90'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#f9593b]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Body Content */}
        <div className="px-3 pt-3 flex-1">
          {activeTab === 'collect' && (
            <>
              {filteredClaimable.length === 0 ? (
                <EmptyScrollIllustration label="No data" />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredClaimable.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc] px-3.5 py-3 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="min-w-0">
                        <div className="text-[#1f2433] text-[13.5px] font-medium truncate">
                          {item.type} · {item.title}
                        </div>
                        <div className="mt-1 text-[#fbbf24] text-[16px] font-bold tabular-nums leading-tight">
                          ₹{formatInr(item.amount)}
                        </div>
                      </div>

                      {/* Only Receive button (100% synced one-time claim with Commission Details) */}
                      <button
                        type="button"
                        disabled={claimingId === item.id}
                        onClick={() => handleReceiveClaimable(item)}
                        className="h-[34px] px-5 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[13px] font-medium shadow-[0_4px_12px_rgba(249,89,59,0.3)] active:scale-95 transition-transform focus:outline-none shrink-0"
                      >
                        {claimingId === item.id ? 'Receiving...' : 'Receive'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'received' && (
            <>
              {filteredReceived.length === 0 ? (
                <EmptyScrollIllustration label="No data" />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredReceived.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc]/70 px-3.5 py-3 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="min-w-0">
                        <div className="text-[#1f2433] text-[13.5px] font-medium truncate">
                          {item.type}
                        </div>
                        <div className="text-[#6d7485] text-[12px] truncate mt-0.5">
                          {item.detail}
                        </div>
                        <div className="text-[#6d7485] text-[11px] mt-1 tabular-nums">
                          {item.createdAt}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[#18c964] text-[15px] font-bold tabular-nums">
                          +₹{formatInr(item.amount)}
                        </div>
                        <div className="text-[#6d7485] text-[11px] mt-0.5">Received</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'expired' && <EmptyScrollIllustration label="No data" />}
        </div>
      </div>

      {/* Category Filter Bottom Sheet */}
      {showCategorySheet && (
        <div
          onClick={() => setShowCategorySheet(false)}
          className="fixed inset-0 z-[70] bg-black/60 flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-[16px] bg-[#ffffff] border-t border-[#efe3dc] p-4 pb-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe3dc]">
              <span className="text-[#1f2433] text-[15px] font-medium">Bonus Type</span>
              <button
                type="button"
                onClick={() => setShowCategorySheet(false)}
                aria-label="Close"
                className="text-[#6d7485] hover:text-[#f9593b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {BONUS_FILTER_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setShowCategorySheet(false);
                    }}
                    className={`h-[40px] rounded-[8px] px-3.5 text-left text-[13.5px] font-medium transition-colors ${
                      active
                        ? 'bg-[#f9593b] text-white'
                        : 'bg-[#fff4ef] text-[#f9593b] hover:bg-[#ffe8de]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
