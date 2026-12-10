import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { api } from '../services/api';
import { BETTING_REBATE_CONFIG } from '../shared/financeTypes';
import type {
  AccountSummary,
  BettingRebateStateResponse,
  RebateCategoryTab,
  RebateHistoryRecord,
} from '../shared/financeTypes';

interface BettingRebatePageProps {
  onBack: () => void;
  onOpenCustomerService: () => void;
  onAccountUpdated: (updated: AccountSummary) => void;
  onRebateClaimed?: () => void;
  showToast: (message: string) => void;
}

const REBATE_TABS: Array<{ id: RebateCategoryTab; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Lottery', label: 'Lottery' },
  { id: 'Casino', label: 'Casino' },
  { id: 'Rummy', label: 'Rummy' },
  { id: 'Slots', label: 'Slots' },
];

function formatRebateStat(val: number): string {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  if (safe === 0) return '0';
  return safe.toFixed(2);
}

function formatBetAmount(val: number): string {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
}

const TabIconSvg: React.FC<{ tab: RebateCategoryTab; active: boolean }> = ({ tab, active }) => {
  const color = active ? '#ffffff' : '#8f9dc9';

  if (tab === 'All') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="1.6" fill={color} />
        <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="1.6" fill={color} />
        <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="1.6" fill={color} />
        <rect x="13.3" y="14.2" width="7.2" height="2" rx="1" fill={color} />
        <rect x="13.3" y="18.1" width="7.2" height="2" rx="1" fill={color} />
      </svg>
    );
  }

  if (tab === 'Lottery') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.8" stroke={color} strokeWidth="1.7" />
        <circle cx="12" cy="12" r="4.3" stroke={color} strokeWidth="1.4" />
        <path
          d="M12 3.2V7.7M12 16.3V20.8M3.2 12H7.7M16.3 12H20.8M5.8 5.8L8.9 8.9M15.1 15.1L18.2 18.2M18.2 5.8L15.1 8.9M8.9 15.1L5.8 18.2"
          stroke={color}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <text
          x="12"
          y="14.3"
          textAnchor="middle"
          fontSize="6.8"
          fontWeight="800"
          fill={color}
          fontFamily="Inter, sans-serif"
        >
          8
        </text>
      </svg>
    );
  }

  if (tab === 'Casino') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M8.5 4.2L12 7.5L15.5 4.2"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="3.8" y="7.5" width="16.4" height="12" rx="3" stroke={color} strokeWidth="1.7" />
        <path d="M10.4 11.1L15 13.5L10.4 15.9V11.1Z" fill={color} />
      </svg>
    );
  }

  if (tab === 'Rummy') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.8" fill={color} fillOpacity={active ? '0.2' : '0.16'} stroke={color} strokeWidth="1.6" />
        <path
          d="M12 6.8C12 6.8 7.8 10.6 7.8 13.1C7.8 14.8 9.1 15.9 10.5 15.9C11.2 15.9 11.7 15.6 12 15.1C12.3 15.6 12.8 15.9 13.5 15.9C14.9 15.9 16.2 14.8 16.2 13.1C16.2 10.6 12 6.8 12 6.8Z"
          fill={color}
        />
        <path d="M10.5 17.5H13.5L12.6 15.3H11.4L10.5 17.5Z" fill={color} />
      </svg>
    );
  }

  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.8" y="6.5" width="16.4" height="11.5" rx="2.8" stroke={color} strokeWidth="1.7" />
      <path d="M9.3 6.5V18M14.7 6.5V18" stroke={color} strokeWidth="1.4" />
      <path
        d="M5.6 10.6H7.9L6.4 14.4M10.9 10.6H13.2L11.7 14.4M16.2 10.6H18.5L17 14.4"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const RebateHistoryCard: React.FC<{ item: RebateHistoryRecord }> = ({ item }) => (
  <div className="rounded-[12px] bg-[#ffffff] px-3.5 py-3.5 shadow-[0_4px_14px_rgba(30,36,51,0.28)]">
    {/* Header Row: Category + Timestamp | Completed */}
    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
      <div>
        <div className="text-[#1f2433] text-[15.5px] font-bold leading-snug">{item.category}</div>
        <div className="text-[#6d7485] text-[12px] mt-0.5 tabular-nums">{item.createdAtStr}</div>
      </div>
      <span className="text-[#1ed488] text-[13.5px] font-medium shrink-0">{item.status}</span>
    </div>

    {/* 3-Step Vertical Dotted Connector Timeline (Exact Reference Match) */}
    <div className="relative pt-3 space-y-2.5">
      {/* Vertical dashed connector behind the 3 ring dots */}
      <span
        aria-hidden="true"
        className="absolute left-[6.5px] top-[20px] bottom-[10px] border-l border-dashed border-[#f9593b]"
      />

      {/* Row 1: Betting rebate */}
      <div className="relative flex items-center justify-between text-[13px]">
        <div className="flex items-center gap-2.5">
          <span className="relative z-10 w-[14px] h-[14px] rounded-full border border-[#f9593b] bg-[#ffffff] flex items-center justify-center shrink-0">
            <span className="w-[6px] h-[6px] rounded-full bg-[#f9593b]" />
          </span>
          <span className="text-[#4a5163]">Betting rebate</span>
        </div>
        <span className="text-white font-medium tabular-nums">{formatBetAmount(item.bettingRebate)}</span>
      </div>

      {/* Row 2: Rebate rate */}
      <div className="relative flex items-center justify-between text-[13px]">
        <div className="flex items-center gap-2.5">
          <span className="relative z-10 w-[14px] h-[14px] rounded-full border border-[#f9593b] bg-[#ffffff] flex items-center justify-center shrink-0">
            <span className="w-[6px] h-[6px] rounded-full bg-[#f9593b]" />
          </span>
          <span className="text-[#4a5163]">Rebate rate</span>
        </div>
        <span className="text-[#f04b55] font-medium tabular-nums">
          {item.rebateRate.toFixed(2)}%
        </span>
      </div>

      {/* Row 3: Rebate amount */}
      <div className="relative flex items-center justify-between text-[13px]">
        <div className="flex items-center gap-2.5">
          <span className="relative z-10 w-[14px] h-[14px] rounded-full border border-[#f9593b] bg-[#ffffff] flex items-center justify-center shrink-0">
            <span className="w-[6px] h-[6px] rounded-full bg-[#f9593b]" />
          </span>
          <span className="text-[#4a5163]">Rebate amount</span>
        </div>
        <span className="text-[#ff9e2c] font-semibold tabular-nums">
          {item.rebateAmount.toFixed(2)}
        </span>
      </div>
    </div>
  </div>
);

export const BettingRebatePage: React.FC<BettingRebatePageProps> = ({
  onBack,
  onOpenCustomerService,
  onAccountUpdated,
  onRebateClaimed,
  showToast,
}) => {
  const onAccountUpdatedRef = useRef(onAccountUpdated);
  onAccountUpdatedRef.current = onAccountUpdated;
  const onRebateClaimedRef = useRef(onRebateClaimed);
  onRebateClaimedRef.current = onRebateClaimed;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const [activeTab, setActiveTab] = useState<RebateCategoryTab>('All');
  const [historyTab, setHistoryTab] = useState<RebateCategoryTab>('All');
  const [showAllHistoryPage, setShowAllHistoryPage] = useState<boolean>(false);

  const [rebateState, setRebateState] = useState<BettingRebateStateResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);

  const loadRebateState = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const res = await api.getBettingRebateState();
      setRebateState(res);
      if (res.account) {
        onAccountUpdatedRef.current(res.account);
      }
    } catch (err) {
      if (!silent) {
        showToastRef.current(
          err instanceof Error ? err.message : 'Unable to load betting rebate'
        );
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRebateState(false);
  }, [loadRebateState]);

  const activePendingBet = useMemo(() => {
    if (!rebateState) return 0;
    if (activeTab === 'All') return rebateState.totalPendingBet;
    return rebateState.pendingByCategory[activeTab] ?? 0;
  }, [rebateState, activeTab]);

  const activeClaimableRebate = useMemo(() => {
    if (!rebateState) return 0;
    if (activeTab === 'All') return rebateState.totalClaimableRebate;
    return rebateState.claimableByCategory[activeTab] ?? 0;
  }, [rebateState, activeTab]);

  const minRebate = rebateState?.minRebateAmount ?? BETTING_REBATE_CONFIG.MIN_REBATE_AMOUNT;
  const canClaim = activeClaimableRebate >= minRebate && !isClaiming;

  const filteredMainHistory = useMemo(() => {
    const all = rebateState?.history ?? [];
    const list = activeTab === 'All' ? all : all.filter((item) => item.category === activeTab);
    return list.slice(0, 5);
  }, [rebateState?.history, activeTab]);

  const filteredFullHistory = useMemo(() => {
    const all = rebateState?.history ?? [];
    return historyTab === 'All' ? all : all.filter((item) => item.category === historyTab);
  }, [rebateState?.history, historyTab]);

  const handleOneClickRebate = async () => {
    if (isClaiming) return;
    if (activeClaimableRebate < minRebate) {
      showToastRef.current(
        `Minimum rebate is ₹${minRebate.toFixed(2)} (place at least ₹${BETTING_REBATE_CONFIG.MIN_BET_FOR_CLAIM} in new bets at ${BETTING_REBATE_CONFIG.RATE_PERCENT.toFixed(2)}%)`
      );
      return;
    }

    setIsClaiming(true);
    try {
      const res = await api.claimBettingRebate(activeTab);
      setRebateState(res.state);
      onAccountUpdatedRef.current(res.account);
      onRebateClaimedRef.current?.();
      showToastRef.current(res.message || `Rebate ₹${res.claimedAmount.toFixed(2)} credited`);
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : 'Unable to claim rebate');
      // Refresh real server state in case another request already claimed it
      await loadRebateState(true);
    } finally {
      setIsClaiming(false);
    }
  };

  // =========================================================================
  // FULL-SCREEN "REBATE HISTORY" SUB-PAGE (Exact Match to Screenshot 2)
  // =========================================================================
  if (showAllHistoryPage) {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col relative pb-20">
          {/* Top Sticky Header */}
          <header className="sticky top-0 z-30 h-[52px] px-3 bg-[#ffffff] flex items-center justify-between shadow-sm">
            <button
              type="button"
              onClick={() => setShowAllHistoryPage(false)}
              aria-label="Back to Rebate"
              className="w-9 h-9 -ml-1 flex items-center justify-center text-[#1f2433] active:scale-90 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
            </button>
            <h1 className="text-[17px] font-medium tracking-wide text-[#1f2433]">Rebate history</h1>
            <div className="w-9" />
          </header>

          {/* Horizontal Scrollable Category Filter Tabs */}
          <div className="px-3 pt-3 pb-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 min-w-max">
              {REBATE_TABS.map((tab) => {
                const active = historyTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryTab(tab.id)}
                    className={`w-[98px] h-[54px] rounded-[9px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 focus:outline-none ${
                      active
                        ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_14px_rgba(0,125,255,0.38)]'
                        : 'bg-[#ffffff] text-[#6d7485]'
                    }`}
                  >
                    <TabIconSvg tab={tab.id} active={active} />
                    <span className="text-[12px] font-medium leading-none">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Filtered Rebate History List */}
          <div className="px-3 pt-2 space-y-3 flex-1">
            {filteredFullHistory.map((item) => (
              <RebateHistoryCard key={item.id} item={item} />
            ))}
            <div className="pt-2 pb-6 text-center text-[#6d7485] text-[13.5px]">No more</div>
          </div>

          {/* Fixed Bottom-Right Customer Support Icon (Matches Screenshot 2) */}
          <button
            type="button"
            onClick={onOpenCustomerService}
            aria-label="Customer Support"
            className="fixed bottom-6 z-40 w-[56px] h-[56px] rounded-full bg-white p-1 flex items-center justify-center active:scale-95 transition-transform focus:outline-none shadow-[0_6px_18px_rgba(30,80,180,0.28)]"
            style={{ right: 'max(14px, calc(50vw - 215px + 14px))' }}
          >
            <img
              src="/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png"
              alt="Customer Support"
              draggable={false}
              className="w-full h-full object-contain select-none"
            />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN "REBATE" PAGE (Exact Match to Screenshot 1)
  // =========================================================================
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col relative pb-10">
        {/* Brand DMX CLUB App Logo + Spinning Arc Loader while initial state loads */}
        {isLoading && !rebateState && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#faf5f2]/85 backdrop-blur-[2px]">
            <div className="relative flex items-center justify-center w-[156px] h-[156px]">
              <svg
                className="absolute inset-0 w-full h-full animate-spin"
                style={{ animationDuration: '1.1s' }}
                viewBox="0 0 120 120"
                fill="none"
              >
                <defs>
                  <linearGradient id="rebateBrandLoaderGrad" x1="15%" y1="95%" x2="95%" y2="25%">
                    <stop offset="0%" stopColor="#ff9472" stopOpacity="0.85" />
                    <stop offset="50%" stopColor="#f9593b" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <path
                  d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
                  stroke="url(#rebateBrandLoaderGrad)"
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
        )}

        {/* Top Sticky Header */}
        <header className="sticky top-0 z-30 h-[52px] px-3 bg-[#ffffff] flex items-center justify-between shadow-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Activity"
            className="w-9 h-9 -ml-1 flex items-center justify-center text-[#1f2433] active:scale-90 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
          </button>
          <h1 className="text-[17px] font-medium tracking-wide text-[#1f2433]">Rebate</h1>
          <div className="w-9" />
        </header>

        {/* Horizontal Scrollable Category Tabs */}
        <div className="px-3 pt-3 pb-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max">
            {REBATE_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-[98px] h-[54px] rounded-[9px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 focus:outline-none ${
                    active
                      ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_14px_rgba(0,125,255,0.38)]'
                      : 'bg-[#ffffff] text-[#6d7485]'
                  }`}
                >
                  <TabIconSvg tab={tab.id} active={active} />
                  <span className="text-[12px] font-medium leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Betting Rebate Summary Card */}
        <div className="px-3 mt-1">
          <div className="rounded-[14px] bg-[#ffffff] px-3.5 py-3.5 shadow-[0_6px_18px_rgba(30,36,51,0.32)]">
            {/* Title */}
            <div className="text-[#1f2433] text-[15px] font-medium leading-snug">
              {activeTab}-Total betting rebate
            </div>

            {/* Real-time count badge */}
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[#f9593b] bg-[#fff4ef]/70">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L4.5 5.6V11.3C4.5 16.1 7.7 20.5 12 21.8C16.3 20.5 19.5 16.1 19.5 11.3V5.6L12 2.5Z"
                  fill="#f9593b"
                />
                <path
                  d="M8.8 12.1L11 14.3L15.4 9.7"
                  stroke="#ffffff"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[#f9593b] text-[12px] font-medium leading-none">
                Real-time count
              </span>
            </div>

            {/* Unclaimed Real-Time Bet Amount Row */}
            <div className="mt-3 flex items-center gap-2">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 10.5C5 6.9 7.9 4 11.5 4C14.1 4 16.4 5.5 17.4 7.7"
                  stroke="#f9593b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M17.8 4.8L17.6 8L14.4 7.7"
                  stroke="#f9593b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M19 13.5C19 17.1 16.1 20 12.5 20C10.9 20 9.4 19.4 8.3 18.4"
                  stroke="#f9593b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse cx="8.8" cy="12.2" rx="3.4" ry="1.6" stroke="#f9593b" strokeWidth="1.6" />
                <path d="M5.4 12.2V14.7C5.4 15.6 6.9 16.3 8.8 16.3C10.7 16.3 12.2 15.6 12.2 14.7V12.2" stroke="#f9593b" strokeWidth="1.6" />
                <path d="M5.4 14.7V17.2C5.4 18.1 6.9 18.8 8.8 18.8C10.7 18.8 12.2 18.1 12.2 17.2V14.7" stroke="#f9593b" strokeWidth="1.6" />
              </svg>
              <span className="text-[#1f2433] text-[22px] font-bold tracking-tight tabular-nums">
                {activePendingBet.toFixed(2)}
              </span>
            </div>

            {/* Upgrade VIP Banner */}
            <div className="mt-3 rounded-[7px] bg-[#fff4ef] px-3 py-2 text-[#6d7485] text-[12px] font-normal max-w-[90%]">
              Upgrade VIP level to increase rebate rate
            </div>

            {/* Today rebate & Total rebate Boxes */}
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-[8px] bg-[#fff4ef] px-3 py-2.5">
                <div className="text-[#4a5163] text-[12px] font-normal">Today rebate</div>
                <div className="mt-1 text-[#ff9e2c] text-[18px] font-bold tabular-nums leading-tight">
                  {formatRebateStat(rebateState?.todayRebate ?? 0)}
                </div>
              </div>
              <div className="rounded-[8px] bg-[#fff4ef] px-3 py-2.5">
                <div className="text-[#4a5163] text-[12px] font-normal">Total rebate</div>
                <div className="mt-1 text-[#ff9e2c] text-[18px] font-bold tabular-nums leading-tight">
                  {formatRebateStat(rebateState?.totalRebate ?? 0)}
                </div>
              </div>
            </div>

            {/* Automatic washing note */}
            <p className="mt-2.5 text-[#4a5163] text-[12px] leading-snug">
              Automatic code washing at 01:00:00 every morning
            </p>

            {/* One-Click Rebate Button */}
            <button
              type="button"
              onClick={handleOneClickRebate}
              disabled={isClaiming}
              className={`mt-3 w-full h-[44px] rounded-full text-[15.5px] font-medium tracking-wide transition-all active:scale-[0.98] focus:outline-none ${
                canClaim
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-[0_6px_18px_rgba(249,89,59,0.34)]'
                  : 'bg-[#f5eae4] text-[#9da3b0]'
              } ${isClaiming ? 'opacity-70 cursor-wait' : ''}`}
            >
              {isClaiming ? 'Claiming...' : 'One-Click Rebate'}
            </button>
          </div>
        </div>

        {/* Rebate History Heading */}
        <div className="px-3 mt-4 mb-2.5 flex items-center gap-2">
          <span className="w-[3.5px] h-[18px] rounded-full bg-[#f9593b]" />
          <h2 className="text-white text-[17px] font-bold tracking-tight">Rebate history</h2>
        </div>

        {/* Recent Rebate History Cards */}
        <div className="px-3 space-y-3">
          {filteredMainHistory.length === 0 ? (
            <div className="rounded-[12px] bg-[#ffffff] py-10 px-4 text-center text-[#6d7485] text-[13px]">
              No rebate records yet
            </div>
          ) : (
            filteredMainHistory.map((item) => <RebateHistoryCard key={item.id} item={item} />)
          )}

          {/* Outlined "All history" Pill Button */}
          <button
            type="button"
            onClick={() => {
              setHistoryTab(activeTab);
              setShowAllHistoryPage(true);
            }}
            className="w-full h-[44px] rounded-full border border-[#f9593b] bg-transparent text-[#f9593b] text-[14.5px] font-medium active:scale-[0.99] transition-transform focus:outline-none"
          >
            All history
          </button>
        </div>
      </div>
    </div>
  );
};
