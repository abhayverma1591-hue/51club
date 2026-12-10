import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  FIRST_DEPOSIT_BONUS_TIERS,
  type AccountSummary,
  type FirstDepositBonusStateResponse,
  type FirstDepositBonusTierState,
} from '../shared/financeTypes';
import { api } from '../services/api';

const FIRST_DEPOSIT_RULES: string[] = [
  'Exclusive for the first recharge of the account. There is only one chance. The more you recharge, the more rewards you will receive. The highest reward is ₹800.00;',
  'Activities cannot be participated in repeatedly;',
  'Rewards can only be claimed manually on IOS, Android, H5, and PC;',
  'The bonus (excluding the principal) given in this event requires 3 times the coding turnover (i.e. valid bets) before it can be withdrawn, and the coding does not limit the platform;',
  'This event is limited to normal human operations by the account owner. It is prohibited to rent, use plug-ins, robots, gamble with different accounts, brush each other, arbitrage, interfaces, protocols, exploit loopholes, group control or other technical means to participate, otherwise it will be canceled or Rewards will be deducted, frozen, or even blacklisted;',
  'In order to avoid differences in text understanding, the platform reserves the right of final interpretation of this event.',
];

export function getIstTodayDateKey(): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const firstDepositHideMemoryMap = new Map<string, string>();

export function getFirstDepositHideStorageKey(phone: string): string {
  return `slwin_fdb_hide_today_${phone}`;
}

export function isFirstDepositPopupSuppressedToday(phone: string): boolean {
  return firstDepositHideMemoryMap.get(getFirstDepositHideStorageKey(phone)) === getIstTodayDateKey();
}

export function setFirstDepositPopupSuppressedToday(phone: string, suppress: boolean): void {
  const key = getFirstDepositHideStorageKey(phone);
  if (suppress) {
    firstDepositHideMemoryMap.set(key, getIstTodayDateKey());
  } else {
    firstDepositHideMemoryMap.delete(key);
  }
}

function buildDefaultTiers(): FirstDepositBonusTierState[] {
  return FIRST_DEPOSIT_BONUS_TIERS.map((t) => ({
    depositAmount: t.depositAmount,
    bonusAmount: t.bonusAmount,
    progress: 0,
    status: 'available',
  }));
}

const DiamondBulletSvg: React.FC = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 10 10"
    fill="none"
    className="shrink-0 mt-[5px]"
    aria-hidden="true"
  >
    <path d="M5 0.5L9.5 5L5 9.5L0.5 5L5 0.5Z" fill="#f9593b" />
  </svg>
);

const TierCard: React.FC<{
  tier: FirstDepositBonusTierState;
  variant: 'modal' | 'page';
  claimingTier: number | null;
  onDeposit: (tierAmount: number) => void;
  onClaim: (tierAmount: number) => void;
}> = ({ tier, variant, claimingTier, onDeposit, onClaim }) => {
  const pct =
    tier.depositAmount > 0 ? Math.min(100, Math.max(0, (tier.progress / tier.depositAmount) * 100)) : 0;
  const isClaimingThis = claimingTier === tier.depositAmount;
  const cardBg = variant === 'modal' ? 'bg-[#fff4ef]' : 'bg-[#ffffff]';
  const trackBg = variant === 'modal' ? 'bg-[#ffffff]' : 'bg-[#faf5f2]';

  return (
    <div className={`rounded-[10px] ${cardBg} px-3.5 py-3`}>
      {/* Row 1: Title + Orange Bonus */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[15.5px] font-normal leading-tight tracking-[0.005em]">
          <span className="text-[#1f2433]">First deposit </span>
          <span className="text-[#f09236]">{tier.depositAmount}</span>
        </div>
        <div className="text-[#f09236] text-[14.5px] font-medium shrink-0">
          + ₹{tier.bonusAmount.toFixed(2)}
        </div>
      </div>

      {/* Row 2: Subtitle */}
      <p className="mt-1.5 text-[#4a5163] text-[12.5px] leading-[1.35]">
        Deposit {tier.depositAmount} for the first time and you will receive {tier.bonusAmount} bonus
      </p>

      {/* Row 3: Progress Bar + Action Button */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <div
          className={`relative flex-1 h-[18px] rounded-full ${trackBg} overflow-hidden flex items-center justify-center`}
        >
          {pct > 0 && (
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          )}
          <span className="relative z-10 text-white text-[11.5px] font-normal leading-none tracking-wide">
            {tier.progress}/{tier.depositAmount}
          </span>
        </div>

        {tier.status === 'available' && (
          <button
            type="button"
            onClick={() => onDeposit(tier.depositAmount)}
            className="min-w-[88px] h-[29px] px-3 rounded-[5px] border border-[#c67f3c] text-[#f09236] text-[13px] font-normal bg-transparent hover:bg-[#f09236]/10 active:scale-95 transition-all focus:outline-none shrink-0"
          >
            Deposit
          </button>
        )}

        {tier.status === 'claimable' && (
          <button
            type="button"
            disabled={claimingTier !== null}
            onClick={() => onClaim(tier.depositAmount)}
            className="min-w-[84px] h-[27px] px-3 rounded-[6px] bg-gradient-to-r from-[#ff9f38] to-[#eb7716] text-white text-[12.5px] font-semibold shadow-sm active:scale-95 transition-all disabled:opacity-60 focus:outline-none shrink-0"
          >
            {isClaimingThis ? 'Claiming...' : 'Receive'}
          </button>
        )}

        {tier.status === 'claimed' && (
          <span className="min-w-[84px] h-[27px] px-3 rounded-[6px] border border-[#2cc57b]/70 bg-[#ffffff] text-[#5ce8a3] text-[12px] font-medium inline-flex items-center justify-center shrink-0">
            Received
          </span>
        )}

        {tier.status === 'ended' && (
          <span className="min-w-[84px] h-[27px] px-3 rounded-[6px] border border-[#eadcd4]/50 bg-[#fff4ef] text-[#6d7485] text-[12px] font-medium inline-flex items-center justify-center shrink-0">
            Completed
          </span>
        )}
      </div>
    </div>
  );
};

interface FirstDepositBonusModalProps {
  phone: string;
  initialState: FirstDepositBonusStateResponse | null;
  onClose: () => void;
  onOpenDeposit: (tierAmount: number) => void;
  onOpenActivityPage: () => void;
  onAccountUpdated: (account: AccountSummary) => void;
  onStateUpdated: (state: FirstDepositBonusStateResponse) => void;
  showToast: (msg: string) => void;
}

export const FirstDepositBonusModal: React.FC<FirstDepositBonusModalProps> = ({
  phone,
  initialState,
  onClose,
  onOpenDeposit,
  onOpenActivityPage,
  onAccountUpdated,
  onStateUpdated,
  showToast,
}) => {
  const [bonusState, setBonusState] = useState<FirstDepositBonusStateResponse | null>(initialState);
  const [noMoreToday, setNoMoreToday] = useState<boolean>(() =>
    isFirstDepositPopupSuppressedToday(phone)
  );
  const [claimingTier, setClaimingTier] = useState<number | null>(null);

  useEffect(() => {
    setBonusState(initialState);
  }, [initialState]);

  useEffect(() => {
    let cancelled = false;
    api
      .getFirstDepositBonusState()
      .then((res) => {
        if (!cancelled) {
          setBonusState(res);
          onStateUpdated(res);
          if (res.account) onAccountUpdated(res.account);
        }
      })
      .catch(() => {
        // retain initial/default state on transient error
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleNoMoreToday = () => {
    const next = !noMoreToday;
    setNoMoreToday(next);
    setFirstDepositPopupSuppressedToday(phone, next);
  };

  const handleClaim = async (tierAmount: number) => {
    if (claimingTier !== null) return;
    setClaimingTier(tierAmount);
    try {
      const res = await api.claimFirstDepositBonus(tierAmount);
      setBonusState(res.state);
      onStateUpdated(res.state);
      onAccountUpdated(res.account);
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim bonus');
    } finally {
      setClaimingTier(null);
    }
  };

  const tiers = bonusState?.tiers ?? buildDefaultTiers();

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/70 px-6"
      role="dialog"
      aria-modal="true"
      aria-label="Extra first deposit bonus"
    >
      <div className="w-full max-w-[358px] flex flex-col items-center">
        {/* Main Modal Box */}
        <div className="w-full rounded-[14px] overflow-hidden shadow-[0_14px_38px_rgba(4,9,32,0.7)] bg-[#ffffff]">
          {/* Top Header */}
          <div className="bg-[#fff4ef] px-4 pt-[18px] pb-[15px] text-center">
            <h2 className="text-[#1f2433] text-[18px] font-medium tracking-[0.01em] leading-snug">
              Extra first deposit bonus
            </h2>
            <p className="text-[#4a5163] text-[12.5px] font-normal mt-2 leading-snug">
              Each account can only receive rewards once
            </p>
          </div>

          {/* Scrollable Tier Cards */}
          <div className="px-3 pt-3 pb-2.5 max-h-[58vh] overflow-y-auto flex flex-col gap-3 bg-[#ffffff]">
            {tiers.map((tier) => (
              <TierCard
                key={tier.depositAmount}
                tier={tier}
                variant="modal"
                claimingTier={claimingTier}
                onDeposit={(amt) => {
                  onClose();
                  onOpenDeposit(amt);
                }}
                onClaim={handleClaim}
              />
            ))}
          </div>

          {/* Pinned Bottom Footer */}
          <div className="bg-[#fff4ef] px-3.5 py-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleNoMoreToday}
              className="flex items-center gap-2 text-left focus:outline-none active:opacity-80"
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  noMoreToday
                    ? 'bg-[#f9593b] border border-[#f9593b]'
                    : 'bg-transparent border-[1.2px] border-[#eadcd4]'
                }`}
              >
                {noMoreToday && (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path
                      d="M2.2 6.2L4.8 8.7L9.8 3.5"
                      stroke="#ffffff"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span className="text-[#4a5163] text-[13px] font-normal leading-tight">
                No more reminders today
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenActivityPage();
              }}
              className="h-[32px] px-8 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[14.5px] font-semibold shadow-sm active:scale-95 transition-transform focus:outline-none shrink-0"
            >
              Activity
            </button>
          </div>
        </div>

        {/* Bottom Circular White Outlined Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close first deposit bonus popup"
          className="mt-3.5 w-[34px] h-[34px] rounded-full border-[2px] border-white bg-transparent text-[#1f2433] flex items-center justify-center hover:bg-[#fff5f0] active:scale-95 transition-all focus:outline-none"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
};

interface FirstDepositBonusPageProps {
  onBack: () => void;
  onOpenDeposit: (tierAmount: number) => void;
  onAccountUpdated: (account: AccountSummary) => void;
  onBonusClaimed: (state: FirstDepositBonusStateResponse) => void;
  showToast: (msg: string) => void;
}

export const FirstDepositBonusPage: React.FC<FirstDepositBonusPageProps> = ({
  onBack,
  onOpenDeposit,
  onAccountUpdated,
  onBonusClaimed,
  showToast,
}) => {
  const [bonusState, setBonusState] = useState<FirstDepositBonusStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingTier, setClaimingTier] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getFirstDepositBonusState()
      .then((res) => {
        if (!cancelled) {
          setBonusState(res);
          if (res.account) onAccountUpdated(res.account);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Unable to load first deposit bonus');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClaim = async (tierAmount: number) => {
    if (claimingTier !== null) return;
    setClaimingTier(tierAmount);
    try {
      const res = await api.claimFirstDepositBonus(tierAmount);
      setBonusState(res.state);
      onAccountUpdated(res.account);
      onBonusClaimed(res.state);
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim first deposit bonus');
    } finally {
      setClaimingTier(null);
    }
  };

  const tiers = bonusState?.tiers ?? buildDefaultTiers();

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-10">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">
            First deposit bonus
          </h1>
        </header>

        {/* Main Content */}
        <div className="px-3 pt-3 flex flex-col gap-3">
          {/* 5 Exact First Deposit Tier Cards */}
          {tiers.map((tier) => (
            <TierCard
              key={tier.depositAmount}
              tier={tier}
              variant="page"
              claimingTier={claimingTier}
              onDeposit={onOpenDeposit}
              onClaim={handleClaim}
            />
          ))}

          {/* Activity Rules Card (100% matching reference layout & exact 6 rules) */}
          <div className="mt-1 rounded-[12px] bg-[#ffffff] overflow-hidden shadow-md pb-5">
            {/* Flared Trapezoid Header Ribbon */}
            <div className="relative flex items-center justify-center h-[36px]">
              <svg
                viewBox="0 0 260 36"
                className="w-[244px] h-[36px]"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M0 0 H260 C244 0 236 6 230 22 C226 32 220 36 208 36 H52 C40 36 34 32 30 22 C24 6 16 0 0 0 Z"
                  fill="#f9593b"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[#1f2433] text-[15.5px] font-semibold tracking-wide">
                Activity Rules
              </span>
            </div>

            {/* 6 Diamond-Bullet Rules */}
            <div className="px-4 pt-3.5 flex flex-col gap-3.5">
              {FIRST_DEPOSIT_RULES.map((ruleText, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <DiamondBulletSvg />
                  <p className="text-[#6d7485] text-[13px] leading-[1.55] flex-1">{ruleText}</p>
                </div>
              ))}
            </div>
          </div>

          {loading && (
            <div className="text-center text-[11.5px] text-[#6d7485] pt-1">
              Syncing deposit eligibility...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
