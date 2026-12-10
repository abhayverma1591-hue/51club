import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { api } from '../services/api';
import {
  DEPOSIT_WHEEL_BANNER_URL,
  DEPOSIT_WHEEL_TIERS,
  type AccountSummary,
  type DepositWheelStateResponse,
} from '../shared/financeTypes';
import { EmptyScrollIllustration, RectangularRefreshIcon } from './SharedIcons';

interface DepositWheelPageProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
  onAccountUpdated: (updated: AccountSummary) => void;
  onRefreshAccount: () => Promise<void> | void;
}

type WheelSubView = 'main' | 'event-description' | 'activity-details' | 'activity-rules';

const WHEEL_SLICES = [
  { label: '₹5', bg: '#e46cf7' },
  { label: '₹20', bg: '#b97cff' },
  { label: '₹50', bg: '#42b4ff' },
  { label: '₹250', bg: '#28d7e8' },
  { label: '₹500', bg: '#5dd62b' },
  { label: '₹1,000', bg: '#ffe633' },
  { label: '₹10,000', bg: '#ff8b1a' },
  { label: '₹50,000', bg: '#ff6363' },
] as const;

export const DepositWheelPage: React.FC<DepositWheelPageProps> = ({
  onBack,
  onShowToast,
  onAccountUpdated,
  onRefreshAccount,
}) => {
  const [subView, setSubView] = useState<WheelSubView>('main');
  const [wheelState, setWheelState] = useState<DepositWheelStateResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [winCallout, setWinCallout] = useState<number | null>(null);
  const [ledTick, setLedTick] = useState(false);

  const onShowToastRef = useRef(onShowToast);
  onShowToastRef.current = onShowToast;
  const onAccountUpdatedRef = useRef(onAccountUpdated);
  onAccountUpdatedRef.current = onAccountUpdated;
  const onRefreshAccountRef = useRef(onRefreshAccount);
  onRefreshAccountRef.current = onRefreshAccount;
  const hasLoadedOnceRef = useRef(false);

  const loadWheelState = useCallback(async (silent = false): Promise<boolean> => {
    if (!silent) setIsLoading(true);
    try {
      const data = await api.getDepositWheelState();
      setWheelState(data);
      return true;
    } catch (err) {
      if (!silent) {
        onShowToastRef.current(err instanceof Error ? err.message : 'Unable to load Wheel Spin');
      }
      return false;
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasLoadedOnceRef.current) return;
    hasLoadedOnceRef.current = true;
    void loadWheelState(false);
  }, [loadWheelState]);

  useEffect(() => {
    const timer = window.setInterval(
      () => setLedTick((prev) => !prev),
      isSpinning ? 140 : 600
    );
    return () => window.clearInterval(timer);
  }, [isSpinning]);

  const handleRefreshRecharge = async () => {
    if (isRefreshing || isSpinning) return;
    setIsRefreshing(true);
    try {
      const [data] = await Promise.all([
        api.getDepositWheelState(),
        Promise.resolve(onRefreshAccountRef.current()),
      ]);
      setWheelState(data);
      setIsLoading(false);
      onShowToastRef.current('Refresh successfully');
    } catch (err) {
      onShowToastRef.current(
        err instanceof Error ? err.message : 'Unable to refresh right now'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSpinClick = async () => {
    if (isSpinning || isLoading) return;
    if (!wheelState || wheelState.spinsAvailable <= 0) {
      onShowToastRef.current('No spins left today. Deposit ₹500 or more to earn spins.');
      return;
    }

    setIsSpinning(true);
    setWinCallout(null);

    try {
      const res = await api.spinDepositWheel();
      const segmentAngle = 360 / WHEEL_SLICES.length; // 45 deg
      const targetAngleMod = (360 - res.targetSegmentIndex * segmentAngle) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      let delta = targetAngleMod - currentMod;
      if (delta <= 0) delta += 360;
      const nextRotation = wheelRotation + 6 * 360 + delta;
      setWheelRotation(nextRotation);

      window.setTimeout(() => {
        setWheelState(res.state);
        onAccountUpdatedRef.current(res.account);
        setWinCallout(res.rewardAmount);
        setIsSpinning(false);
        onShowToastRef.current(`Congratulations! You won ₹${res.rewardAmount.toFixed(2)}`);
      }, 4250);
    } catch (err) {
      setIsSpinning(false);
      onShowToastRef.current(err instanceof Error ? err.message : 'Unable to spin right now');
    }
  };

  // =========================================================================
  // SUBVIEW 1: EVENT DESCRIPTION
  // =========================================================================
  if (subView === 'event-description') {
    return (
      <div className="fixed inset-0 z-50 flex justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col">
          <header className="sticky top-0 z-20 h-[48px] px-3 bg-[#ffffff] flex items-center justify-between border-b border-[#efe3dc] shrink-0">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back to Wheel Spin"
              className="w-8 h-8 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h1 className="text-[16px] font-medium tracking-wide text-[#1f2433]">Event Description</h1>
            <span className="w-8" />
          </header>

          <div className="p-3 space-y-3 pb-10">
            {/* Activity time */}
            <div className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-sm border border-[#efe3dc]/60">
              <div className="flex items-center">
                <div className="bg-gradient-to-r from-[#ff7e52] to-[#f9593b] px-3.5 py-2 flex items-center gap-2 rounded-br-[18px] pr-8">
                  <span className="text-white text-[10px] leading-none">▶</span>
                  <span className="text-white text-[13.5px] font-semibold">Activity time</span>
                </div>
              </div>
              <div className="px-3.5 py-3 text-[#f9593b] text-[12.5px]">From now on</div>
            </div>

            {/* Validity period */}
            <div className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-sm border border-[#efe3dc]/60">
              <div className="flex items-center">
                <div className="bg-gradient-to-r from-[#ff7e52] to-[#f9593b] px-3.5 py-2 flex items-center gap-2 rounded-br-[18px] pr-8">
                  <span className="text-white text-[10px] leading-none">▶</span>
                  <span className="text-white text-[13.5px] font-semibold">Validity period</span>
                </div>
              </div>
              <div className="px-3.5 py-3 text-[#f9593b] text-[12.5px]">
                Official website notification shall prevail
              </div>
            </div>

            {/* Deposit eligibility highlight card */}
            <div className="rounded-[10px] bg-[#ffffff] px-3.5 py-3 shadow-sm border border-[#efe3dc]/60">
              <p className="text-[#f9593b] text-[12.5px] leading-[1.5]">
                Members whose single deposit amount or accumulated deposit amount reaches the set
                amount can participate in the lottery.
              </p>
            </div>

            {/* Conditions of participation */}
            <div className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-sm border border-[#efe3dc]/60">
              <div className="flex items-center">
                <div className="bg-gradient-to-r from-[#ff7e52] to-[#f9593b] px-3.5 py-2 flex items-center gap-2 rounded-br-[18px] pr-8">
                  <span className="text-white text-[10px] leading-none">▶</span>
                  <span className="text-white text-[13.5px] font-semibold">
                    Conditions of participation
                  </span>
                </div>
              </div>
              <div className="px-3.5 py-3 text-[#4a5163] text-[12.5px] leading-[1.55]">
                Members who meet the requirements for{' '}
                <span className="text-[#f9593b] font-medium">
                  Vip1, Vip2, Vip3, Vip4, Vip5, Vip6, Vip7, Vip8, Vip9, Vip10
                </span>{' '}
                are eligible to participate in the Wheel Spin event. Members must bind a bank card
                before joining. Stand a chance to win hundreds of millions in cash and many other
                exciting prizes. Get ready for daily surprises and amazing rewards on DMX CLUB!
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUBVIEW 2: ACTIVITY DETAILS (EVENT DETAILS)
  // =========================================================================
  if (subView === 'activity-details') {
    return (
      <div className="fixed inset-0 z-50 flex justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col">
          <header className="sticky top-0 z-20 h-[48px] px-3 bg-[#ffffff] flex items-center justify-between border-b border-[#efe3dc] shrink-0">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back to Wheel Spin"
              className="w-8 h-8 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h1 className="text-[16px] font-medium tracking-wide text-[#1f2433]">Activity details</h1>
            <span className="w-8" />
          </header>

          <div className="p-3 space-y-3.5 pb-10">
            {/* Tiers Table */}
            <div className="rounded-[10px] overflow-hidden bg-[#ffffff] shadow-md border border-[#efe3dc]/60">
              <div className="grid grid-cols-3 bg-[#fff4ef] py-3 px-2 text-center text-[#1f2433] text-[13px] font-medium border-b border-[#efe3dc]/70">
                <span>Task</span>
                <span>Number of spins</span>
                <span>Spin time</span>
              </div>

              <div className="divide-y divide-[#efe3dc]/60">
                {DEPOSIT_WHEEL_TIERS.map((tier) => (
                  <div
                    key={tier.depositAmount}
                    className="grid grid-cols-3 items-center py-3 px-2 text-center"
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-[#f9593b] text-[13px] font-semibold tabular-nums">
                        ₹{tier.depositAmount.toLocaleString('en-IN')}.00
                      </span>
                      <span className="text-[#6d7485] text-[11px] mt-0.5">Total Deposit</span>
                    </div>
                    <span className="text-[#1f2433] text-[13.5px] font-medium tabular-nums">
                      +{tier.spins}
                    </span>
                    <span className="text-[#f9593b] text-[12.5px] tabular-nums">00:00-23:59</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rules Card */}
            <div className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-md border border-[#efe3dc]/60 pb-3.5">
              <div className="flex justify-center">
                <div className="px-10 py-1.5 rounded-b-[14px] bg-[#fff4ef] text-[#1f2433] text-[13.5px] font-semibold shadow-sm">
                  Rules
                </div>
              </div>

              <div className="px-3.5 pt-3 space-y-2.5 text-[12px] text-[#4a5163] leading-[1.45]">
                <div className="flex items-start gap-2">
                  <span className="text-[#f9593b] text-[10px] mt-1 shrink-0">◆</span>
                  <p>
                    Members must reach the total deposit amount and cumulative deposit amount to be
                    eligible to participate in the Wheel Spin
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-[#f9593b] text-[10px] mt-1 shrink-0">◆</span>
                  <p>
                    Conditions for withdrawal of wheel rewards:{' '}
                    <span className="text-[#f9593b] font-semibold">1</span> times turnover required.
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-[#f9593b] text-[10px] mt-1 shrink-0">◆</span>
                  <p>
                    If you receive monetary rewards, there is no need to apply, the system will
                    automatically add them to your member ID (please contact customer service to
                    receive physical rewards)
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-[#f9593b] text-[10px] mt-1 shrink-0">◆</span>
                  <p>
                    The Wheel Spin round starts every morning at{' '}
                    <span className="text-[#f9593b] font-semibold">00:00</span>. After making your
                    deposit, you need to wait 5 minutes before the draw wheel starts.
                  </p>
                </div>

                <div className="mt-2 rounded-[8px] border border-[#efe3dc] bg-[#faf5f2]/70 p-3 text-[#4a5163] text-[11.5px] leading-[1.5]">
                  <div>For example:</div>
                  <div>
                    If a member makes cumulative deposits reaching{' '}
                    <span className="text-[#f9593b] font-semibold">₹100,000.00</span> on the same
                    day, they will receive <span className="text-[#f9593b] font-semibold">5</span>{' '}
                    lucky draw opportunities. The draw is valid for the same day and cannot be
                    rolled over to the next day!
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUBVIEW 3: ACTIVITY RULES
  // =========================================================================
  if (subView === 'activity-rules') {
    const ruleCards = [
      {
        num: '01',
        lead: 'The event is effective from now on. The reward can only be claimed once per address, per email address, per phone number and for the same payment method (debit/credit card/bank account) and IP address;',
        sub: 'If a member applies repeatedly, DMX CLUB reserves the right to cancel or withdraw member bonuses.',
      },
      {
        num: '02',
        lead: 'All offers are specially designed for players.',
        sub: 'If any group or individual is found to be dishonestly withdrawing bonuses or threatening or abusing DMX CLUB offers, the platform reserves the right to freeze or cancel the account and account balance of that group or individual.',
      },
      {
        num: '03',
        lead: 'The DMX CLUB platform reserves the right of final outcome of this event;',
        sub: 'and the right to modify or terminate the campaign without prior notice; these terms apply to all offers.',
      },
    ];

    return (
      <div className="fixed inset-0 z-50 flex justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col">
          <header className="sticky top-0 z-20 h-[48px] px-3 bg-[#ffffff] flex items-center justify-between border-b border-[#efe3dc] shrink-0">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back to Wheel Spin"
              className="w-8 h-8 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h1 className="text-[16px] font-medium tracking-wide text-[#1f2433]">Activity Rules</h1>
            <span className="w-8" />
          </header>

          <div className="p-3 space-y-3.5 pb-10">
            {ruleCards.map((card) => (
              <div
                key={card.num}
                className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-md border border-[#efe3dc]/60 pb-3.5"
              >
                <div className="flex justify-center">
                  <div className="px-10 py-1 rounded-b-[14px] bg-[#fff4ef] text-[#1f2433] text-[13px] font-semibold tabular-nums">
                    {card.num}
                  </div>
                </div>

                <div className="px-3.5 pt-3 space-y-2.5">
                  <p className="text-[#1f2433] text-[12.5px] font-medium leading-[1.45]">{card.lead}</p>
                  <p className="text-[#6d7485] text-[12px] leading-[1.45]">{card.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN SCREEN: WHEEL SPIN
  // =========================================================================
  const todayRechargeAmount = wheelState?.todayRechargeAmount ?? 0;
  const spinsAvailable = wheelState?.spinsAvailable ?? 0;
  const spinsTotalToday = wheelState?.spinsTotalToday ?? 0;
  const history = wheelState?.history ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 h-[48px] px-3 bg-[#ffffff] flex items-center justify-between border-b border-[#efe3dc] shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-8 h-8 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <h1 className="text-[16px] font-medium tracking-wide text-[#1f2433]">Wheel Spin</h1>
          <span className="w-8" />
        </header>

        {/* Top Banner Image */}
        <div className="w-full overflow-hidden bg-[#faf5f2] shrink-0">
          <img
            src={DEPOSIT_WHEEL_BANNER_URL}
            alt="Wheel Spin Banner"
            loading="eager"
            decoding="sync"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-auto object-cover block select-none"
          />
        </div>

        {/* Today Recharge & Spins Summary Card */}
        <div className="mx-3 mt-3 rounded-[10px] bg-[#ffffff] p-3.5 shadow-md border border-[#efe3dc]/60">
          <div className="text-center text-[#1f2433] text-[14px] font-medium mb-3">Today</div>

          <div className="bg-[#faf5f2] rounded-[8px] h-[42px] px-3 flex items-center justify-between mb-2.5">
            <span className="text-[#1f2433] text-[13.5px] font-normal">Total Recharge</span>
            <button
              type="button"
              onClick={handleRefreshRecharge}
              disabled={isRefreshing}
              aria-label="Refresh Total Recharge"
              className="h-[28px] px-3.5 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] flex items-center gap-2 text-white text-[13px] font-semibold tabular-nums shadow-sm active:scale-95 transition-transform focus:outline-none disabled:opacity-75"
            >
              <span>₹{todayRechargeAmount.toFixed(2)}</span>
              <RectangularRefreshIcon className="w-[15px] h-[11px]" />
            </button>
          </div>

          <div className="bg-[#faf5f2] rounded-[8px] h-[42px] px-3 flex items-center justify-between">
            <span className="text-[#1f2433] text-[13.5px] font-normal">Number of spins</span>
            <span className="text-[14px] tabular-nums">
              <span className="text-[#ff5252] font-semibold">{spinsAvailable}</span>
              <span className="text-[#6d7485] font-medium">/{spinsTotalToday}</span>
            </span>
          </div>
        </div>

        {/* 8-Slice Prize Wheel */}
        <div className="relative flex flex-col items-center mt-4 px-3 select-none">
          {winCallout !== null && (
            <div className="absolute -top-1 z-30 pointer-events-none animate-gift-reveal">
              <div className="px-4 py-1 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] border border-[#ffd4c4] shadow-[0_6px_18px_rgba(0,0,0,0.45)] text-white font-bold text-[14px] tabular-nums">
                +₹{winCallout.toFixed(2)}
              </div>
            </div>
          )}

          <div className="relative w-[294px] h-[294px] flex items-center justify-center">
            {/* Stationary Golden Outer Rim with 16 Glowing Bulbs */}
            <svg
              viewBox="0 0 320 320"
              className="absolute inset-0 w-full h-full drop-shadow-[0_10px_22px_rgba(6,10,36,0.55)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="dwRimGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fff1a6" />
                  <stop offset="35%" stopColor="#ffc52e" />
                  <stop offset="70%" stopColor="#e5890c" />
                  <stop offset="100%" stopColor="#ffe885" />
                </linearGradient>
                <linearGradient id="dwRimInner" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffa726" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>

              <circle cx="160" cy="160" r="156" fill="url(#dwRimGold)" />
              <circle
                cx="160"
                cy="160"
                r="147"
                fill="url(#dwRimInner)"
                stroke="#fff4ba"
                strokeWidth="1.6"
              />

              {Array.from({ length: 16 }).map((_, idx) => {
                const angleRad = ((idx * 22.5 - 90) * Math.PI) / 180;
                const cx = 160 + 139 * Math.cos(angleRad);
                const cy = 160 + 139 * Math.sin(angleRad);
                const isLit = (idx % 2 === 0) === ledTick;
                return (
                  <g key={idx}>
                    {isLit && <circle cx={cx} cy={cy} r="6.2" fill="rgba(255,250,210,0.48)" />}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="3.8"
                      fill={isLit ? '#ffffff' : '#ffe082'}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Rotating 8-Slice Disc */}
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
                {WHEEL_SLICES.map((slice, idx) => {
                  const startDeg = -90 - 22.5 + idx * 45;
                  const endDeg = startDeg + 45;
                  const startRad = (startDeg * Math.PI) / 180;
                  const endRad = (endDeg * Math.PI) / 180;
                  const r = 130;
                  const x1 = 130 + r * Math.cos(startRad);
                  const y1 = 130 + r * Math.sin(startRad);
                  const x2 = 130 + r * Math.cos(endRad);
                  const y2 = 130 + r * Math.sin(endRad);
                  const d = `M 130 130 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
                  const rotAngle = idx * 45;

                  return (
                    <g key={slice.label}>
                      <path d={d} fill={slice.bg} stroke="#ffe680" strokeWidth="1.2" />
                      <g transform={`rotate(${rotAngle} 130 130)`}>
                        <text
                          x="130"
                          y="32"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11.5"
                          fontWeight="700"
                          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.28)' }}
                        >
                          {slice.label}
                        </text>
                        {/* Gold Coin Icon inside each slice */}
                        <g transform="translate(130, 58)">
                          <circle cx="0" cy="0" r="13.5" fill="#d97706" />
                          <circle
                            cx="0"
                            cy="-1"
                            r="12"
                            fill="#fbbf24"
                            stroke="#fef08a"
                            strokeWidth="1.2"
                          />
                          <circle
                            cx="0"
                            cy="-1"
                            r="9"
                            fill="#f59e0b"
                            stroke="#fde68a"
                            strokeWidth="0.7"
                          />
                          <text
                            x="0"
                            y="3"
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="800"
                            fill="#fef9c3"
                          >
                            ₹
                          </text>
                        </g>
                      </g>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Center Gold Pointer + Red GO Button */}
            <div className="absolute z-20 flex flex-col items-center justify-center">
              <svg
                width="34"
                height="24"
                viewBox="0 0 34 24"
                className="-mb-2.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="dwPointerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fff29a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                <polygon
                  points="17,1 30,22 4,22"
                  fill="url(#dwPointerGrad)"
                  stroke="#fff9cc"
                  strokeWidth="1.4"
                />
              </svg>

              <button
                type="button"
                disabled={isSpinning}
                onClick={handleSpinClick}
                aria-label="Spin wheel"
                className="w-[62px] h-[62px] rounded-full bg-gradient-to-b from-[#ff594d] via-[#e01e1e] to-[#a80c0c] border-[3.5px] border-[#ffd85c] shadow-[0_6px_16px_rgba(0,0,0,0.55)] flex items-center justify-center text-white text-[18px] font-extrabold tracking-wide active:scale-95 transition-transform focus:outline-none disabled:opacity-90"
              >
                GO
              </button>
            </div>
          </div>
        </div>

        {/* 3 Action Buttons: Event Description / Event Details / Activity Rules */}
        <div className="mt-4 px-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSubView('event-description')}
            className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
          >
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <rect x="6" y="4" width="24" height="30" rx="4" fill="#f9593b" />
              <rect x="10" y="9" width="16" height="3" rx="1.5" fill="#ff9472" />
              <rect x="10" y="15" width="12" height="3" rx="1.5" fill="#ff9472" />
              <circle cx="29" cy="29" r="8" fill="#f9593b" stroke="#ffffff" strokeWidth="2" />
              <text
                x="29"
                y="32.5"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="10.5"
                fontWeight="800"
              >
                ?
              </text>
            </svg>
            <span className="text-[#f9593b] text-[11.5px] font-medium leading-tight text-center">
              Event Description
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('activity-details')}
            className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
          >
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <rect x="6" y="4" width="24" height="30" rx="4" fill="#f9593b" />
              <rect x="10" y="9" width="16" height="3" rx="1.5" fill="#ff9472" />
              <rect x="10" y="15" width="10" height="3" rx="1.5" fill="#ff9472" />
              <circle cx="29" cy="29" r="8" fill="#f9593b" stroke="#ffffff" strokeWidth="2" />
              <circle cx="25.5" cy="29" r="1.3" fill="#ffffff" />
              <circle cx="29" cy="29" r="1.3" fill="#ffffff" />
              <circle cx="32.5" cy="29" r="1.3" fill="#ffffff" />
            </svg>
            <span className="text-[#f9593b] text-[11.5px] font-medium leading-tight text-center">
              Event Details
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('activity-rules')}
            className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
          >
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <rect x="6" y="4" width="24" height="30" rx="4" fill="#f9593b" />
              <rect x="10" y="9" width="16" height="3" rx="1.5" fill="#ff9472" />
              <rect x="10" y="15" width="13" height="3" rx="1.5" fill="#ff9472" />
              <rect x="10" y="21" width="10" height="3" rx="1.5" fill="#ff9472" />
              <circle cx="29" cy="29" r="8" fill="#f9593b" stroke="#ffffff" strokeWidth="2" />
              <path
                d="M29 24.5L30.2 27.2L33 27.5L30.9 29.4L31.5 32.2L29 30.7L26.5 32.2L27.1 29.4L25 27.5L27.8 27.2Z"
                fill="#ffffff"
              />
            </svg>
            <span className="text-[#f9593b] text-[11.5px] font-medium leading-tight text-center">
              Activity Rules
            </span>
          </button>
        </div>

        {/* History Table Section (Dark Blue App UI Header + App Blue Prize + "No more") */}
        <div className="mt-4 px-3 pb-10">
          <div className="flex items-center gap-1.5 mb-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="4" y="3" width="16" height="18" rx="3" fill="#f9593b" />
              <path
                d="M8 8h8M8 12h8M8 16h5"
                stroke="#ffffff"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
            <h2 className="text-[#1f2433] text-[16px] font-bold tracking-tight">History</h2>
          </div>

          <div className="rounded-[10px] overflow-hidden bg-[#ffffff] shadow-md border border-[#efe3dc]/60">
            <div className="grid grid-cols-3 bg-[#fff4ef] border-b border-[#efe3dc]/75 py-2.5 px-3 text-center text-[#1f2433] text-[13px] font-medium">
              <span>Spin time</span>
              <span>Reward type</span>
              <span>prize</span>
            </div>

            {isLoading ? (
              <div className="py-10 text-center text-[#6d7485] text-[13px]">Loading...</div>
            ) : history.length === 0 ? (
              <EmptyScrollIllustration label="No data" />
            ) : (
              <div>
                <div className="divide-y divide-[#efe3dc]/75">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-3 items-center py-3 px-3 text-center"
                    >
                      <span className="text-[#f9593b] text-[11.5px] tabular-nums text-left">
                        {item.spinTime}
                      </span>
                      <span className="text-[#1f2433] text-[12.5px] font-medium">
                        {item.rewardType}
                      </span>
                      <span className="text-[#f9593b] text-[13.5px] font-bold tabular-nums text-right pr-1">
                        ₹{item.prizeAmount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="py-3 text-center text-[#6d7485] text-[13px] border-t border-[#efe3dc]/75">
                  No more
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
