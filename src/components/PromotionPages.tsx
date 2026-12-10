import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  Search,
  Copy,
  X,
} from 'lucide-react';
import {
  INVITATION_BONUS_TIERS,
  type AccountSummary,
  type PromotionSummaryResponse,
  type SubordinateItem,
} from '../shared/financeTypes';
import { api } from '../services/api';

// =========================================================================
// SHARED DARK EMPTY-STATE SCROLL ILLUSTRATION (MATCHES REFERENCE SCREENSHOTS)
// =========================================================================
const EmptyScrollIllustration: React.FC<{ label?: string }> = ({ label = 'No data' }) => (
  <div className="py-16 flex flex-col items-center justify-center text-center select-none">
    <svg width="136" height="96" viewBox="0 0 136 96" fill="none" aria-hidden="true">
      <ellipse cx="68" cy="84" rx="50" ry="6" fill="#ffffff" />
      <path
        d="M28 62c0-7 7-12 15-11 2-5 8-9 14-8h26c6-3 14 0 17 6 6 0 11 4 11 10 0 5-4 9-9 9H36c-5 0-8-3-8-6z"
        fill="#ffffff"
        opacity="0.7"
      />
      <rect x="44" y="20" width="42" height="58" rx="6" fill="url(#scrollBodyGrad)" />
      <path d="M44 68h42v4a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6v-4z" fill="#ffffff" />
      <rect x="37" y="64" width="46" height="12" rx="6" fill="#ffffff" />
      <rect x="82" y="54" width="20" height="22" rx="4" fill="#ffffff" />
      <path
        d="M32 34l16 5-6 3 1 8-11-16z"
        fill="#ff9472"
      />
      <path
        d="M47 41c7-2 15 4 21 0s13-7 21-2"
        stroke="#6d7485"
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="54" r="2.2" fill="#6d7485" />
      <circle cx="111" cy="60" r="2.4" fill="#6d7485" />
      <defs>
        <linearGradient id="scrollBodyGrad" x1="65" y1="20" x2="65" y2="78" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6d7485" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
    </svg>
    <p className="mt-2 text-[#6d7485] text-[13px] font-normal">{label}</p>
  </div>
);

function getIstDateKeys() {
  const nowUtc = Date.now();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const fmt = (ms: number) => {
    const d = new Date(ms + istOffsetMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const today = fmt(nowUtc);
  const yesterday = fmt(nowUtc - 86400000);
  const monthPrefix = today.slice(0, 7);
  return { today, yesterday, monthPrefix };
}

function formatMoney(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

// =========================================================================
// 1. NEW SUBORDINATES PAGE (Top-right icon on Agency header)
// Matches Screenshot_20261120_125132
// =========================================================================
interface NewSubordinatesPageProps {
  subordinates: SubordinateItem[];
  onBack: () => void;
  showToast: (msg: string) => void;
}

export const NewSubordinatesPage: React.FC<NewSubordinatesPageProps> = ({
  subordinates,
  onBack,
  showToast,
}) => {
  const [rangeTab, setRangeTab] = useState<'today' | 'yesterday' | 'month'>('today');
  const { today, yesterday, monthPrefix } = useMemo(() => getIstDateKeys(), []);

  const filtered = useMemo(() => {
    return subordinates.filter((s) => {
      if (rangeTab === 'today') return s.registeredDateKey === today;
      if (rangeTab === 'yesterday') return s.registeredDateKey === yesterday;
      return s.registeredDateKey.startsWith(monthPrefix);
    });
  }, [subordinates, rangeTab, today, yesterday, monthPrefix]);

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
    } catch {
      // ignore
    }
    showToast('Copied');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">New subordinates</h1>
        </header>

        {/* 3 Filter Pill Tabs: Today | Yesterday | This month */}
        <div className="px-3 pt-3 pb-2 grid grid-cols-3 gap-2.5 shrink-0">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'month', label: 'This month' },
            ] as const
          ).map((tab) => {
            const active = rangeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRangeTab(tab.id)}
                className={`h-[38px] rounded-[7px] text-[13px] font-medium transition-all active:scale-[0.98] focus:outline-none ${
                  active
                    ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_12px_rgba(249,89,59,0.3)]'
                    : 'bg-white text-[#6d7485] hover:text-[#f9593b]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* List / Empty State */}
        <div className="px-3 pt-2 flex-1">
          {filtered.length === 0 ? (
            <EmptyScrollIllustration label="No data" />
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="px-1 flex items-center justify-between text-[12px] text-[#6d7485]">
                <span>Registered users</span>
                <span className="text-[#1f2433] font-semibold">{filtered.length}</span>
              </div>
              {filtered.map((item) => (
                <div
                  key={`${item.level}-${item.subUid}`}
                  className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc]/80 p-3.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#efe3dc]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-[5px] bg-[#f9593b]/30 text-[#f9593b] text-[11px] font-semibold shrink-0">
                        {item.level === 1 ? 'Direct' : `Tier ${item.level}`}
                      </span>
                      <span className="text-white text-[13.5px] font-semibold truncate">
                        {item.subMemberName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyUid(item.subUid)}
                      className="flex items-center gap-1 text-[#f9593b] text-[12px] font-medium active:scale-95 transition-transform shrink-0"
                    >
                      <span>UID:{item.subUid}</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-y-1.5 text-[12px]">
                    <div className="text-[#6d7485]">Phone</div>
                    <div className="text-right text-[#f9593b]">{item.subPhoneMasked}</div>

                    <div className="text-[#6d7485]">Registration time</div>
                    <div className="text-right text-[#f9593b]">{item.createdAt || item.registeredDateKey}</div>

                    <div className="text-[#6d7485]">First deposit</div>
                    <div className="text-right text-[#22c55e] font-medium">
                      ₹{formatMoney(item.firstDepositAmount)}
                    </div>

                    <div className="text-[#6d7485]">Total deposit</div>
                    <div className="text-right text-[#f97316] font-medium">
                      ₹{formatMoney(item.depositAmount)} ({item.depositCount})
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. SUBORDINATE DATA PAGE
// Matches Screenshot_20261120_125028 + Blue Banner Total Registered UID + Search by UID
// =========================================================================
interface SubordinateDataPageProps {
  subordinates: SubordinateItem[];
  onBack: () => void;
  showToast: (msg: string) => void;
}

export const SubordinateDataPage: React.FC<SubordinateDataPageProps> = ({
  subordinates,
  onBack,
  showToast,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | number>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [showTierSheet, setShowTierSheet] = useState(false);

  const filteredSubordinates = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return subordinates.filter((item) => {
      if (tierFilter !== 'All' && item.level !== tierFilter) return false;
      if (dateFilter && item.registeredDateKey !== dateFilter && item.lastActivityDateKey !== dateFilter) {
        return false;
      }
      if (q && !item.subUid.toLowerCase().includes(q) && !item.subMemberName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [subordinates, appliedSearch, tierFilter, dateFilter]);

  const stats = useMemo(() => {
    let depositNumber = 0;
    let depositAmount = 0;
    let bettors = 0;
    let totalBet = 0;
    let firstDepositPeople = 0;
    let firstDepositAmount = 0;

    for (const s of filteredSubordinates) {
      depositNumber += s.depositCount;
      depositAmount += s.depositAmount;
      if (s.totalBet > 0) {
        bettors += 1;
        totalBet += s.totalBet;
      }
      if (s.firstDepositAmount > 0) {
        firstDepositPeople += 1;
        firstDepositAmount += s.firstDepositAmount;
      }
    }

    return {
      totalRegisteredUid: filteredSubordinates.length,
      depositNumber,
      depositAmount,
      bettors,
      totalBet,
      firstDepositPeople,
      firstDepositAmount,
    };
  }, [filteredSubordinates]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
    } catch {
      // ignore
    }
    showToast('Copied');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Subordinate data</h1>
        </header>

        <div className="px-3 pt-3 flex flex-col gap-2.5 flex-1">
          {/* Search Subordinate UID Bar (Matches Screenshot_20261120_125028) */}
          <form
            onSubmit={handleSearchSubmit}
            className="h-[42px] rounded-[8px] bg-[#ffffff] pl-3.5 pr-1.5 flex items-center justify-between gap-2"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                const v = e.target.value;
                setSearchInput(v);
                setAppliedSearch(v.trim());
              }}
              placeholder="Search subordinate UID"
              className="flex-1 bg-transparent text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setAppliedSearch('');
                }}
                aria-label="Clear search"
                className="p-1 text-[#6d7485] hover:text-[#f9593b]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search subordinate UID"
              className="h-[30px] w-[56px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] flex items-center justify-center text-white shadow-sm active:scale-95 transition-transform shrink-0"
            >
              <Search className="w-4 h-4 stroke-[2.3]" />
            </button>
          </form>

          {/* Two Dropdown Filter Row: Tier | Date */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowTierSheet(true)}
              className="h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#f9593b] active:scale-[0.99] transition-transform focus:outline-none"
            >
              <span>{tierFilter === 'All' ? 'All' : `Tier ${tierFilter}`}</span>
              <ChevronDown className="w-4 h-4 text-[#6d7485]" />
            </button>

            <div className="relative h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#f9593b]">
              <span className="truncate">{dateFilter || 'All dates'}</span>
              <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter subordinate date"
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </div>
          </div>

          {dateFilter && (
            <div className="flex justify-end -mt-1">
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-[11px] text-[#f9593b] hover:text-[#f9593b]"
              >
                Clear date filter
              </button>
            </div>
          )}

          {/* Blue Banner Summary Card (Matches Screenshot_20261120_125028 + Total Registered UID) */}
          <div className="rounded-[10px] bg-gradient-to-b from-[#ff7e52] via-[#f9593b] to-[#e04328] px-3 py-4 shadow-[0_6px_20px_rgba(16,38,110,0.45)]">
            {/* Highlighted Total Registered UID Strip inside Blue Banner */}
            <div className="mb-3.5 pb-3 border-b border-white/15 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="9.5" cy="8" r="3.5" fill="#ffffff" />
                  <path d="M3.5 19c0-3 2.7-5 6-5s6 2 6 5" fill="#ffffff" />
                  <circle cx="17" cy="9.5" r="2.5" fill="#ff9472" />
                  <path d="M15.5 18.5c0-2 1.5-3.4 3.5-3.4s2.5 1.1 2.5 3.4" fill="#ff9472" />
                </svg>
                <span className="text-[#f9593b] text-[12.5px] font-medium">
                  Total Registered UID
                </span>
              </div>
              <span className="text-[#1f2433] text-[18px] font-bold tracking-wide">
                {stats.totalRegisteredUid}
              </span>
            </div>

            {/* 2-Column x 3-Row Metrics Grid matching screenshot */}
            <div className="grid grid-cols-2 gap-y-4 text-center">
              {/* Row 1 */}
              <div className="border-r border-[#efe3dc] px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {stats.depositNumber}
                </div>
                <div className="text-[#f9593b] text-[11px] mt-1">Deposit number</div>
              </div>
              <div className="px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {formatMoney(stats.depositAmount)}
                </div>
                <div className="text-[#f9593b] text-[11px] mt-1">Deposit amount</div>
              </div>

              {/* Row 2 */}
              <div className="border-r border-[#efe3dc] px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {stats.bettors}
                </div>
                <div className="text-[#f9593b] text-[11px] mt-1">Number of bettors</div>
              </div>
              <div className="px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {formatMoney(stats.totalBet)}
                </div>
                <div className="text-[#f9593b] text-[11px] mt-1">Total bet</div>
              </div>

              {/* Row 3 */}
              <div className="border-r border-[#efe3dc] px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {stats.firstDepositPeople}
                </div>
                <div className="text-[#f9593b] text-[11px] leading-[1.25] mt-1">
                  Number of people making first deposit
                </div>
              </div>
              <div className="px-2">
                <div className="text-[#1f2433] text-[16px] font-semibold leading-tight">
                  {formatMoney(stats.firstDepositAmount)}
                </div>
                <div className="text-[#f9593b] text-[11px] mt-1">First deposit amount</div>
              </div>
            </div>
          </div>

          {/* Registered Subordinate UID Cards Below Blue Banner */}
          {filteredSubordinates.length === 0 ? (
            <EmptyScrollIllustration label="No data" />
          ) : (
            <div className="flex flex-col gap-2.5 mt-1">
              {filteredSubordinates.map((item) => (
                <div
                  key={`${item.level}-${item.subUid}`}
                  className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc]/80 p-3.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#efe3dc]">
                    <div className="flex items-center gap-2">
                      <span className="text-[#1f2433] text-[14px] font-semibold tracking-wide">
                        UID:{item.subUid}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUid(item.subUid)}
                        aria-label={`Copy UID ${item.subUid}`}
                        className="text-[#f9593b] hover:text-[#f9593b] active:scale-95 transition-transform"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="px-2 py-0.5 rounded-[5px] bg-[#f9593b]/35 text-[#f9593b] text-[11px] font-medium">
                      Level {item.level}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-col gap-1.5 text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Deposit number</span>
                      <span className="text-[#1f2433] font-medium">{item.depositCount}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Deposit amount</span>
                      <span className="text-[#f97316] font-medium">
                        ₹{formatMoney(item.depositAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">First deposit</span>
                      <span className="text-[#22c55e] font-medium">
                        ₹{formatMoney(item.firstDepositAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Total bet</span>
                      <span className="text-[#f9593b] font-medium">
                        ₹{formatMoney(item.totalBet)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Commission</span>
                      <span className="text-[#fbbf24] font-medium">
                        ₹{formatMoney(item.commissionEarned)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Registered date</span>
                      <span className="text-[#4a5163]">{item.registeredDateKey}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tier Filter Bottom Sheet */}
      {showTierSheet && (
        <div
          onClick={() => setShowTierSheet(false)}
          className="fixed inset-0 z-[70] bg-black/60 flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-[16px] bg-[#ffffff] border-t border-[#efe3dc] p-4 pb-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efe3dc]">
              <span className="text-[#1f2433] text-[15px] font-medium">Select Subordinate Level</span>
              <button
                type="button"
                onClick={() => setShowTierSheet(false)}
                className="text-[#6d7485] hover:text-[#f9593b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['All', 1, 2, 3, 4, 5, 6] as const).map((tier) => {
                const active = tierFilter === tier;
                return (
                  <button
                    key={String(tier)}
                    type="button"
                    onClick={() => {
                      setTierFilter(tier);
                      setShowTierSheet(false);
                    }}
                    className={`h-[40px] rounded-[8px] text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#f9593b] text-white'
                        : 'bg-[#fff4ef] text-[#f9593b] hover:text-[#f9593b]'
                    }`}
                  >
                    {tier === 'All' ? 'All Levels' : `Tier ${tier}${tier === 1 ? ' (Direct)' : ''}`}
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

// =========================================================================
// 3. COMMISSION DETAILS PAGE (100% MATCH TO Screenshot_20261120_133624)
// Orange header strip, floating white 2-action card (Invitation reward rules
// & Invitation record), and white ticket-notch Bonus 1-6 cards
// =========================================================================
interface CommissionDetailsPageProps {
  promotionData: PromotionSummaryResponse | null;
  agencyInviteCode: string;
  onBack: () => void;
  onBonusClaimed: (account: AccountSummary, claimedTiers: number[]) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const formatInrDecimal = (amount: number): string =>
  amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const CommissionDetailsPage: React.FC<CommissionDetailsPageProps> = ({
  promotionData,
  onBack,
  onBonusClaimed,
  setGlobalLoading,
  showToast,
}) => {
  const [claimingTier, setClaimingTier] = useState<number | null>(null);
  const [activeModal, setActiveModal] = useState<'none' | 'rules' | 'record'>('none');

  const progress = promotionData?.invitationProgress || {
    registeredCount: 0,
    depositQualifiedCount: 0,
    fullyQualifiedCount: 0,
    tierDepositCounts: {},
    claimedTiers: [],
    totalInvitationBonusClaimed: 0,
  };

  const directSubordinates = useMemo(
    () => (promotionData?.subordinates || []).filter((s) => s.level === 1),
    [promotionData]
  );

  const getTierDepositCount = (tierNum: number, minFirstDeposit: number): number => {
    if (
      progress.tierDepositCounts &&
      typeof progress.tierDepositCounts[tierNum] === 'number'
    ) {
      return progress.tierDepositCounts[tierNum];
    }
    return directSubordinates.filter(
      (s) => Math.max(s.firstDepositAmount, s.depositAmount) >= minFirstDeposit
    ).length;
  };

  const handleClaim = async (tier: number, requiredUsers: number, minFirstDeposit: number) => {
    if (progress.claimedTiers.includes(tier)) {
      showToast('Invitation bonus already received');
      return;
    }
    const depositCount = getTierDepositCount(tier, minFirstDeposit);
    if (progress.registeredCount < requiredUsers || depositCount < requiredUsers) {
      showToast(
        `Requires ${requiredUsers} invitee(s) with ₹${formatInrDecimal(minFirstDeposit)} recharge`
      );
      return;
    }

    setClaimingTier(tier);
    setGlobalLoading(true);
    try {
      const res = await api.claimInvitationBonus(tier);
      onBonusClaimed(res.account, res.claimedTiers);
      showToast(res.message || `Received ₹${formatInrDecimal(res.bonusAmount)} bonus`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim bonus');
    } finally {
      setClaimingTier(null);
      setGlobalLoading(false);
    }
  };

  // Sub-view: Invitation reward rules
  if (activeModal === 'rules') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
          <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center border-b border-[#efe3dc] shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              aria-label="Back"
              className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <h1 className="text-[#1f2433] text-[16.5px] font-medium">Invitation reward rules</h1>
          </header>

          <div className="p-3 flex flex-col gap-3">
            <div className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc] p-4 shadow-[0_4px_14px_rgba(9,14,48,0.35)] text-[13px] text-[#f9593b] leading-[1.6]">
              <p>
                Invite friends to register on <span className="font-semibold text-[#1f2433]">DMX CLUB</span> and
                complete their qualifying recharge. Once both the required number of invitees and
                recharge per person are met, tap <span className="font-semibold text-[#f9593b]">Receive</span> to
                claim your bonus directly into your wallet.
              </p>
              <p className="mt-2">
                The invitation bonus is calculated cumulatively across all valid direct invitees. Each
                bonus milestone can be received once per account.
              </p>
            </div>

            <div className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc] overflow-hidden shadow-[0_4px_14px_rgba(9,14,48,0.35)]">
              <div className="grid grid-cols-3 bg-[#12b859] text-white text-[12.5px] font-medium text-center py-2.5 px-2">
                <span>Invite account</span>
                <span>Deposit amount</span>
                <span>Bonus</span>
              </div>
              {INVITATION_BONUS_TIERS.map((tier, idx) => (
                <div
                  key={tier.tier}
                  className={`grid grid-cols-3 text-center py-2.5 px-2 text-[13px] border-t border-[#efe3dc] ${
                    idx % 2 === 1 ? 'bg-[#faf5f2]' : 'bg-[#ffffff]'
                  }`}
                >
                  <span className="text-[#1f2433] font-medium">{tier.requiredUsers} People</span>
                  <span className="text-[#ff6b6b] font-medium">
                    ₹{formatInrDecimal(tier.minFirstDeposit)}
                  </span>
                  <span className="text-[#fbbf24] font-semibold">
                    ₹{formatInrDecimal(tier.bonus)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Sub-view: Invitation record
  if (activeModal === 'record') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
          <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center border-b border-[#efe3dc] shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              aria-label="Back"
              className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <h1 className="text-[#1f2433] text-[16.5px] font-medium">Invitation record</h1>
          </header>

          <div className="p-3 flex flex-col gap-2.5">
            {directSubordinates.length === 0 ? (
              <EmptyScrollIllustration label="No data" />
            ) : (
              directSubordinates.map((sub) => {
                const maxDep = Math.max(sub.firstDepositAmount, sub.depositAmount);
                return (
                  <div
                    key={sub.subUid}
                    className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc] p-3.5 shadow-[0_4px_14px_rgba(9,14,48,0.35)]"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[#efe3dc]">
                      <span className="text-[14px] font-semibold text-[#1f2433]">
                        {sub.subMemberName}
                      </span>
                      <span className="text-[12.5px] text-[#6d7485]">UID:{sub.subUid}</span>
                    </div>
                    <div className="mt-2 flex flex-col gap-1.5 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Registration time</span>
                        <span className="text-[#f9593b]">{sub.createdAt || sub.registeredDateKey}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Deposit amount</span>
                        <span className="text-[#fbbf24] font-semibold">
                          ₹{formatInrDecimal(maxDep)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Top App-Matched Navy Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center border-b border-[#efe3dc] shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Commission Details</h1>
        </header>

        {/* Blue Accent Top Strip Behind Floating 2-Button Card */}
        <div className="relative">
          <div className="h-[36px] w-full bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#e04328] relative overflow-hidden">
            <div className="absolute -left-6 -top-8 w-36 h-20 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-0 -top-6 w-28 h-16 rounded-full bg-white/10 pointer-events-none" />
          </div>

          {/* Floating Dark-Navy 2-Column Action Card (Invitation reward rules | Invitation record) */}
          <div className="-mt-[24px] mx-3 relative z-10 rounded-[12px] bg-[#ffffff] border border-[#efe3dc] shadow-[0_6px_18px_rgba(8,14,48,0.45)] py-3.5 px-2 grid grid-cols-2 items-center">
            <button
              type="button"
              onClick={() => setActiveModal('rules')}
              className="flex flex-col items-center justify-center active:scale-95 transition-transform focus:outline-none"
            >
              {/* Soft Sky-Blue Layered Document Badge SVG */}
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="invRulesBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ff9472" />
                    <stop offset="100%" stopColor="#f9593b" />
                  </linearGradient>
                </defs>
                <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#invRulesBg)" />
                <rect x="12" y="10" width="18" height="22" rx="3" fill="#ff9472" />
                <rect x="17" y="15" width="19" height="23" rx="3" fill="#ffffff" />
                <rect x="21" y="21" width="11" height="2.4" rx="1.2" fill="#ff9472" />
                <rect x="21" y="26.5" width="11" height="2.4" rx="1.2" fill="#ff9472" />
                <rect x="21" y="32" width="7.5" height="2.4" rx="1.2" fill="#ff9472" />
              </svg>
              <span className="mt-1.5 text-[12px] text-[#f9593b] font-normal leading-tight">
                Invitation reward rules
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('record')}
              className="flex flex-col items-center justify-center active:scale-95 transition-transform focus:outline-none"
            >
              {/* Soft Mint-Green Notebook Bookmark Badge SVG */}
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="invRecordBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#4be0a8" />
                    <stop offset="100%" stopColor="#16bd7f" />
                  </linearGradient>
                </defs>
                <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#invRecordBg)" />
                <rect x="13" y="11" width="22" height="26" rx="3.5" fill="#e8fff5" />
                <path d="M21 11H27V21L24 18.8L21 21V11Z" fill="#ffad33" />
                <rect x="17.5" y="25" width="13" height="2.3" rx="1.15" fill="#7be0b8" />
                <rect x="17.5" y="30" width="9.5" height="2.3" rx="1.15" fill="#7be0b8" />
              </svg>
              <span className="mt-1.5 text-[12px] text-[#f9593b] font-normal leading-tight">
                Invitation record
              </span>
            </button>
          </div>
        </div>

        {/* Bonus Cards Stack (Bonus 1 .. Bonus 6) */}
        <div className="mt-3 px-3 flex flex-col gap-3">
          {INVITATION_BONUS_TIERS.map((tier) => {
            const isClaimed = progress.claimedTiers.includes(tier.tier);
            const depositCountForTier = getTierDepositCount(tier.tier, tier.minFirstDeposit);
            const shownInvitees = Math.min(progress.registeredCount, tier.requiredUsers);
            const shownDeposits = Math.min(depositCountForTier, tier.requiredUsers);
            const isCompleted =
              progress.registeredCount >= tier.requiredUsers &&
              depositCountForTier >= tier.requiredUsers;
            const canClaim = !isClaimed && isCompleted;

            return (
              <div
                key={tier.tier}
                className="bg-[#ffffff] border border-[#efe3dc] rounded-[10px] shadow-[0_4px_16px_rgba(9,14,48,0.35)] relative"
              >
                {/* Card Top Header: Green Curved Ribbon Tab + Amber Bonus Value */}
                <div className="flex items-center justify-between pr-3.5 border-b border-[#efe3dc]">
                  <div className="h-[35px] w-[46%] max-w-[172px] rounded-tl-[9px] rounded-br-[22px] bg-[#12b859] pl-3 pr-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-white text-[13px] font-normal leading-none">Bonus</span>
                      <span className="w-[18px] h-[18px] rounded-full bg-white text-[#12b859] text-[12px] font-bold flex items-center justify-center leading-none">
                        {tier.tier}
                      </span>
                    </div>

                    {/* Status Circle inside Green Ribbon: Checkmark if complete/claimed, X if unfinished */}
                    <span className="w-[21px] h-[21px] rounded-full bg-white flex items-center justify-center shrink-0">
                      {isCompleted || isClaimed ? (
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path
                            d="M3.2 8.4L6.4 11.6L12.8 4.8"
                            stroke="#12b859"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                          <path
                            d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5"
                            stroke="#6d7485"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                    </span>
                  </div>

                  <span className="text-[#fbbf24] text-[14.5px] font-semibold tracking-tight">
                    ₹{formatInrDecimal(tier.bonus)}
                  </span>
                </div>

                {/* Two Stacked Soft-Navy Detail Bars */}
                <div className="px-3 pt-2.5 flex flex-col gap-[6px]">
                  <div className="bg-[#faf5f2] rounded-[5px] px-3 py-[7px] grid grid-cols-[1fr_110px] items-center">
                    <span className="text-[12.5px] text-[#4a5163] font-normal">
                      Number of invitees
                    </span>
                    <span className="text-center text-[13px] text-[#1f2433] font-semibold">
                      {tier.requiredUsers}
                    </span>
                  </div>

                  <div className="bg-[#faf5f2] rounded-[5px] px-3 py-[7px] grid grid-cols-[1fr_110px] items-center">
                    <span className="text-[12.5px] text-[#4a5163] font-normal">
                      Recharge per people
                    </span>
                    <span className="text-center text-[13px] text-[#ff6b6b] font-semibold">
                      ₹{formatInrDecimal(tier.minFirstDeposit)}
                    </span>
                  </div>
                </div>

                {/* Ticket Perforated Divider with Semicircular Left & Right Notches Matching #1b2256 App Bg */}
                <div className="relative h-[18px] flex items-center my-1">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[9px] w-[16px] h-[16px] rounded-full bg-[#faf5f2] border-r border-[#efe3dc]"
                  />
                  <div className="w-full mx-3 border-t border-dashed border-[#efe3dc]" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-[9px] w-[16px] h-[16px] rounded-full bg-[#faf5f2] border-l border-[#efe3dc]"
                  />
                </div>

                {/* 2-Column Live Progress Counters */}
                <div className="relative grid grid-cols-2 items-center py-1">
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1px] h-[28px] bg-[#fff4ef]"
                  />

                  <div className="flex flex-col items-center justify-center">
                    <span className="text-[15px] font-medium text-[#fbbf24] leading-tight">
                      {shownInvitees} / {tier.requiredUsers}
                    </span>
                    <span className="text-[11.5px] text-[#6d7485] mt-1">
                      Number of invitees
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center">
                    <span className="text-[15px] font-medium text-[#ff6b6b] leading-tight">
                      {shownDeposits} / {tier.requiredUsers}
                    </span>
                    <span className="text-[11.5px] text-[#6d7485] mt-1">
                      Deposit number
                    </span>
                  </div>
                </div>

                {/* Bottom Full-Width Pill Action Button */}
                <div className="px-3 pt-2.5 pb-3.5">
                  <button
                    type="button"
                    disabled={claimingTier === tier.tier || isClaimed}
                    onClick={() => handleClaim(tier.tier, tier.requiredUsers, tier.minFirstDeposit)}
                    className={`w-full h-[38px] rounded-full text-[14.5px] font-medium flex items-center justify-center transition-all focus:outline-none ${
                      isClaimed
                        ? 'bg-[#12b859] text-white cursor-default'
                        : canClaim
                        ? 'bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#f2492d] text-white shadow-[0_4px_14px_rgba(30,134,255,0.4)] active:scale-[0.985]'
                        : 'bg-[#fff4ef] text-[#4a5163] active:scale-[0.99]'
                    }`}
                  >
                    {isClaimed
                      ? 'Received'
                      : claimingTier === tier.tier
                      ? 'Receiving...'
                      : canClaim
                      ? 'Receive'
                      : 'Unfinished'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 4. INVITATION RULES PAGE (DMX CLUB branding)
// Matches Screenshot_20261120_125054 & Screenshot_20261120_125059
// =========================================================================
const RULES_LEVEL_TABLE = [
  { level: 'L0', teamNumber: '0', teamBetting: '0', teamDeposit: '0' },
  { level: 'L1', teamNumber: '10', teamBetting: '500K', teamDeposit: '100K' },
  { level: 'L2', teamNumber: '15', teamBetting: '1,000K', teamDeposit: '200K' },
  { level: 'L3', teamNumber: '20', teamBetting: '2.50M', teamDeposit: '500K' },
  { level: 'L4', teamNumber: '25', teamBetting: '3.50M', teamDeposit: '700K' },
  { level: 'L5', teamNumber: '30', teamBetting: '5M', teamDeposit: '1,000K' },
  { level: 'L6', teamNumber: '50', teamBetting: '10M', teamDeposit: '2M' },
  { level: 'L7', teamNumber: '100', teamBetting: '100M', teamDeposit: '20M' },
  { level: 'L8', teamNumber: '500', teamBetting: '500M', teamDeposit: '100M' },
  { level: 'L9', teamNumber: '1000', teamBetting: '1,000M', teamDeposit: '200M' },
  { level: 'L10', teamNumber: '5000', teamBetting: '1,500M', teamDeposit: '300M' },
];

const LevelCrownBadge: React.FC<{ label: string }> = ({ label }) => (
  <div className="inline-flex items-center gap-0.5">
    <svg width="20" height="16" viewBox="0 0 24 18" fill="none" aria-hidden="true">
      <path
        d="M2 15L4.5 5.5L9.5 10L12 3.5L14.5 10L19.5 5.5L22 15H2Z"
        fill="url(#crownGrad)"
      />
      <rect x="3" y="15.5" width="18" height="2" rx="1" fill="#f9593b" />
      <defs>
        <linearGradient id="crownGrad" x1="12" y1="3" x2="12" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff9472" />
          <stop offset="1" stopColor="#f9593b" />
        </linearGradient>
      </defs>
    </svg>
    <span className="px-1.5 py-0.5 rounded-[3px] bg-[#f9593b] text-white text-[10px] font-bold leading-none">
      {label}
    </span>
  </div>
);

const RuleCard: React.FC<{ num: string; children: React.ReactNode }> = ({ num, children }) => (
  <div className="shrink-0 rounded-[10px] bg-[#ffffff] overflow-hidden shadow-sm">
    <div className="flex justify-center">
      <div className="relative px-10 py-1 bg-gradient-to-r from-[#ff7e52] to-[#f9593b] rounded-b-[14px] text-white text-[12px] font-semibold tracking-wider">
        {num}
      </div>
    </div>
    <div className="px-3.5 pt-2.5 pb-4 text-[#4a5163] text-[12.5px] leading-[1.6]">{children}</div>
  </div>
);

interface InvitationRulesPageProps {
  onBack: () => void;
  onOpenRebateRatio: () => void;
}

export const InvitationRulesPage: React.FC<InvitationRulesPageProps> = ({
  onBack,
  onOpenRebateRatio,
}) => (
  <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
    <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2]" />
        </button>
        <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Rules</h1>
      </header>

      {/* Title Banner */}
      <div className="pt-4 pb-3 px-4 text-center">
        <h2 className="text-[#f9593b] text-[17px] font-bold tracking-tight">
          【Promotion partner】program
        </h2>
        <p className="text-[#6d7485] text-[12.5px] mt-1">
          This activity is valid for a long time
        </p>
      </div>

      {/* Rules 01..08 */}
      <div className="px-3 flex flex-col gap-3">
        <RuleCard num="01">
          There are 6 subordinate levels in inviting friends, if A invites B, then B is a level 1
          subordinate of A. If B invites C, then C is a level 1 subordinate of B and also a level 2
          subordinate of A. If C invites D, then D is a level 1 subordinate of C, at the same time
          a level 2 subordinate of B and also a level 3 subordinate of A.
        </RuleCard>

        <RuleCard num="02">
          When inviting friends to register, you must send the invitation link provided or enter
          the invitation code manually so that your friends become your level 1 subordinates.
        </RuleCard>

        <RuleCard num="03">
          The invitee registers via the inviter&apos;s invitation code and completes the deposit,
          shortly after that the commission will be received immediately
        </RuleCard>

        <RuleCard num="04">
          The calculation of yesterday&apos;s commission starts every morning at 01:00. After the
          commission calculation is completed, the commission is rewarded to the wallet and can be
          viewed through the commission collection record.
        </RuleCard>

        {/* Rule 05 + 11-Row Rebate Level Table */}
        <div className="shrink-0 rounded-[10px] bg-[#ffffff] overflow-hidden shadow-sm">
          <div className="flex justify-center">
            <div className="px-10 py-1 bg-gradient-to-r from-[#ff7e52] to-[#f9593b] rounded-b-[14px] text-white text-[12px] font-semibold tracking-wider">
              05
            </div>
          </div>
          <div className="px-3.5 pt-2.5 pb-3.5 text-[#4a5163] text-[12.5px] leading-[1.6]">
            <p>Commission rates vary depending on your agency level on that day</p>
            <p className="mt-1">Number of Teams: How many downline deposits you have to date.</p>
            <p className="mt-1">
              Team Deposits: The total number of deposits made by your downline in one day.
            </p>
            <p className="mt-1">Team Deposit: Your downline deposits within one day.</p>
          </div>

          {/* Rebate Level Table */}
          <div className="overflow-hidden border-t border-[#efe3dc]">
            <div className="grid grid-cols-4 bg-[#fff4ef] py-2.5 px-2 text-center text-[#1f2433] text-[11px] font-semibold">
              <div>Rebate level</div>
              <div>Team Number</div>
              <div>Team Betting</div>
              <div>Team Deposit</div>
            </div>
            <div className="divide-y divide-[#efe3dc]">
              {RULES_LEVEL_TABLE.map((row, idx) => (
                <div
                  key={row.level}
                  className={`grid grid-cols-4 py-2.5 px-2 items-center text-center text-[12px] ${
                    idx % 2 === 0 ? 'bg-[#ffffff]' : 'bg-[#ffffff]'
                  }`}
                >
                  <div className="flex justify-center">
                    <LevelCrownBadge label={row.level} />
                  </div>
                  <div className="text-[#f9593b]">{row.teamNumber}</div>
                  <div className="text-[#f9593b]">{row.teamBetting}</div>
                  <div className="text-[#f9593b]">{row.teamDeposit}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <RuleCard num="06">
          <p>
            The commission percentage depends on the membership level. The higher the membership
            level, the higher the bonus percentage. Different game types also have different payout
            percentages.
          </p>
          <p className="mt-1">The commission rate is specifically explained as follows</p>
          <button
            type="button"
            onClick={onOpenRebateRatio}
            className="mt-1.5 text-[#e65555] hover:text-[#ff7878] text-[12.5px] font-medium focus:outline-none"
          >
            View rebate ratio &gt;&gt;
          </button>
        </RuleCard>

        <RuleCard num="07">
          TOP20 commission rankings will be randomly awarded with a separate bonus
        </RuleCard>

        <RuleCard num="08">
          The final interpretation of this activity belongs to DMX CLUB
        </RuleCard>
      </div>
    </div>
  </div>
);

// =========================================================================
// 5. REBATE RATIO PAGE
// Matches Screenshot_20261120_125112 & Screenshot_20261120_125116
// =========================================================================
type RebateCategoryKey = 'Lottery' | 'Casino' | 'Sports' | 'Rummy' | 'Slots';

interface RebateLevelRates {
  level: string;
  rates: [string, string, string, string, string, string];
}

const LOTTERY_REBATE_LEVELS: RebateLevelRates[] = [
  { level: 'L0', rates: ['0.6%', '0.18%', '0.054%', '0.0162%', '0.00486%', '0.001458%'] },
  { level: 'L1', rates: ['0.7%', '0.245%', '0.08575%', '0.030012%', '0.010504%', '0.003677%'] },
  { level: 'L2', rates: ['0.75%', '0.28125%', '0.105469%', '0.039551%', '0.014832%', '0.005562%'] },
  { level: 'L3', rates: ['0.8%', '0.32%', '0.128%', '0.0512%', '0.02048%', '0.008192%'] },
  { level: 'L4', rates: ['0.85%', '0.36125%', '0.153531%', '0.065251%', '0.027732%', '0.011786%'] },
  { level: 'L5', rates: ['0.9%', '0.405%', '0.18225%', '0.082012%', '0.036906%', '0.016608%'] },
  { level: 'L6', rates: ['1%', '0.5%', '0.25%', '0.125%', '0.0625%', '0.03125%'] },
  { level: 'L7', rates: ['1.1%', '0.605%', '0.33275%', '0.183013%', '0.100657%', '0.055361%'] },
  { level: 'L8', rates: ['1.2%', '0.72%', '0.432%', '0.2592%', '0.15552%', '0.093312%'] },
  { level: 'L9', rates: ['1.4%', '0.98%', '0.686%', '0.4802%', '0.33614%', '0.235298%'] },
  { level: 'L10', rates: ['0%', '0%', '0%', '0%', '0%', '0%'] },
];

const REBATE_BY_CATEGORY: Record<RebateCategoryKey, RebateLevelRates[]> = {
  Lottery: LOTTERY_REBATE_LEVELS,
  Casino: [
    { level: 'L0', rates: ['0.3%', '0.09%', '0.027%', '0.0081%', '0.00243%', '0.000729%'] },
    { level: 'L1', rates: ['0.35%', '0.1225%', '0.042875%', '0.015006%', '0.005252%', '0.001838%'] },
    { level: 'L2', rates: ['0.4%', '0.15%', '0.05625%', '0.021094%', '0.00791%', '0.002966%'] },
    { level: 'L3', rates: ['0.45%', '0.18%', '0.072%', '0.0288%', '0.01152%', '0.004608%'] },
    { level: 'L4', rates: ['0.5%', '0.2125%', '0.090313%', '0.038383%', '0.016313%', '0.006933%'] },
    { level: 'L5', rates: ['0.55%', '0.2475%', '0.111375%', '0.050119%', '0.022553%', '0.010149%'] },
    { level: 'L6', rates: ['0.6%', '0.3%', '0.15%', '0.075%', '0.0375%', '0.01875%'] },
    { level: 'L7', rates: ['0.65%', '0.3575%', '0.196625%', '0.108144%', '0.059479%', '0.032713%'] },
    { level: 'L8', rates: ['0.7%', '0.42%', '0.252%', '0.1512%', '0.09072%', '0.054432%'] },
    { level: 'L9', rates: ['0.8%', '0.56%', '0.392%', '0.2744%', '0.19208%', '0.134456%'] },
    { level: 'L10', rates: ['0%', '0%', '0%', '0%', '0%', '0%'] },
  ],
  Sports: [
    { level: 'L0', rates: ['0.3%', '0.09%', '0.027%', '0.0081%', '0.00243%', '0.000729%'] },
    { level: 'L1', rates: ['0.35%', '0.1225%', '0.042875%', '0.015006%', '0.005252%', '0.001838%'] },
    { level: 'L2', rates: ['0.4%', '0.15%', '0.05625%', '0.021094%', '0.00791%', '0.002966%'] },
    { level: 'L3', rates: ['0.45%', '0.18%', '0.072%', '0.0288%', '0.01152%', '0.004608%'] },
    { level: 'L4', rates: ['0.5%', '0.2125%', '0.090313%', '0.038383%', '0.016313%', '0.006933%'] },
    { level: 'L5', rates: ['0.55%', '0.2475%', '0.111375%', '0.050119%', '0.022553%', '0.010149%'] },
    { level: 'L6', rates: ['0.6%', '0.3%', '0.15%', '0.075%', '0.0375%', '0.01875%'] },
    { level: 'L7', rates: ['0.65%', '0.3575%', '0.196625%', '0.108144%', '0.059479%', '0.032713%'] },
    { level: 'L8', rates: ['0.7%', '0.42%', '0.252%', '0.1512%', '0.09072%', '0.054432%'] },
    { level: 'L9', rates: ['0.8%', '0.56%', '0.392%', '0.2744%', '0.19208%', '0.134456%'] },
    { level: 'L10', rates: ['0%', '0%', '0%', '0%', '0%', '0%'] },
  ],
  Rummy: [
    { level: 'L0', rates: ['0.3%', '0.09%', '0.027%', '0.0081%', '0.00243%', '0.000729%'] },
    { level: 'L1', rates: ['0.35%', '0.1225%', '0.042875%', '0.015006%', '0.005252%', '0.001838%'] },
    { level: 'L2', rates: ['0.4%', '0.15%', '0.05625%', '0.021094%', '0.00791%', '0.002966%'] },
    { level: 'L3', rates: ['0.45%', '0.18%', '0.072%', '0.0288%', '0.01152%', '0.004608%'] },
    { level: 'L4', rates: ['0.5%', '0.2125%', '0.090313%', '0.038383%', '0.016313%', '0.006933%'] },
    { level: 'L5', rates: ['0.55%', '0.2475%', '0.111375%', '0.050119%', '0.022553%', '0.010149%'] },
    { level: 'L6', rates: ['0.6%', '0.3%', '0.15%', '0.075%', '0.0375%', '0.01875%'] },
    { level: 'L7', rates: ['0.65%', '0.3575%', '0.196625%', '0.108144%', '0.059479%', '0.032713%'] },
    { level: 'L8', rates: ['0.7%', '0.42%', '0.252%', '0.1512%', '0.09072%', '0.054432%'] },
    { level: 'L9', rates: ['0.8%', '0.56%', '0.392%', '0.2744%', '0.19208%', '0.134456%'] },
    { level: 'L10', rates: ['0%', '0%', '0%', '0%', '0%', '0%'] },
  ],
  Slots: LOTTERY_REBATE_LEVELS,
};

const RebateTabIcon: React.FC<{ tab: RebateCategoryKey; active: boolean }> = ({ tab, active }) => {
  const stroke = active ? '#ffffff' : '#8a98c7';
  if (tab === 'Lottery') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
        <circle cx="12" cy="12" r="4" fill={active ? '#ffffff' : 'none'} stroke={stroke} strokeWidth="1.5" />
        <text
          x="12"
          y="14.2"
          textAnchor="middle"
          fill={active ? '#0082ff' : stroke}
          fontSize="6.5"
          fontWeight="bold"
        >
          8
        </text>
      </svg>
    );
  }
  if (tab === 'Casino') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4" y="6.5" width="16" height="12" rx="2.5" stroke={stroke} strokeWidth="1.8" />
        <path d="M9 4l3 2.5L15 4" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9.5" cy="12.5" r="1.4" fill={stroke} />
        <circle cx="14.5" cy="12.5" r="1.4" fill={stroke} />
      </svg>
    );
  }
  if (tab === 'Sports') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
        <polygon points="12,7.5 15.8,10.2 14.3,14.8 9.7,14.8 8.2,10.2" stroke={stroke} strokeWidth="1.4" fill="none" />
      </svg>
    );
  }
  if (tab === 'Rummy') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4.5" y="4" width="10.5" height="14.5" rx="2" stroke={stroke} strokeWidth="1.7" />
        <rect x="9.5" y="6" width="10" height="14" rx="2" stroke={stroke} strokeWidth="1.7" fill={active ? '#0a8aff' : '#222b65'} />
        <path d="M14.5 10.5l2 2.5-2 2.5-2-2.5 2-2.5z" fill={stroke} />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="12" rx="2.5" stroke={stroke} strokeWidth="1.8" />
      <path d="M9.5 6v12M14.5 6v12" stroke={stroke} strokeWidth="1.6" />
      <circle cx="6.5" cy="12" r="1.2" fill={stroke} />
      <circle cx="12" cy="12" r="1.2" fill={stroke} />
      <circle cx="17.5" cy="12" r="1.2" fill={stroke} />
    </svg>
  );
};

interface RebateRatioPageProps {
  onBack: () => void;
}

export const RebateRatioPage: React.FC<RebateRatioPageProps> = ({ onBack }) => {
  const [activeCategory, setActiveCategory] = useState<RebateCategoryKey>('Lottery');
  const categories: RebateCategoryKey[] = ['Lottery', 'Casino', 'Sports', 'Rummy', 'Slots'];
  const levels = REBATE_BY_CATEGORY[activeCategory];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-normal tracking-wide">Rebate ratio</h1>
        </header>

        {/* Horizontal Category Tabs */}
        <div className="px-3 pt-2.5 pb-2 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-w-[84px] h-[52px] rounded-[8px] px-3 flex flex-col items-center justify-center gap-1 shrink-0 transition-all focus:outline-none ${
                  active
                    ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_14px_rgba(249,89,59,0.35)]'
                    : 'bg-white text-[#6d7485] hover:text-[#f9593b]'
                }`}
              >
                <RebateTabIcon tab={cat} active={active} />
                <span className="text-[11.5px] font-medium leading-none">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Rebate Level L0..L10 Cards */}
        <div className="px-3 pt-1 flex flex-col gap-3">
          {levels.map((lvl) => (
            <div
              key={lvl.level}
              className="rounded-[10px] bg-[#ffffff] px-3.5 py-3.5 shadow-sm"
            >
              <div className="flex items-baseline gap-1.5 mb-2.5">
                <span className="text-[#1f2433] text-[14px] font-medium">Rebate level</span>
                <span className="text-[#f9593b] text-[16px] font-extrabold italic tracking-tight">
                  {lvl.level}
                </span>
              </div>

              <div className="relative flex flex-col gap-2">
                {lvl.rates.map((rate, idx) => (
                  <div
                    key={idx}
                    className="relative flex items-center justify-between text-[12px] leading-snug"
                  >
                    {/* Vertical dotted connector between rings */}
                    {idx < lvl.rates.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-[5px] top-[14px] bottom-[-10px] border-l border-dashed border-[#eadcd4]"
                      />
                    )}

                    <div className="flex items-center gap-2.5">
                      <span className="relative z-10 w-[11px] h-[11px] rounded-full border-[2px] border-[#f9593b] bg-[#faf5f2] flex items-center justify-center shrink-0">
                        <span className="w-[3px] h-[3px] rounded-full bg-white" />
                      </span>
                      <span className="text-[#6d7485]">
                        {idx + 1} level lower level commission rebate
                      </span>
                    </div>

                    <span className="text-[#f9593b] font-medium shrink-0 ml-2">{rate}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
