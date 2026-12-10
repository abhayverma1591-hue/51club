import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  HelpCircle,
  Copy,
  Check,
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  Share2,
  RefreshCw,
} from 'lucide-react';
import { api } from '../services/api';
import { INVITE_WHEEL_CONFIG } from '../shared/financeTypes';
import type {
  InviteWheelStateResponse,
  WheelCashoutRecord,
} from '../shared/financeTypes';
import { UserAvatarCircle } from './SettingsCenterPage';
import { RectangularRefreshIcon } from './SharedIcons';

interface InviteWheelPageProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
  onRefreshAccount: () => Promise<void> | void;
}

const WHEEL_SEGMENTS = [
  { label: '₹500', icon: 'cashStack' as const, bg: '#fff8db', textColor: '#c93c0e' },
  { label: '₹80', icon: 'cashBundle' as const, bg: '#ffd159', textColor: '#a63608' },
  { label: '₹20', icon: 'coinStack' as const, bg: '#fff8db', textColor: '#c93c0e' },
  { label: '₹30', icon: 'coinPile' as const, bg: '#ffd159', textColor: '#a63608' },
  { label: '₹50', icon: 'cashBundle' as const, bg: '#fff8db', textColor: '#c93c0e' },
  { label: '₹0-10', icon: 'coinPair' as const, bg: '#ffd159', textColor: '#a63608' },
  { label: '₹5', icon: 'coinSingle' as const, bg: '#fff8db', textColor: '#c93c0e' },
  { label: '₹10', icon: 'coinPair' as const, bg: '#ffd159', textColor: '#a63608' },
];

function formatCountdownHms(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatMinutesSeconds(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const FlyingMoneySvg: React.FC<{ mirrored?: boolean }> = ({ mirrored = false }) => (
  <svg
    width="26"
    height="18"
    viewBox="0 0 32 22"
    fill="none"
    className={mirrored ? '-scale-x-100 shrink-0' : 'shrink-0'}
    aria-hidden="true"
  >
    <path
      d="M4 9C1 7 1 3 5 3C7.5 3 9 5.5 10.5 7.5"
      stroke="#ffe38c"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M28 9C31 7 31 3 27 3C24.5 3 23 5.5 21.5 7.5"
      stroke="#ffe38c"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <rect x="8" y="6" width="16" height="10" rx="2" fill="#2ecc71" stroke="#ffe38c" strokeWidth="1.3" />
    <circle cx="16" cy="11" r="2.6" fill="#fef08a" />
    <path d="M11 8.5H12.5M19.5 13.5H21" stroke="#14532d" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const GiftBoxSvg: React.FC<{
  opened: boolean;
  isSelected: boolean;
  isLoadingPulse?: boolean;
}> = ({ opened, isSelected, isLoadingPulse = false }) => (
  <svg
    viewBox="0 0 120 120"
    className={`w-[96px] h-[96px] select-none transition-transform duration-300 ${
      isLoadingPulse ? 'animate-pulse opacity-85' : ''
    } ${isSelected && opened ? 'scale-110' : ''}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="giftRedFront" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ff4757" />
        <stop offset="50%" stopColor="#dc1c2e" />
        <stop offset="100%" stopColor="#990d1b" />
      </linearGradient>
      <linearGradient id="giftRedSide" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#c81626" />
        <stop offset="100%" stopColor="#7a0914" />
      </linearGradient>
      <linearGradient id="giftLidGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ff6b78" />
        <stop offset="55%" stopColor="#e51d2e" />
        <stop offset="100%" stopColor="#a80f1d" />
      </linearGradient>
      <linearGradient id="ribbonGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fff7cc" />
        <stop offset="45%" stopColor="#ffd447" />
        <stop offset="100%" stopColor="#d98207" />
      </linearGradient>
      <radialGradient id="openBurstGlow" cx="50%" cy="45%" r="50%">
        <stop offset="0%" stopColor="#fff7b2" stopOpacity="1" />
        <stop offset="45%" stopColor="#ffae2b" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#ff4757" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Radial golden burst behind selected open box */}
    {opened && isSelected && <circle cx="60" cy="54" r="56" fill="url(#openBurstGlow)" />}

    {/* Ground shadow */}
    <ellipse cx="60" cy="106" rx="34" ry="7" fill="rgba(0,0,0,0.45)" />

    {/* Gift Box Body */}
    <rect x="24" y="48" width="72" height="54" rx="7" fill="url(#giftRedFront)" />
    <path d="M60 48H90C93.3 48 96 50.7 96 54V95C96 98.3 93.3 101 90 101H60V48Z" fill="url(#giftRedSide)" opacity="0.45" />

    {/* Vertical & Horizontal Gold Ribbons on Box Body */}
    <rect x="53" y="48" width="14" height="54" fill="url(#ribbonGold)" />
    <rect x="24" y="70" width="72" height="10" fill="url(#ribbonGold)" opacity="0.92" />

    {/* Sparkle rays when opened */}
    {opened && isSelected && (
      <g>
        <path d="M60 12L63 24L72 18L66 28L78 29L66 34L70 43L60 36L50 43L54 34L42 29L54 28L48 18L57 24Z" fill="#fff3a8" />
        <circle cx="34" cy="30" r="3" fill="#ffe57f" />
        <circle cx="88" cy="28" r="2.5" fill="#fff7cc" />
        <circle cx="82" cy="16" r="2" fill="#ffd447" />
      </g>
    )}

    {/* Lid + Bow (lifts & tilts when opened & selected) */}
    <g
      style={{
        transformOrigin: '60px 44px',
        transform: opened && isSelected ? 'translateY(-15px) rotate(-14deg)' : 'translateY(0px) rotate(0deg)',
        transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Left & Right Gold Bow Loops */}
      <path
        d="M60 36C51 20 33 21 35 32C37 40 50 39 60 37Z"
        fill="url(#ribbonGold)"
        stroke="#b56704"
        strokeWidth="1.2"
      />
      <path
        d="M60 36C69 20 87 21 85 32C83 40 70 39 60 37Z"
        fill="url(#ribbonGold)"
        stroke="#b56704"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="36" r="5.5" fill="#fff1a6" stroke="#c97a08" strokeWidth="1.4" />

      {/* Lid Box */}
      <rect x="19" y="36" width="82" height="17" rx="5" fill="url(#giftLidGrad)" />
      <rect x="53" y="36" width="14" height="17" fill="url(#ribbonGold)" />
      <rect x="22" y="38" width="76" height="3" rx="1.5" fill="rgba(255,255,255,0.28)" />
    </g>
  </svg>
);

const SegmentIconSvg: React.FC<{ kind: (typeof WHEEL_SEGMENTS)[number]['icon'] }> = ({ kind }) => {
  if (kind === 'cashStack') {
    return (
      <g transform="translate(-14, -10)">
        <rect x="2" y="5" width="24" height="13" rx="2.5" fill="#15803d" stroke="#bbf7d0" strokeWidth="1" />
        <rect x="4" y="2" width="24" height="13" rx="2.5" fill="#22c55e" stroke="#dcfce7" strokeWidth="1" />
        <rect x="12" y="2" width="6" height="13" fill="#fde047" />
        <circle cx="15" cy="8.5" r="2.2" fill="#166534" />
      </g>
    );
  }
  if (kind === 'cashBundle') {
    return (
      <g transform="translate(-13, -9)">
        <rect x="1" y="4" width="24" height="12" rx="2" fill="#16a34a" stroke="#dcfce7" strokeWidth="1" />
        <rect x="9" y="4" width="6" height="12" fill="#fef08a" />
        <circle cx="12" cy="10" r="2" fill="#15803d" />
      </g>
    );
  }
  if (kind === 'coinStack') {
    return (
      <g transform="translate(-12, -10)">
        <ellipse cx="12" cy="16" rx="9" ry="4" fill="#d97706" />
        <ellipse cx="12" cy="13" rx="9" ry="4" fill="#f59e0b" />
        <ellipse cx="12" cy="10" rx="9" ry="4" fill="#fbbf24" stroke="#fef08a" strokeWidth="0.9" />
        <ellipse cx="12" cy="7" rx="8.5" ry="3.5" fill="#fde047" />
      </g>
    );
  }
  if (kind === 'coinPile') {
    return (
      <g transform="translate(-14, -10)">
        <circle cx="9" cy="13" r="6" fill="#f59e0b" stroke="#fef08a" strokeWidth="1" />
        <circle cx="19" cy="13" r="6" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
        <circle cx="14" cy="7" r="6" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1" />
        <text x="14" y="10" textAnchor="middle" fontSize="7" fontWeight="800" fill="#92400e">₹</text>
      </g>
    );
  }
  if (kind === 'coinPair') {
    return (
      <g transform="translate(-13, -9)">
        <circle cx="9" cy="10" r="6.5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1" />
        <circle cx="17" cy="11" r="6.5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1" />
        <text x="17" y="14" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#92400e">₹</text>
      </g>
    );
  }
  return (
    <g transform="translate(-9, -9)">
      <circle cx="9" cy="9" r="7.5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.2" />
      <circle cx="9" cy="9" r="5" fill="#f59e0b" />
      <text x="9" y="12" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fef3c7">₹</text>
    </g>
  );
};

const EmptyHistoryScrollSvg: React.FC = () => (
  <svg width="160" height="120" viewBox="0 0 180 130" fill="none" aria-hidden="true">
    <ellipse cx="90" cy="106" rx="64" ry="14" fill="#ffffff" opacity="0.65" />
    <path
      d="M52 38C52 33.5817 55.5817 30 60 30H126C130.418 30 134 33.5817 134 38V88C134 94.6274 128.627 100 122 100H62C56.4772 100 52 95.5228 52 90V38Z"
      fill="#f9593b"
      opacity="0.7"
    />
    <path
      d="M64 30H122C125.314 30 128 32.6863 128 36V88C128 93.5228 123.523 98 118 98H68C62.4772 98 58 93.5228 58 88V36C58 32.6863 60.6863 30 64 30Z"
      fill="#6d7485"
      opacity="0.75"
    />
    <path d="M58 86C58 82.6863 60.6863 80 64 80H108V94C108 96.2091 106.209 98 104 98H64C60.6863 98 58 95.3137 58 92V86Z" fill="#f9593b" />
    <rect x="116" y="76" width="26" height="22" rx="4" fill="#f9593b" />
    <path d="M40 55L52 49L46 61L40 55Z" fill="#6d7485" opacity="0.85" />
    <path d="M46 61C60 72 78 69 92 56C106 43 122 44 138 56" stroke="#6d7485" strokeWidth="1.4" strokeDasharray="3 3" />
    <circle cx="42" cy="84" r="6" fill="#ffffff" />
    <rect x="40" y="90" width="4" height="10" rx="2" fill="#ffffff" />
    <circle cx="148" cy="82" r="5" fill="#ffffff" />
    <rect x="146" y="87" width="4" height="11" rx="2" fill="#ffffff" />
  </svg>
);

export const InviteWheelPage: React.FC<InviteWheelPageProps> = ({
  onBack,
  onShowToast,
  onRefreshAccount,
}) => {
  const [wheelState, setWheelState] = useState<InviteWheelStateResponse | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Gift Box Opening Phase State (only shown when server confirms box is not yet opened or timer expired)
  const [isOpeningBox, setIsOpeningBox] = useState(false);
  const [isGiftBoxesLoading, setIsGiftBoxesLoading] = useState(false);
  const [revealedBoxAmounts, setRevealedBoxAmounts] = useState<number[] | null>(null);
  const [revealedSelectedIndex, setRevealedSelectedIndex] = useState<number>(-1);
  const [showGiftStage, setShowGiftStage] = useState(false);

  // Wheel Spin Animation State
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinWinBanner, setSpinWinBanner] = useState<number | null>(null);
  const [displayedAmount, setDisplayedAmount] = useState<number>(0);
  const [ledTick, setLedTick] = useState(false);

  // Subviews & Modals
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCashoutHistory, setShowCashoutHistory] = useState(false);
  const [isSubmittingCashout, setIsSubmittingCashout] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Synchronized live clock
  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  const transitionTimerRef = useRef<number | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const autoFinalizeTriggeredRef = useRef(false);
  const expiredCycleHandledRef = useRef<string>('');

  const animateAmountTo = (fromVal: number, toVal: number, durationMs = 750) => {
    const startTime = performance.now();
    const diff = toVal - fromVal;
    if (Math.abs(diff) < 0.005) {
      setDisplayedAmount(toVal);
      return;
    }
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedAmount(Math.round((fromVal + diff * eased) * 100) / 100);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setDisplayedAmount(toVal);
      }
    };
    requestAnimationFrame(step);
  };

  const fetchWheelState = async (silent = false) => {
    if (!silent) {
      setIsInitialLoading(true);
      setLoadError('');
    }
    try {
      const data = await api.getWheelState();
      clockOffsetRef.current = data.serverNowMs - Date.now();
      setWheelState(data);
      setDisplayedAmount(data.currentAmount);

      const isCycleActiveAndClaimed =
        data.boxOpened &&
        (data.canCashOut || data.cycleExpiresAtMs <= 0 || data.serverNowMs < data.cycleExpiresAtMs);

      if (isCycleActiveAndClaimed) {
        // Already claimed and timer still active: go straight to Spin Wheel, never replay gift cards
        setShowGiftStage(false);
        setIsGiftBoxesLoading(false);
        if (!silent) setIsInitialLoading(false);
      } else {
        // Unclaimed or cycle timer completed: show 4 gift cards from the beginning
        setShowGiftStage(true);
        setRevealedBoxAmounts(null);
        setRevealedSelectedIndex(-1);
        if (!silent) {
          setIsInitialLoading(false);
          setIsGiftBoxesLoading(true);
          window.setTimeout(() => {
            setIsGiftBoxesLoading(false);
          }, 380);
        }
      }
    } catch (err) {
      if (!silent) {
        setIsInitialLoading(false);
        setLoadError(err instanceof Error ? err.message : 'Unable to load Invite Wheel');
      }
    }
  };

  useEffect(() => {
    fetchWheelState(false);
    return () => {
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  // 1-second live countdown ticker + auto-restart when cycle timer finishes + auto-finalize 10-min Processing cashout
  useEffect(() => {
    const interval = window.setInterval(() => {
      const syncedNow = Date.now() + clockOffsetRef.current;
      setNowMs(syncedNow);

      if (
        wheelState?.boxOpened &&
        !wheelState.canCashOut &&
        wheelState.cycleExpiresAtMs > 0 &&
        syncedNow >= wheelState.cycleExpiresAtMs &&
        expiredCycleHandledRef.current !== wheelState.cycleId
      ) {
        expiredCycleHandledRef.current = wheelState.cycleId;
        fetchWheelState(false);
        return;
      }

      if (wheelState?.cashouts?.length) {
        const hasReadyProcessing = wheelState.cashouts.some(
          (c) => c.status === 'Processing' && !c.credited && c.completeAfterMs > 0 && syncedNow >= c.completeAfterMs
        );
        if (hasReadyProcessing && !autoFinalizeTriggeredRef.current) {
          autoFinalizeTriggeredRef.current = true;
          fetchWheelState(true).then(() => {
            onRefreshAccount();
            autoFinalizeTriggeredRef.current = false;
          });
        }
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [wheelState]);

  // Chasing rim bulbs animation (faster during spin)
  useEffect(() => {
    const interval = window.setInterval(
      () => setLedTick((prev) => !prev),
      isSpinning ? 140 : 620
    );
    return () => window.clearInterval(interval);
  }, [isSpinning]);

  const wheelInviteLink = useMemo(() => {
    const code = wheelState?.wheelInviteCode || '';
    if (!code || typeof window === 'undefined') return '';
    return `${window.location.origin}/?wheelInviteCode=${encodeURIComponent(code)}`;
  }, [wheelState?.wheelInviteCode]);

  const handleSelectGiftBox = async (boxIndex: number) => {
    if (isInitialLoading || isGiftBoxesLoading || isOpeningBox || revealedBoxAmounts) return;
    setIsOpeningBox(true);
    try {
      const res = await api.openWheelGiftBox(boxIndex);
      clockOffsetRef.current = res.state.serverNowMs - Date.now();
      setRevealedSelectedIndex(res.selectedBoxIndex);
      setRevealedBoxAmounts(res.boxAmounts);
      setWheelState(res.state);

      // Show opened reward + other 3 gift boxes briefly, then transition smoothly to Invite Wheel
      transitionTimerRef.current = window.setTimeout(() => {
        setShowGiftStage(false);
        const startVal = Math.max(440, res.chosenAmount - 26);
        setDisplayedAmount(startVal);
        animateAmountTo(startVal, res.chosenAmount, 850);
      }, 2200);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to open gift box');
    } finally {
      setIsOpeningBox(false);
    }
  };

  const handleSpinWheel = async () => {
    if (!wheelState || isSpinning) return;
    if (wheelState.canCashOut) {
      onShowToast('You reached ₹500.00! Tap CASH OUT to claim.');
      return;
    }
    if (wheelState.spinsAvailable <= 0) {
      setShowInviteModal(true);
      onShowToast('No spins left. Invite friends via this page link to earn spins!');
      return;
    }

    setIsSpinning(true);
    setSpinWinBanner(null);

    try {
      const prevAmount = wheelState.currentAmount;
      const res = await api.spinInviteWheel();
      clockOffsetRef.current = res.state.serverNowMs - Date.now();

      // Calculate smooth forward clockwise rotation landing squarely on targetSegmentIndex at 12 o'clock
      const segmentAngle = 360 / WHEEL_SEGMENTS.length; // 45 deg
      const targetAngleMod = (360 - res.targetSegmentIndex * segmentAngle) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      let delta = targetAngleMod - currentMod;
      if (delta <= 0) delta += 360;
      // Add 6 full rotations for authentic wheel momentum
      const nextRotation = wheelRotation + 6 * 360 + delta;
      setWheelRotation(nextRotation);

      // Reveal win banner & roll amount up right as the wheel settles
      spinTimerRef.current = window.setTimeout(() => {
        setSpinWinBanner(res.rewardAmount);
        setWheelState(res.state);
        animateAmountTo(prevAmount, res.newTotal, 800);
        setIsSpinning(false);
      }, 4250);
    } catch (err) {
      setIsSpinning(false);
      onShowToast(err instanceof Error ? err.message : 'Unable to spin right now');
    }
  };

  const handleCashOutClick = async () => {
    if (!wheelState || isSubmittingCashout || isSpinning) return;

    if (wheelState.currentAmount < INVITE_WHEEL_CONFIG.TARGET_AMOUNT) {
      onShowToast(
        `Only ₹${wheelState.remainingTo500.toFixed(2)} left to reach ₹500.00. Invite friends to get spins!`
      );
      return;
    }
    if (wheelState.qualifiedInvites < wheelState.requiredInvites) {
      const leftFriends = wheelState.requiredInvites - wheelState.qualifiedInvites;
      onShowToast(
        `Invite ${leftFriends} more friend${leftFriends > 1 ? 's' : ''} (₹200 deposit + 3x bet) to cash out.`
      );
      setShowInviteModal(true);
      return;
    }

    setIsSubmittingCashout(true);
    try {
      const res = await api.requestWheelCashout();
      clockOffsetRef.current = res.state.serverNowMs - Date.now();
      setWheelState(res.state);
      setDisplayedAmount(0);
      setSpinWinBanner(null);
      setRevealedBoxAmounts(null);
      setRevealedSelectedIndex(-1);
      setShowGiftStage(true);
      onShowToast(res.message);
      setShowCashoutHistory(true);
      onRefreshAccount();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to submit cash out');
    } finally {
      setIsSubmittingCashout(false);
    }
  };

  const handleCopyText = async (text: string, type: 'link' | 'code') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (type === 'link') {
      setCopiedLink(true);
      onShowToast('Invite Wheel link copied! Share with friends.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      onShowToast('Invite Wheel code copied!');
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  // =========================================================================
  // SUBVIEW: WHEEL CASH OUT HISTORY (Matches Screenshot 1 exactly)
  // =========================================================================
  if (showCashoutHistory) {
    const cashouts: WheelCashoutRecord[] = wheelState?.cashouts || [];
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col">
          {/* Header */}
          <header className="sticky top-0 z-20 flex items-center justify-between h-[52px] px-3 bg-[#ffffff] shadow-sm">
            <button
              type="button"
              onClick={() => setShowCashoutHistory(false)}
              aria-label="Back to Invite Wheel"
              className="w-10 h-10 -ml-1 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
            </button>
            <h1 className="text-[16px] font-medium tracking-wide text-[#1f2433] whitespace-nowrap">
              Wheel Cash Out History
            </h1>
            <button
              type="button"
              onClick={() => fetchWheelState(true)}
              aria-label="Refresh history"
              className="w-10 h-10 -mr-1 flex items-center justify-center text-[#1f2433] hover:text-[#f9593b] focus:outline-none"
            >
              <RectangularRefreshIcon className="w-[18px] h-[14px]" />
            </button>
          </header>

          {/* Body */}
          {cashouts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center pt-16 px-6">
              <EmptyHistoryScrollSvg />
              <p className="mt-2 text-[#6d7485] text-[13px] font-normal">No data</p>
            </div>
          ) : (
            <div className="p-3.5 space-y-3 pb-10">
              {cashouts.map((item) => {
                const processingLeftMs =
                  item.status === 'Processing' && item.completeAfterMs > 0
                    ? Math.max(0, item.completeAfterMs - nowMs)
                    : 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#ffffff] border border-[#efe3dc] p-3.5 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#6d7485] font-medium">
                          Order ID: {item.id}
                        </p>
                        <p className="text-[19px] font-bold text-[#ffd85c] tabular-nums mt-0.5">
                          ₹{item.amount.toFixed(2)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                        {item.status === 'Pending' && (
                          <span className="flex items-center gap-1 text-[#fbbf24]">
                            <Clock className="w-3.5 h-3.5" />
                            Pending
                          </span>
                        )}
                        {item.status === 'Processing' && (
                          <span className="flex items-center gap-1 text-[#f9593b] tabular-nums">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Processing ({formatMinutesSeconds(processingLeftMs)})
                          </span>
                        )}
                        {item.status === 'Success' && (
                          <span className="flex items-center gap-1 text-[#34d399]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Success
                          </span>
                        )}
                        {item.status === 'Rejected' && (
                          <span className="flex items-center gap-1 text-[#fb7185]">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Rejected
                          </span>
                        )}
                      </div>
                    </div>

                    {item.status === 'Pending' && (
                      <p className="text-[11.5px] text-[#4a5163] leading-snug bg-[#faf5f2] rounded-lg px-2.5 py-2">
                        Awaiting admin review. Once approved, your reward enters a 10-minute automated processing window before crediting to your wallet.
                      </p>
                    )}

                    {item.status === 'Processing' && (
                      <p className="text-[11.5px] text-[#f9593b] leading-snug bg-[#faf5f2] rounded-lg px-2.5 py-2 tabular-nums">
                        Admin approved. Automated payout in progress — completes automatically in{' '}
                        <span className="font-bold text-[#1f2433]">
                          {formatMinutesSeconds(processingLeftMs)}
                        </span>
                        .
                      </p>
                    )}

                    {item.status === 'Success' && (
                      <p className="text-[11.5px] text-[#a7f3d0] leading-snug bg-[#faf5f2] rounded-lg px-2.5 py-2">
                        Credited ₹500.00 to your DMX CLUB wallet. Note: ₹{INVITE_WHEEL_CONFIG.CASHOUT_WITHDRAW_REQUIRED_BET.toLocaleString('en-IN')} in valid bets is required before withdrawing this bonus.
                      </p>
                    )}

                    {item.status === 'Rejected' && (
                      <div className="text-[11.5px] text-[#fecdd3] leading-snug bg-[#3a1936] rounded-lg px-2.5 py-2">
                        <span className="font-semibold text-[#fda4af]">Rejection Reason: </span>
                        {item.rejectReason || 'Did not meet verification criteria.'}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-[#6d7485] pt-1 border-t border-[#efe3dc] tabular-nums">
                      <span>Submitted: {item.createdAt}</span>
                      <span>Updated: {item.updatedAt}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // INITIAL STATE CHECK LOADER (Prevents flashing 4 gift boxes if already claimed)
  // =========================================================================
  if (isInitialLoading && !wheelState) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#faf5f2]">
        <div className="relative flex items-center justify-center w-[156px] h-[156px]">
          <svg
            className="absolute inset-0 w-full h-full animate-spin"
            style={{ animationDuration: '1.1s' }}
            viewBox="0 0 120 120"
            fill="none"
          >
            <defs>
              <linearGradient id="wheelBrandLoaderGrad" x1="15%" y1="95%" x2="95%" y2="25%">
                <stop offset="0%" stopColor="#ff9472" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#f9593b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
              stroke="url(#wheelBrandLoaderGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="113.5" cy="52.5" r="4.2" fill="#f9593b" />
          </svg>
          <img
            src="/assets/aistudio/1000126938_f5009c4d.png"
            alt="DMX CLUB"
            draggable={false}
            loading="eager"
            decoding="sync"
            className="w-[96px] h-auto object-contain select-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          />
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 0 & 1: 4 GIFT BOXES LOADING & SELECTION SCREEN (Only when unclaimed or expired)
  // =========================================================================
  if (showGiftStage || loadError) {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#000000] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#000000] text-white flex flex-col relative">
          {/* Top-left Back Button */}
          <div className="h-[52px] px-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-10 h-10 -ml-1 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                aria-label="Rules"
                className="w-9 h-9 flex items-center justify-center text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCashoutHistory(true)}
                aria-label="Wheel Cash Out History"
                className="w-9 h-9 flex items-center justify-center text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="13" y2="17" />
                </svg>
              </button>
            </div>
          </div>

          {loadError ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
              <AlertCircle className="w-10 h-10 text-[#ff5a5f] mb-3" />
              <p className="text-[#1f2433] text-sm mb-4">{loadError}</p>
              <button
                type="button"
                onClick={() => fetchWheelState(false)}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#ffda66] to-[#e5920e] text-[#5e2200] font-bold text-sm"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center pb-24 px-6">
              {/* "Cash everyday" Title with Flying Money SVGs */}
              <div className="flex items-center justify-center gap-2.5 mb-8">
                <FlyingMoneySvg />
                <h1 className="text-[20px] font-bold tracking-wide text-[#ffebb3]">
                  Cash everyday
                </h1>
                <FlyingMoneySvg mirrored />
              </div>

              {/* 2x2 Grid of 4 Red Gift Boxes */}
              <div className="grid grid-cols-2 gap-x-10 gap-y-8 w-full max-w-[290px] place-items-center">
                {[0, 1, 2, 3].map((idx) => {
                  const isSelected = revealedSelectedIndex === idx;
                  const revealedVal = revealedBoxAmounts ? revealedBoxAmounts[idx] : null;
                  const isOpened = Boolean(revealedBoxAmounts);

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isGiftBoxesLoading || isOpeningBox || isOpened}
                      onClick={() => handleSelectGiftBox(idx)}
                      aria-label={`Gift box ${idx + 1}`}
                      className={`relative flex flex-col items-center justify-center focus:outline-none transition-transform duration-300 ${
                        !isOpened && !isGiftBoxesLoading
                          ? 'hover:scale-105 active:scale-95 cursor-pointer'
                          : ''
                      } ${isOpened && !isSelected ? 'opacity-75' : 'opacity-100'}`}
                    >
                      {/* Rotating golden sunbeam glow behind selected box */}
                      {isOpened && isSelected && (
                        <div className="absolute -inset-4 pointer-events-none flex items-center justify-center">
                          <svg
                            viewBox="0 0 120 120"
                            className="w-36 h-36 animate-sunbeam-spin opacity-65"
                            aria-hidden="true"
                          >
                            {Array.from({ length: 12 }).map((_, rayIdx) => (
                              <polygon
                                key={rayIdx}
                                points="60,60 55,4 65,4"
                                fill="#ffd95a"
                                transform={`rotate(${rayIdx * 30} 60 60)`}
                              />
                            ))}
                          </svg>
                        </div>
                      )}

                      <div
                        className={!isOpened ? 'animate-gift-float' : ''}
                        style={{ animationDelay: `${idx * 0.25}s` }}
                      >
                        <GiftBoxSvg
                          opened={isOpened}
                          isSelected={isSelected}
                          isLoadingPulse={isGiftBoxesLoading}
                        />
                      </div>

                      {/* Revealed Amount Tag Underneath Each Gift Box */}
                      <div className="h-[26px] mt-1 flex items-center justify-center">
                        {revealedVal !== null && (
                          <span
                            className={`animate-gift-reveal tabular-nums text-[14px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              isSelected
                                ? 'bg-gradient-to-r from-[#ff4757] to-[#e11d2a] text-[#fff4b8] ring-1 ring-[#ffd85c] shadow-[0_0_16px_rgba(255,205,60,0.65)]'
                                : 'text-[#f8b4b4] text-[13px] font-semibold'
                            }`}
                          >
                            Rs{revealedVal.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Caption */}
              <p className="mt-7 text-[14px] font-medium text-[#1f2433] tracking-wide">
                {isGiftBoxesLoading
                  ? 'Loading gift rewards...'
                  : revealedBoxAmounts
                  ? `Congratulations! You won Rs${revealedBoxAmounts[revealedSelectedIndex]?.toFixed(2)}`
                  : isOpeningBox
                  ? 'Opening your gift...'
                  : 'Choose your reward'}
              </p>

              {revealedBoxAmounts && (
                <button
                  type="button"
                  onClick={() => {
                    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
                    setShowGiftStage(false);
                    if (wheelState) setDisplayedAmount(wheelState.currentAmount);
                  }}
                  className="mt-4 px-7 py-2 rounded-full bg-gradient-to-b from-[#ffe26a] to-[#e38c0f] text-[#5e2200] text-[13px] font-bold shadow-lg active:scale-95 transition-transform"
                >
                  Continue to Invite Wheel
                </button>
              )}
            </div>
          )}

          {/* Shared Rules Modal inside gift stage too */}
          {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: INVITE WHEEL MAIN SCREEN (Matches Video 0:08–0:21)
  // =========================================================================
  const remainingCycleMs = wheelState?.cycleExpiresAtMs
    ? Math.max(0, wheelState.cycleExpiresAtMs - nowMs)
    : INVITE_WHEEL_CONFIG.CYCLE_DURATION_MS;
  const remainingTo500 = wheelState?.remainingTo500 ?? Math.max(0, 500 - displayedAmount);
  const spinsAvailable = wheelState?.spinsAvailable ?? 0;
  const qualifiedInvites = wheelState?.qualifiedInvites ?? 0;
  const requiredInvites = wheelState?.requiredInvites ?? INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#b8141b] overflow-y-auto">
      <div
        className="w-full max-w-[430px] min-h-dvh text-[#1f2433] flex flex-col relative pb-10"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, #ff6338 0%, #df2326 38%, #c6171f 70%, #b5121a 100%)',
        }}
      >
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 h-[48px] px-3 flex items-center justify-between bg-[#d91f26]/85 backdrop-blur-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 -ml-1 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
          </button>

          <h1 className="text-[16px] font-semibold tracking-wide text-[#1f2433] whitespace-nowrap">
            Invite Wheel
          </h1>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              aria-label="Rules"
              className="w-9 h-9 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <HelpCircle className="w-[21px] h-[21px] stroke-[1.9]" />
            </button>
            <button
              type="button"
              onClick={() => setShowCashoutHistory(true)}
              aria-label="Wheel Cash Out History"
              className="w-9 h-9 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none relative"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="15" y2="13" />
                <line x1="8" y1="17" x2="12" y2="17" />
              </svg>
              {(wheelState?.cashouts?.some(
                (c) => c.status === 'Pending' || c.status === 'Processing'
              ) ??
                false) && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ffe45e]" />
              )}
            </button>
          </div>
        </header>

        {/* My Amount + 72-Hour Countdown + CASH OUT Pill */}
        <section className="flex flex-col items-center pt-2 px-4 relative z-10">
          <p className="text-[#1f2433] text-[12.5px] font-medium tabular-nums tracking-wide">
            My Amount({formatCountdownHms(remainingCycleMs)})
          </p>

          <div
            className="mt-0.5 text-[38px] font-extrabold leading-tight tabular-nums tracking-tight"
            style={{
              color: '#ffeb7a',
              textShadow: '0 3px 10px rgba(130, 18, 0, 0.45)',
            }}
          >
            ₹{displayedAmount.toFixed(2)}
          </div>

          <button
            type="button"
            disabled={isSubmittingCashout}
            onClick={handleCashOutClick}
            className={`mt-2 px-7 h-[34px] rounded-full text-[13px] font-extrabold tracking-wider uppercase transition-all active:scale-95 focus:outline-none whitespace-nowrap ${
              wheelState?.canCashOut
                ? 'bg-gradient-to-b from-[#fff099] via-[#ffc933] to-[#e68a00] text-[#702600] shadow-[0_4px_16px_rgba(255,212,60,0.65)] ring-2 ring-[#fff6bf]'
                : 'bg-gradient-to-b from-[#f3c65f]/90 via-[#d89834]/90 to-[#b5711d]/90 text-[#fff6d6] border border-[#ffe48f]/45 shadow-md'
            }`}
          >
            {isSubmittingCashout ? 'SUBMITTING...' : 'CASH OUT'}
          </button>
        </section>

        {/* Golden Spin Wheel Centerpiece + Red 3D Pedestal + Floating Gold Coins */}
        <section className="relative flex flex-col items-center mt-2 px-3 select-none">
          {/* Warm glow behind wheel */}
          <div
            className="absolute top-3 w-[310px] h-[310px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(255,222,102,0.5) 0%, rgba(255,148,46,0.22) 52%, rgba(217,31,38,0) 74%)',
            }}
          />

          {/* Floating Spin Win Callout (appears when spin finishes) */}
          {spinWinBanner !== null && (
            <div className="absolute top-[74px] z-30 pointer-events-none animate-gift-reveal">
              <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#ff4e1a] via-[#ff7b1c] to-[#ff4e1a] border-2 border-[#fff3a1] shadow-[0_6px_20px_rgba(0,0,0,0.45)] text-[#fff9d6] font-extrabold text-[15px] tabular-nums">
                +₹{spinWinBanner.toFixed(2)}
              </div>
            </div>
          )}

          {/* Wheel Container */}
          <div className="relative w-[294px] h-[294px] z-10 flex items-center justify-center">
            {/* Stationary Outer Gold & Red Rim with 16 Chasing Bulbs */}
            <svg
              viewBox="0 0 320 320"
              className="absolute inset-0 w-full h-full drop-shadow-[0_10px_20px_rgba(95,6,10,0.5)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="wheelOuterGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fff3b0" />
                  <stop offset="35%" stopColor="#ffc93c" />
                  <stop offset="70%" stopColor="#e68a00" />
                  <stop offset="100%" stopColor="#fff0a6" />
                </linearGradient>
                <linearGradient id="wheelInnerRedRing" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#e52421" />
                  <stop offset="100%" stopColor="#9c0c12" />
                </linearGradient>
              </defs>

              <circle cx="160" cy="160" r="156" fill="url(#wheelOuterGold)" />
              <circle cx="160" cy="160" r="147" fill="url(#wheelInnerRedRing)" stroke="#ffe588" strokeWidth="1.8" />

              {/* 16 Alternating Rim Bulbs */}
              {Array.from({ length: 16 }).map((_, idx) => {
                const angleRad = ((idx * 22.5 - 90) * Math.PI) / 180;
                const cx = 160 + 139.5 * Math.cos(angleRad);
                const cy = 160 + 139.5 * Math.sin(angleRad);
                const isLit = (idx % 2 === 0) === ledTick;
                return (
                  <g key={idx}>
                    {isLit && <circle cx={cx} cy={cy} r="6" fill="rgba(255,244,170,0.45)" />}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="3.4"
                      fill={isLit ? '#fffbe0' : '#ffba3b'}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Rotating 8-Segment Prize Disc */}
            <div
              className="w-[244px] h-[244px] rounded-full overflow-hidden relative z-10 shadow-inner"
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transition: isSpinning
                  ? 'transform 4.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                  : 'none',
              }}
            >
              <svg viewBox="0 0 260 260" className="w-full h-full">
                {WHEEL_SEGMENTS.map((seg, idx) => {
                  // Each segment spans 45 degrees; index 0 centered at -90 deg (12 o'clock)
                  const startDeg = -90 - 22.5 + idx * 45;
                  const endDeg = startDeg + 45;
                  const startRad = (startDeg * Math.PI) / 180;
                  const endRad = (endDeg * Math.PI) / 180;
                  const r = 129;
                  const x1 = 130 + r * Math.cos(startRad);
                  const y1 = 130 + r * Math.sin(startRad);
                  const x2 = 130 + r * Math.cos(endRad);
                  const y2 = 130 + r * Math.sin(endRad);
                  const midDeg = idx * 45;

                  return (
                    <g key={seg.label}>
                      <path
                        d={`M 130 130 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                        fill={seg.bg}
                        stroke="#f59e0b"
                        strokeWidth="1.2"
                      />
                      <g transform={`rotate(${midDeg} 130 130)`}>
                        <text
                          x="130"
                          y="31"
                          textAnchor="middle"
                          fontSize="13.5"
                          fontWeight="800"
                          fill={seg.textColor}
                        >
                          {seg.label}
                        </text>
                        <g transform="translate(130, 58)">
                          <SegmentIconSvg kind={seg.icon} />
                        </g>
                      </g>
                    </g>
                  );
                })}
                <circle cx="130" cy="130" r="128" fill="none" stroke="#ffd859" strokeWidth="3" />
              </svg>
            </div>

            {/* Winning Top Wedge Translucent Spotlight Beam (matches video 0:13–0:15) */}
            {(isSpinning || spinWinBanner !== null) && (
              <svg
                viewBox="0 0 260 260"
                className="absolute w-[244px] h-[244px] z-20 pointer-events-none"
                aria-hidden="true"
              >
                <path
                  d="M 130 130 L 81 12 A 128 128 0 0 1 179 12 Z"
                  fill="rgba(255,255,255,0.28)"
                  stroke="rgba(255,244,163,0.75)"
                  strokeWidth="1.5"
                />
              </svg>
            )}

            {/* Stationary Top 12-O'Clock Golden Pointer */}
            <svg
              width="32"
              height="36"
              viewBox="0 0 32 36"
              className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-30 drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)] pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="pointerGold" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fff7cc" />
                  <stop offset="55%" stopColor="#ffc526" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              <path
                d="M16 34L4 10C3 6 6.5 2 16 2C25.5 2 29 6 28 10L16 34Z"
                fill="url(#pointerGold)"
                stroke="#fffbe6"
                strokeWidth="1.8"
              />
              <circle cx="16" cy="11" r="4" fill="#e63926" />
            </svg>

            {/* Center Spin Hub Button (X1 / FREE SPIN) */}
            <button
              type="button"
              disabled={isSpinning}
              onClick={handleSpinWheel}
              aria-label={`Spin wheel, ${spinsAvailable} spins available`}
              className={`absolute z-30 w-[78px] h-[78px] rounded-full flex flex-col items-center justify-center focus:outline-none transition-transform ${
                isSpinning ? 'scale-95 cursor-wait' : 'active:scale-90 hover:scale-105 cursor-pointer'
              }`}
              style={{
                background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fff4cc 65%, #ffd25a 100%)',
                border: '4.5px solid #ffb923',
                boxShadow:
                  spinsAvailable > 0 && !isSpinning
                    ? '0 0 0 4px rgba(255,226,112,0.45), 0 6px 16px rgba(130,20,0,0.55)'
                    : '0 4px 12px rgba(100,14,0,0.5)',
              }}
            >
              <span className="text-[22px] font-black leading-none text-[#e0311d] tabular-nums">
                X{spinsAvailable}
              </span>
              <span className="mt-0.5 text-[8.5px] font-extrabold tracking-tight text-[#b83214] uppercase leading-none">
                {spinsAvailable > 0 ? 'FREE SPIN' : 'GET SPIN'}
              </span>
            </button>
          </div>

          {/* 3D Crimson Pedestal Base + Floating Gold Coins */}
          <div className="relative w-[300px] h-[44px] -mt-5 z-0 flex items-center justify-center">
            <svg viewBox="0 0 300 54" className="w-full h-full" aria-hidden="true">
              <defs>
                <linearGradient id="pedestalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#d92027" />
                  <stop offset="65%" stopColor="#990b13" />
                  <stop offset="100%" stopColor="#6b060c" />
                </linearGradient>
                <linearGradient id="pedestalRim" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#c41920" />
                  <stop offset="50%" stopColor="#ff6b4a" />
                  <stop offset="100%" stopColor="#c41920" />
                </linearGradient>
              </defs>
              <ellipse cx="150" cy="46" rx="108" ry="8" fill="rgba(75,0,4,0.55)" />
              <path
                d="M72 10H228L244 42C244 47 202 50 150 50C98 50 56 47 56 42L72 10Z"
                fill="url(#pedestalGrad)"
              />
              <ellipse cx="150" cy="12" rx="78" ry="8" fill="url(#pedestalRim)" opacity="0.7" />
            </svg>

            {/* Left Tilted Floating Gold Coin SVG */}
            <svg
              width="52"
              height="38"
              viewBox="0 0 60 44"
              className="absolute -left-1 -bottom-2 animate-coin-bob drop-shadow-[0_4px_8px_rgba(80,5,5,0.45)]"
              aria-hidden="true"
            >
              <ellipse cx="30" cy="24" rx="22" ry="12" transform="rotate(-18 30 24)" fill="#d97706" />
              <ellipse cx="29" cy="20" rx="22" ry="12" transform="rotate(-18 29 20)" fill="#fbbf24" stroke="#fff3a8" strokeWidth="1.6" />
              <ellipse cx="29" cy="20" rx="15" ry="7.5" transform="rotate(-18 29 20)" fill="#f59e0b" />
            </svg>

            {/* Right Flat Floating Gold Coin SVG */}
            <svg
              width="48"
              height="30"
              viewBox="0 0 56 36"
              className="absolute right-1 -bottom-2.5 animate-coin-bob drop-shadow-[0_4px_8px_rgba(80,5,5,0.45)]"
              style={{ animationDelay: '0.8s' }}
              aria-hidden="true"
            >
              <ellipse cx="28" cy="22" rx="21" ry="9" fill="#d97706" />
              <ellipse cx="28" cy="17" rx="21" ry="9" fill="#fde047" stroke="#fffbeb" strokeWidth="1.5" />
              <ellipse cx="28" cy="17" rx="14" ry="5.5" fill="#f59e0b" />
            </svg>
          </div>
        </section>

        {/* Primary CTA Button: INVITE FRIENDS TO GET SPIN */}
        <section className="px-5 mt-4 flex flex-col items-center relative z-10">
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="w-full max-w-[330px] h-[44px] rounded-full bg-gradient-to-b from-[#ffe473] via-[#f7b825] to-[#db8309] text-[#fffdf5] font-extrabold text-[14px] tracking-wide uppercase shadow-[0_5px_16px_rgba(120,18,0,0.45)] border border-[#fff2a8]/80 active:scale-[0.98] transition-transform flex items-center justify-center gap-2 focus:outline-none"
            style={{ textShadow: '0 1px 3px rgba(138,48,0,0.65)' }}
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>INVITE FRIENDS TO GET SPIN</span>
          </button>

          <p className="mt-2.5 text-[#1f2433] text-[12.5px] font-medium text-center tabular-nums">
            {wheelState?.canCashOut
              ? 'Target ₹500.00 reached! Tap CASH OUT above.'
              : `Only ₹${remainingTo500.toFixed(2)} left to get prize ₹500.00`}
          </p>

          <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[#ffdfad] tabular-nums">
            <span>
              Qualified friends: {qualifiedInvites}/{requiredInvites}
            </span>
            <span aria-hidden="true">·</span>
            <span>₹{INVITE_WHEEL_CONFIG.FRIEND_MIN_DEPOSIT} deposit + 3x bet each</span>
          </div>
        </section>

        {/* Record List Section (Matches Video 0:16–0:21) */}
        <section className="px-4 mt-5 flex-1">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-[#1f2433] text-[15px] font-bold tracking-wide">Record</h2>
            <button
              type="button"
              onClick={() => setShowCashoutHistory(true)}
              className="text-[12px] font-medium text-[#ffe396] hover:text-[#f9593b] transition-colors focus:outline-none"
            >
              Cash Out History
            </button>
          </div>

          <div className="divide-y divide-white/15">
            {(wheelState?.records || []).length === 0 ? (
              <div className="py-6 text-center text-[#6d7485] text-[12.5px]">
                No spin records yet for this round.
              </div>
            ) : (
              (wheelState?.records || []).map((rec) => (
                <div
                  key={rec.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatarCircle
                      avatarId={wheelState?.avatarId || 'avatar_1'}
                      size={30}
                    />
                    <div className="min-w-0">
                      <p className="text-[#1f2433] text-[13px] font-medium truncate">
                        {rec.memberName}
                      </p>
                      <p className="text-[#6d7485] text-[10.5px]">
                        {rec.source === 'gift_box'
                          ? 'Gift Box Reward'
                          : rec.source === 'invite_spin'
                          ? 'Friend Invite Spin'
                          : 'Free Spin'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[#ffe484] text-[13.5px] font-bold leading-tight">
                      Rs{rec.amount.toFixed(2)}
                    </p>
                    <p className="text-[#6d7485] text-[11px] leading-tight mt-0.5">
                      {rec.createdAt}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Rules Modal (Matches Screenshot 2 with DMX CLUB branding & corrected grammar) */}
        {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}

        {/* Dedicated Invite Wheel Link & 7-Friend Progress Modal */}
        {showInviteModal && wheelState && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 animate-backdrop-fade"
            onClick={() => setShowInviteModal(false)}
          >
            <div
              className="w-full max-w-[380px] rounded-2xl overflow-hidden bg-[#ffffff] border border-[#efe3dc] shadow-2xl animate-modal-pop"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Blue Header */}
              <div className="relative bg-gradient-to-r from-[#ff7e52] to-[#f2492d] px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-white" />
                  <h3 className="text-white text-[15px] font-bold">
                    Invite Friends to Get Spin
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  aria-label="Close invite modal"
                  className="w-8 h-8 flex items-center justify-center text-[#1f2433] hover:text-[#f9593b] focus:outline-none"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-3.5 max-h-[75dvh] overflow-y-auto">
                {/* Important separation notice */}
                <p className="text-[12px] text-[#f9593b] leading-relaxed bg-[#faf5f2] rounded-xl p-3">
                  Share <span className="font-bold text-[#ffd85c]">this Invite Wheel link</span> only.
                  Links from the Promotion page do not count toward Invite Wheel spins. Each of your{' '}
                  <span className="font-bold text-[#1f2433]">7 friends</span> must deposit at least{' '}
                  <span className="font-bold text-[#ffd85c]">₹200</span> and complete{' '}
                  <span className="font-bold text-[#ffd85c]">3x turnover (₹600 valid bets)</span>.
                </p>

                {/* Dedicated Link Box */}
                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#4a5163]">
                    Your Dedicated Invite Wheel Link
                  </label>
                  <div className="flex items-center gap-2 bg-[#faf5f2] border border-[#efe3dc] rounded-xl px-3 py-2">
                    <span className="text-[11.5px] text-[#1f2433] truncate flex-1 font-mono">
                      {wheelInviteLink}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(wheelInviteLink, 'link')}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#f9593b] hover:bg-[#f9593b] text-white text-[11.5px] font-semibold flex items-center gap-1 active:scale-95 transition-transform"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between bg-[#faf5f2] border border-[#efe3dc] rounded-xl px-3 py-2">
                    <span className="text-[11.5px] text-[#4a5163]">
                      Wheel Code:{' '}
                      <strong className="text-[#ffd85c] font-mono tracking-wider">
                        {wheelState.wheelInviteCode}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(wheelState.wheelInviteCode, 'code')}
                      className="text-[11.5px] font-semibold text-[#f9593b] hover:text-[#f9593b] flex items-center gap-1 focus:outline-none"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                    </button>
                  </div>
                </div>

                {/* 7-Friend Progress Slots */}
                <div>
                  <div className="flex items-center justify-between text-[12px] mb-2">
                    <span className="text-[#f9593b] font-semibold">7-Friend Task Progress</span>
                    <span className="text-[#ffd85c] font-bold tabular-nums">
                      {qualifiedInvites} / {requiredInvites} Qualified
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {Array.from({ length: requiredInvites }).map((_, i) => {
                      const done = i < qualifiedInvites;
                      return (
                        <div
                          key={i}
                          className={`h-8 rounded-lg flex items-center justify-center text-[11px] font-bold tabular-nums border ${
                            done
                              ? 'bg-[#15803d]/40 border-[#34d399] text-[#6ee7b7]'
                              : 'bg-[#faf5f2] border-[#efe3dc] text-[#6d7485]'
                          }`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Invited Friends Qualification List */}
                <div className="space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#f9593b]">
                    Invited Friends ({wheelState.referrals.length})
                  </p>
                  {wheelState.referrals.length === 0 ? (
                    <div className="rounded-xl bg-[#faf5f2] py-4 px-3 text-center text-[12px] text-[#6d7485]">
                      No friends registered via your Invite Wheel link in this round yet.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {wheelState.referrals.map((ref) => (
                        <div
                          key={ref.subUid}
                          className="rounded-xl bg-[#faf5f2] border border-[#efe3dc] px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-[#1f2433] truncate">
                              {ref.subMemberName}
                            </p>
                            <p className="text-[10.5px] text-[#6d7485] tabular-nums">
                              Deposit ₹{ref.depositTotal.toFixed(0)}/200 · Bet ₹{ref.betTotal.toFixed(0)}/600
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold shrink-0 ${
                              ref.qualified ? 'text-[#34d399]' : 'text-[#fbbf24]'
                            }`}
                          >
                            {ref.qualified ? 'Qualified' : 'In Progress'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyText(wheelInviteLink, 'link')}
                  className="w-full h-11 rounded-xl bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white font-bold text-[13.5px] shadow-md active:scale-[0.98] transition-transform"
                >
                  Copy Invite Wheel Link
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 animate-backdrop-fade"
    onClick={onClose}
  >
    <div
      className="w-full max-w-[348px] rounded-[12px] overflow-hidden bg-[#ffffff] border border-[#efe3dc] shadow-2xl animate-modal-pop"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Blue Header Matching Screenshot 2 */}
      <div className="bg-gradient-to-b from-[#ff7e52] to-[#f2492d] py-3 px-4 text-center">
        <h3 className="text-white text-[16px] font-bold tracking-wide">Rules</h3>
      </div>

      {/* Rules Body — High-Contrast Readable Text, Fixed Grammar, DMX CLUB Branding */}
      <div className="px-4 py-4 max-h-[62dvh] overflow-y-auto space-y-3 text-[12.5px] leading-[1.55] text-[#f9593b]">
        <p>
          <span className="font-bold text-[#ffd85c]">1.</span> Open any 1 of the 4 mystery gift boxes to start your round with an instant reward between ₹477.00 and ₹481.00 plus 1 free spin.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">2.</span> To reach the ₹500.00 cash-out target, invite 7 friends using the dedicated Invite Wheel link on this page. Invitations sent from the Promotion page do not count toward this activity.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">3.</span> Each invited friend must deposit at least ₹200 and complete a 3x betting turnover (₹600 in valid bets) to qualify and grant you an extra wheel spin.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">4.</span> The activity cycle lasts for 72 hours (3 days). If the task is not completed within 24 hours without qualifying progress, the accumulated rewards will reset and the activity will restart automatically.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">5.</span> Each user can enjoy 1 free spin opportunity per day (resets at 00:00 daily). Free spins award between ₹0.20 and ₹0.30.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">6.</span> Once your balance reaches ₹500.00 with 7 qualified friends, tap CASH OUT. Your request appears as Pending in Wheel Cash Out History. After admin approval, it shows Processing for 10 minutes before automatically completing as Success and crediting ₹500.00 to your wallet (or showing Rejected with a reason). You may then start a new round.
        </p>
        <p>
          <span className="font-bold text-[#ffd85c]">7.</span> The ₹500.00 Invite Wheel bonus cannot be withdrawn directly. You must complete ₹1,200 in valid bets before withdrawing these funds.
        </p>
        <div className="pt-1 border-t border-[#efe3dc] text-[#f9593b]">
          <p className="font-bold text-[#1f2433] mb-0.5">NOTE:</p>
          <p>
            The final interpretation of this activity is reserved by DMX CLUB. If you have any questions, please contact your agent or customer support.
          </p>
        </div>
      </div>

      {/* Bottom OK Button Matching Screenshot 2 */}
      <div className="px-4 pb-4 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="w-full h-[40px] rounded-[6px] bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white text-[14px] font-bold tracking-wider uppercase shadow-md active:scale-[0.98] transition-transform focus:outline-none"
        >
          OK
        </button>
      </div>
    </div>
  </div>
);
