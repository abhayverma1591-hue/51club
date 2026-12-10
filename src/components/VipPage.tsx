import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Lock, CheckCircle2 } from 'lucide-react';
import {
  VIP_LEVELS,
  VIP_RULES,
  formatNumberWithCommas,
} from '../shared/financeTypes';
import type { AccountSummary, VipHistoryRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration, VipEmblemSvg } from './SharedIcons';
import { UserAvatarCircle } from './SettingsCenterPage';

interface VipPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  onAccountUpdated: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const VipPage: React.FC<VipPageProps> = ({
  account,
  onBack,
  onAccountUpdated,
  setGlobalLoading,
  showToast,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const lvl = account?.vipLevel ?? 0;
    return lvl > 0 ? Math.min(9, lvl - 1) : 0;
  });
  const [activeSubTab, setActiveSubTab] = useState<'history' | 'rules'>('history');
  const [vipHistory, setVipHistory] = useState<VipHistoryRecord[]>([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  const loadVipHistory = async () => {
    setGlobalLoading(true);
    try {
      const res = await api.listVipHistory();
      setVipHistory(res.history || []);
    } catch {
      // ignore if empty
    } finally {
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadVipHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentVipLevel = account?.vipLevel ?? 0;
  const currentExp = account?.vipExp ?? 0;
  const daysUntilPayout = account?.daysUntilPayout ?? 12;
  const displayName = account?.memberName || 'MEMBERNNGEZTTQ';
  const claimedLevelRewards = account?.claimedLevelRewards || [];
  const currentMonthKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  })();
  const monthlyAlreadyClaimed = account?.claimedMonthlyRewardMonth === currentMonthKey;

  const activeTier = VIP_LEVELS[selectedIndex] || VIP_LEVELS[0];

  const scrollToCard = (idx: number) => {
    setSelectedIndex(idx);
    const el = carouselRef.current;
    if (!el) return;
    const cardEl = el.children[idx] as HTMLElement | undefined;
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closestIdx = selectedIndex;
    let minDist = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement;
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const dist = Math.abs(center - childCenter);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    if (closestIdx !== selectedIndex) {
      setSelectedIndex(closestIdx);
    }
  };

  const handleClaimLevelUp = async (level: number) => {
    setGlobalLoading(true);
    try {
      const res = await api.claimVipLevelReward(level);
      onAccountUpdated(res.account);
      showToast(res.message);
      const hist = await api.listVipHistory();
      setVipHistory(hist.history || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim reward');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleClaimMonthly = async () => {
    setGlobalLoading(true);
    try {
      const res = await api.claimVipMonthlyReward();
      onAccountUpdated(res.account);
      showToast(res.message);
      const hist = await api.listVipHistory();
      setVipHistory(hist.history || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim monthly reward');
    } finally {
      setGlobalLoading(false);
    }
  };

  const visibleHistory = showAllHistory ? vipHistory : vipHistory.slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto overflow-x-hidden">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12 overflow-x-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">VIP</h1>
        </header>

        {/* Top Member VIP Banner */}
        <div className="bg-[#ffffff] px-4 pt-3 pb-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <UserAvatarCircle avatarId={account?.avatarId} size={62} />

            <div className="flex flex-col items-start min-w-0">
              {/* Silver/Gold Current VIP Badge */}
              <div className="h-[20px] px-2.5 rounded-full bg-gradient-to-r from-[#6d7485] via-[#4a5163] to-[#6d7485] flex items-center gap-1 shadow-sm">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <polygon
                    points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
                    fill="#ffffff"
                  />
                </svg>
                <span className="text-white text-[10.5px] font-extrabold italic leading-none">
                  VIP{currentVipLevel}
                </span>
              </div>

              <span className="mt-1.5 text-[#1f2433] text-[14.5px] font-medium tracking-wide truncate">
                {displayName}
              </span>
            </div>
          </div>

          {/* 2 Stat Tiles: My experience | Payout time */}
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <div className="rounded-[8px] bg-[#fff4ef] py-2.5 px-3 text-center shadow-inner">
              <div className="text-[#f9593b] text-[14px] font-bold leading-tight">
                {formatNumberWithCommas(currentExp)} EXP
              </div>
              <div className="text-[#6d7485] text-[11px] mt-1">My experience</div>
            </div>

            <div className="rounded-[8px] bg-[#fff4ef] py-2.5 px-3 text-center shadow-inner">
              <div className="text-[#1f2433] text-[14px] font-bold leading-tight">
                {daysUntilPayout} <span className="text-[#4a5163] text-[12px] font-normal">Days</span>
              </div>
              <div className="text-[#6d7485] text-[11px] mt-1">Payout time</div>
            </div>
          </div>
        </div>

        {/* Settlement Notice Strip */}
        <div className="px-3 pt-3 shrink-0">
          <div className="rounded-[6px] border border-[#efe3dc] bg-[#ffffff] py-1.5 px-3 text-center text-[#6d7485] text-[11px]">
            VIP level rewards are settled at 2:00 am on the 1st of every month
          </div>
        </div>

        {/* Horizontal Swipeable VIP1 - VIP10 Card Carousel */}
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="mt-3 shrink-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory px-4 pb-1 no-scrollbar"
        >
          {VIP_LEVELS.map((tier, idx) => {
            const isUnlocked = currentVipLevel >= tier.level;
            const remainingExp = Math.max(0, tier.requiredExp - currentExp);
            const progressPct = Math.min(100, (currentExp / tier.requiredExp) * 100);

            return (
              <div
                key={tier.level}
                onClick={() => scrollToCard(idx)}
                className={`snap-center shrink-0 w-[78%] max-w-[298px] min-h-[178px] rounded-[12px] bg-gradient-to-br ${tier.gradientClass} px-3.5 py-3.5 relative overflow-hidden shadow-xl cursor-pointer select-none flex flex-col justify-between`}
              >
                {/* Decorative translucent light sheen */}
                <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/15 pointer-events-none" />
                <div className="absolute left-1/3 bottom-0 w-36 h-16 rounded-full bg-white/10 blur-xl pointer-events-none" />

                <div className="relative z-10 flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    {/* Crown + VIP{n} + Lock Status */}
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <svg width="16" height="14" viewBox="0 0 24 20" fill="none" aria-hidden="true" className="shrink-0">
                        <path
                          d="M2 16L4 5l5.5 4.5L12 3l2.5 6.5L20 5l2 11H2z"
                          fill="#fff6cc"
                        />
                      </svg>
                      <span className="text-white text-[18px] font-extrabold italic leading-none tracking-tight shrink-0">
                        VIP{tier.level}
                      </span>

                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-0.5 text-[#dcfce7] text-[10.5px] font-medium ml-0.5 whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>Unlocked</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-white/90 text-[10.5px] font-normal ml-0.5 whitespace-nowrap">
                          <span className="w-3.5 h-3.5 rounded-full bg-[#e5484d] inline-flex items-center justify-center shrink-0">
                            <Lock className="w-2 h-2 text-white" />
                          </span>
                          <span>Not open yet</span>
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-white/95 text-[11px] leading-[1.35] font-normal line-clamp-2">
                      {isUnlocked ? (
                        <>VIP{tier.level} unlocked! Maintain valid bets to keep benefits.</>
                      ) : (
                        <>
                          Upgrading VIP{tier.level} requires{' '}
                          <span className="font-semibold">{remainingExp}EXP</span>
                        </>
                      )}
                    </p>

                    <div className="mt-2.5 inline-block px-2.5 py-0.5 rounded-[4px] border border-white/55 bg-white/10 text-white text-[10.5px] font-medium">
                      Bet ₹1=1EXP
                    </div>
                  </div>

                  {/* Right Metallic Emblem SVG */}
                  <div className="shrink-0 -mt-1 -mr-1 scale-[0.84] origin-top-right">
                    <VipEmblemSvg
                      level={tier.level}
                      primary={tier.badgePrimary}
                      secondary={tier.badgeSecondary}
                      accent={tier.badgeAccent}
                    />
                  </div>
                </div>

                {/* Progress Bar Section */}
                <div className="relative z-10 mt-3">
                  <div className="flex justify-end text-white/95 text-[10.5px] font-medium mb-1">
                    VIP{tier.level}
                  </div>
                  <div className="w-full h-[7px] rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(progressPct, currentExp > 0 ? 4 : 0)}%`,
                        backgroundColor: tier.progressBarColor,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-1.5 text-[10.5px]">
                    <span className="px-2 py-0.5 rounded-full bg-black/20 text-white font-medium whitespace-nowrap shrink-0 tabular-nums">
                      {currentExp}/{tier.requiredExp}
                    </span>
                    <span className="text-white/95 text-right leading-tight truncate">
                      {tier.requiredExp} EXP can be leveled up
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Small Quick Level Indicator Dots */}
        <div className="mt-2 shrink-0 flex items-center justify-center gap-1.5">
          {VIP_LEVELS.map((tier, idx) => (
            <button
              key={tier.level}
              type="button"
              onClick={() => scrollToCard(idx)}
              aria-label={`Select VIP${tier.level}`}
              className={`h-1.5 rounded-full transition-all focus:outline-none ${
                idx === selectedIndex ? 'w-5 bg-[#f9593b]' : 'w-1.5 bg-[#e3cfc6]'
              }`}
            />
          ))}
        </div>

        {/* VIP{n} Benefits level Card */}
        <div className="mx-3 mt-3 shrink-0 rounded-[10px] bg-[#ffffff] p-3.5 shadow-md">
          <div className="flex items-center gap-2 pb-3 border-b border-[#efe3dc]">
            {/* Blue Diamond SVG */}
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <polygon points="6,4 18,4 22,10 12,21 2,10" fill="#f9593b" />
              <polygon points="6,4 12,10 2,10" fill="#ff9472" />
              <polygon points="18,4 22,10 12,10" fill="#f9593b" />
              <polygon points="12,10 22,10 12,21" fill="#f9593b" />
            </svg>
            <h2 className="text-[#1f2433] text-[14.5px] font-bold tracking-tight">
              VIP{activeTier.level} Benefits level
            </h2>
          </div>

          <div className="mt-3 flex flex-col gap-3.5">
            {/* 1. Level up rewards */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[42px] h-[42px] rounded-[10px] bg-gradient-to-br from-[#ff7e52] to-[#f2492d] flex items-center justify-center shrink-0 shadow-sm">
                  <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                    <rect x="4" y="10" width="20" height="4.5" rx="1.2" fill="#ffd43b" />
                    <rect x="6" y="14.5" width="16" height="9.5" rx="2" fill="#fcc419" />
                    <path d="M14 10v14" stroke="#f08c00" strokeWidth="2.4" />
                    <path
                      d="M10.5 10c-2 0-3-1.4-2.3-2.9.6-1.3 2.5-1.4 3.8.2L14 10l2-2.7c1.3-1.6 3.2-1.5 3.8-.2.7 1.5-.3 2.9-2.3 2.9"
                      stroke="#ffe066"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-[#1f2433] text-[13.5px] font-medium leading-tight">
                    Level up rewards
                  </div>
                  <div className="text-[#6d7485] text-[11px] leading-tight mt-0.5">
                    Each account can only receive 1 time
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                {currentVipLevel >= activeTier.level &&
                !claimedLevelRewards.includes(activeTier.level) ? (
                  <button
                    type="button"
                    onClick={() => handleClaimLevelUp(activeTier.level)}
                    className="h-[26px] px-3 rounded-full bg-gradient-to-r from-[#22c55e] to-[#16a34a] text-white text-[11.5px] font-semibold shadow-sm active:scale-95 transition-transform"
                  >
                    Claim ₹{formatNumberWithCommas(activeTier.levelUpReward)}
                  </button>
                ) : (
                  <>
                    <div className="min-w-[74px] h-[20px] px-2 rounded-[4px] border border-[#f59f2a]/60 bg-[#faf5f2] flex items-center justify-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect x="3" y="6" width="18" height="13" rx="2.5" fill="#f59f2a" />
                        <rect x="15" y="10.5" width="6" height="4" rx="1.5" fill="#ffd43b" />
                      </svg>
                      <span className="text-[#f59f2a] text-[11.5px] font-semibold">
                        {formatNumberWithCommas(activeTier.levelUpReward)}
                      </span>
                    </div>
                    <div className="min-w-[74px] h-[20px] px-2 rounded-[4px] border border-[#f9593b]/55 bg-[#faf5f2] flex items-center justify-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" fill="#f9593b" />
                        <path
                          d="M12 16s-4.5-2.7-4.5-5.3a2.5 2.5 0 0 1 4.5-1.5 2.5 2.5 0 0 1 4.5 1.5C16.5 13.3 12 16 12 16z"
                          fill="#ffffff"
                        />
                      </svg>
                      <span className="text-[#f9593b] text-[11.5px] font-semibold">
                        {claimedLevelRewards.includes(activeTier.level) ? 'Claimed' : '0'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 2. Monthly reward (VIP3 to VIP10, matching reference screenshots) */}
            {activeTier.monthlyReward > 0 && (
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[42px] h-[42px] rounded-[10px] bg-gradient-to-br from-[#ff7e52] to-[#f2492d] flex items-center justify-center shrink-0 shadow-sm">
                    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                      <circle cx="14" cy="14" r="11" fill="#f59f00" />
                      <circle cx="14" cy="14" r="8.5" fill="#ffd43b" />
                      <polygon
                        points="14,8 15.8,12 20,12.4 16.8,15.2 17.8,19.3 14,17.1 10.2,19.3 11.2,15.2 8,12.4 12.2,12"
                        fill="#f08c00"
                      />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[#1f2433] text-[13.5px] font-medium leading-tight">
                      Monthly reward
                    </div>
                    <div className="text-[#6d7485] text-[11px] leading-tight mt-0.5">
                      Each account can only receive 1 time per month
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {currentVipLevel === activeTier.level && !monthlyAlreadyClaimed ? (
                    <button
                      type="button"
                      onClick={handleClaimMonthly}
                      className="h-[26px] px-3 rounded-full bg-gradient-to-r from-[#22c55e] to-[#16a34a] text-white text-[11.5px] font-semibold shadow-sm active:scale-95 transition-transform"
                    >
                      Claim ₹{formatNumberWithCommas(activeTier.monthlyReward)}
                    </button>
                  ) : (
                    <>
                      <div className="min-w-[74px] h-[20px] px-2 rounded-[4px] border border-[#f59f2a]/60 bg-[#faf5f2] flex items-center justify-center gap-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <rect x="3" y="6" width="18" height="13" rx="2.5" fill="#f59f2a" />
                          <rect x="15" y="10.5" width="6" height="4" rx="1.5" fill="#ffd43b" />
                        </svg>
                        <span className="text-[#f59f2a] text-[11.5px] font-semibold">
                          {formatNumberWithCommas(activeTier.monthlyReward)}
                        </span>
                      </div>
                      <div className="min-w-[74px] h-[20px] px-2 rounded-[4px] border border-[#f9593b]/55 bg-[#faf5f2] flex items-center justify-center gap-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" fill="#f9593b" />
                          <path
                            d="M12 16s-4.5-2.7-4.5-5.3a2.5 2.5 0 0 1 4.5-1.5 2.5 2.5 0 0 1 4.5 1.5C16.5 13.3 12 16 12 16z"
                            fill="#ffffff"
                          />
                        </svg>
                        <span className="text-[#f9593b] text-[11.5px] font-semibold">
                          {currentVipLevel === activeTier.level && monthlyAlreadyClaimed
                            ? 'Claimed'
                            : '0'}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* 3. Safe */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[42px] h-[42px] rounded-[10px] bg-gradient-to-br from-[#ff7e52] to-[#f2492d] flex items-center justify-center shrink-0 shadow-sm">
                  <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                    <rect x="4" y="4" width="20" height="20" rx="4" fill="#4a5163" />
                    <rect x="7" y="7" width="14" height="14" rx="2.5" fill="#6d7485" />
                    <circle cx="14" cy="14" r="4.2" fill="#ff9472" stroke="#f9593b" strokeWidth="1.8" />
                    <circle cx="14" cy="14" r="1.4" fill="#f9593b" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-[#1f2433] text-[13.5px] font-medium leading-tight">Safe</div>
                  <div className="text-[#6d7485] text-[11px] leading-tight mt-0.5">
                    Increase the extra income of the safe
                  </div>
                </div>
              </div>

              <div className="min-w-[74px] h-[26px] px-2.5 rounded-[5px] border border-[#f9593b]/60 bg-[#faf5f2] flex items-center justify-center gap-1.5 shrink-0">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="4" y="4" width="16" height="16" rx="3" fill="#f9593b" />
                  <circle cx="12" cy="12" r="3" fill="#ffffff" />
                </svg>
                <span className="text-[#f9593b] text-[12px] font-semibold">
                  {activeTier.safeRate}
                </span>
              </div>
            </div>

            {/* 4. Rebate rate */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[42px] h-[42px] rounded-[10px] bg-gradient-to-br from-[#ff7e52] to-[#f2492d] flex items-center justify-center shrink-0 shadow-sm">
                  <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                    <ellipse cx="14" cy="20" rx="8" ry="3" fill="#e67700" />
                    <ellipse cx="14" cy="17.5" rx="8" ry="3" fill="#f59f00" />
                    <ellipse cx="14" cy="14.5" rx="8" ry="3" fill="#fcc419" />
                    <ellipse cx="14" cy="11.5" rx="8" ry="3" fill="#ffe066" />
                    <ellipse cx="14" cy="8.5" rx="8" ry="3" fill="#fff3bf" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-[#1f2433] text-[13.5px] font-medium leading-tight">
                    Rebate rate
                  </div>
                  <div className="text-[#6d7485] text-[11px] leading-tight mt-0.5">
                    Increase income of rebate
                  </div>
                </div>
              </div>

              <div className="min-w-[74px] h-[26px] px-2.5 rounded-[5px] border border-[#f9593b]/60 bg-[#faf5f2] flex items-center justify-center gap-1.5 shrink-0">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <ellipse cx="12" cy="8" rx="7" ry="3" fill="#f9593b" />
                  <path d="M5 8v8c0 1.7 3.1 3 7 3s7-1.3 7-3V8" stroke="#f9593b" strokeWidth="2" />
                  <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" stroke="#ffffff" strokeWidth="1.5" />
                </svg>
                <span className="text-[#f9593b] text-[12px] font-semibold">
                  {activeTier.rebateRate}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* History | Rules Tabs */}
        <div className="mx-3 mt-3 shrink-0 rounded-[8px] bg-[#ffffff] grid grid-cols-2 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`h-[44px] text-[14px] font-medium relative transition-colors focus:outline-none ${
              activeSubTab === 'history' ? 'text-[#f9593b]' : 'text-[#6d7485]'
            }`}
          >
            History
            {activeSubTab === 'history' && (
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[54px] h-[2.5px] rounded-full bg-[#f9593b]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('rules')}
            className={`h-[44px] text-[14px] font-medium relative transition-colors focus:outline-none ${
              activeSubTab === 'rules' ? 'text-[#f9593b]' : 'text-[#6d7485]'
            }`}
          >
            Rules
            {activeSubTab === 'rules' && (
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[54px] h-[2.5px] rounded-full bg-[#f9593b]" />
            )}
          </button>
        </div>

        {/* Subtab Content: History OR Rules */}
        {activeSubTab === 'history' ? (
          <div className="px-3 pt-2 flex flex-col gap-3">
            {visibleHistory.length > 0 ? (
              <div className="rounded-[10px] bg-[#ffffff] divide-y divide-[#efe3dc] px-3.5">
                {visibleHistory.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[#1f2433] text-[13.5px] font-medium">{item.title}</div>
                      <div className="text-[#6d7485] text-[11.5px] mt-0.5">{item.createdAt}</div>
                    </div>
                    <div className="text-right">
                      {item.rewardAmount > 0 && (
                        <div className="text-[#18c964] text-[13.5px] font-bold">
                          +₹{item.rewardAmount.toFixed(2)}
                        </div>
                      )}
                      {item.expChange !== 0 && (
                        <div className="text-[#f9593b] text-[12px] font-semibold">
                          {item.expChange > 0 ? `+${item.expChange}` : item.expChange} EXP
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyScrollIllustration label="No data" />
            )}

            <button
              type="button"
              onClick={() => setShowAllHistory((v) => !v)}
              className="w-full h-[42px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[14.5px] font-semibold tracking-wide shadow-md active:scale-[0.99] transition-transform focus:outline-none"
            >
              {showAllHistory && vipHistory.length > 5 ? 'Show Less' : 'View All'}
            </button>
          </div>
        ) : (
          /* Rules Tab matching Screenshot 14 verbatim */
          <div className="px-3 pt-4 shrink-0 flex flex-col gap-3">
            <div className="text-center mb-1">
              <h2 className="text-[#f9593b] text-[16px] font-bold tracking-wide">VIP privileges</h2>
              <p className="text-[#6d7485] text-[12px] mt-0.5">VIP rule description</p>
            </div>

            {VIP_RULES.map((rule) => (
              <div
                key={rule.title}
                className="shrink-0 rounded-[10px] bg-[#ffffff] overflow-hidden shadow-md pb-3.5"
              >
                {/* Centered Trapezoidal Rule Title Tab */}
                <div className="flex justify-center">
                  <div
                    className="bg-[#fff4ef] px-8 py-1.5 text-[#1f2433] text-[12.5px] font-medium tracking-wide"
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 92% 100%, 8% 100%)',
                    }}
                  >
                    {rule.title}
                  </div>
                </div>

                <p className="px-4 pt-3 text-[#4a5163] text-[12px] leading-[1.6] font-normal">
                  {rule.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
