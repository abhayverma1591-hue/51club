import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Lock, X } from 'lucide-react';
import { WITHDRAW_LIMITS } from '../shared/financeTypes';
import type { AccountSummary, WithdrawMethod, WithdrawalRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import {
  BankCardSvgIcon,
  EmptyScrollIllustration,
  SectionDocIcon,
  SectionWalletIcon,
  UpiBadgeIcon,
  WalletBalanceCard,
  WithdrawStatusBadge,
} from './SharedIcons';

interface WithdrawPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  onOpenHistory: () => void;
  onOpenBindBank: () => void;
  onOpenBindUpi: () => void;
  onAccountUpdated: (account: AccountSummary) => void;
  onRefreshAccount: () => Promise<void>;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

function formatPresetLabel(val: number): string {
  if (val >= 1000) return `${Number((val / 1000).toFixed(1))}K`;
  return String(val);
}

export const WithdrawPage: React.FC<WithdrawPageProps> = ({
  account,
  onBack,
  onOpenHistory,
  onOpenBindBank,
  onOpenBindUpi,
  onAccountUpdated,
  onRefreshAccount,
  setGlobalLoading,
  showToast,
}) => {
  const [method, setMethod] = useState<WithdrawMethod>('BANK_CARD');
  const [amountInput, setAmountInput] = useState<string>('');
  const [payoutPhoneInput, setPayoutPhoneInput] = useState<string>(() => {
    const raw = String(account?.bankCard?.mobile || account?.phone || '').replace(/\D/g, '');
    return raw.length >= 10 ? raw.slice(-10) : raw;
  });
  const [recentWithdrawals, setRecentWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [loadedHistory, setLoadedHistory] = useState(false);

  useEffect(() => {
    const methodBoundMobile =
      method === 'UPI' ? account?.upiAccount?.mobile : account?.bankCard?.mobile;
    const raw = String(methodBoundMobile || account?.phone || '').replace(/\D/g, '');
    if (raw.length >= 10) {
      setPayoutPhoneInput(raw.slice(-10));
    }
  }, [method, account?.bankCard?.mobile, account?.upiAccount?.mobile, account?.phone]);

  const loadRecentWithdrawals = async () => {
    setGlobalLoading(true);
    try {
      const res = await api.listWithdrawals();
      setRecentWithdrawals((res.withdrawals || []).slice(0, 5));
    } catch {
      // ignore if empty
    } finally {
      setLoadedHistory(true);
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadRecentWithdrawals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasProcessingWithdrawal = recentWithdrawals.some((w) => w.status === 'Processing');
  useEffect(() => {
    if (!hasProcessingWithdrawal) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await api.listWithdrawals();
        if (!cancelled) {
          setRecentWithdrawals((res.withdrawals || []).slice(0, 5));
        }
      } catch {
        // silent background refresh
      }
    }, 12000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasProcessingWithdrawal]);

  const limits = WITHDRAW_LIMITS[method];
  const parsedAmount = Number(amountInput);
  const balance = account?.balance ?? 0;
  const requiredBet = account?.requiredBet ?? 0;
  const withdrawableBalance = account?.withdrawableBalance ?? 0;
  const remainingTimes = account?.dailyRemainingWithdrawals ?? 3;

  const hasBoundMethod =
    method === 'BANK_CARD' ? Boolean(account?.bankCard) : Boolean(account?.upiAccount);

  const cleanPayoutPhone = payoutPhoneInput.replace(/\D/g, '').slice(-10);
  const isPayoutPhoneValid = /^[0-9]{10}$/.test(cleanPayoutPhone);

  const isAmountInRange =
    Number.isFinite(parsedAmount) && parsedAmount >= limits.min && parsedAmount <= limits.max;
  const canWithdraw =
    hasBoundMethod &&
    isPayoutPhoneValid &&
    isAmountInRange &&
    requiredBet <= 0 &&
    parsedAmount <= withdrawableBalance &&
    remainingTimes > 0;

  const handleSelectAll = () => {
    if (withdrawableBalance <= 0) {
      setAmountInput('');
      showToast(
        requiredBet > 0
          ? `Need to bet ₹${requiredBet.toFixed(2)} to be able to withdraw`
          : 'No withdrawable balance available'
      );
      return;
    }
    const capped = Math.min(withdrawableBalance, limits.max);
    setAmountInput(String(Math.floor(capped * 100) / 100));
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasBoundMethod) {
      showToast(
        method === 'BANK_CARD' ? 'Please add a Bank Card first' : 'Please add a UPI account first'
      );
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanPayoutPhone)) {
      showToast(
        method === 'UPI'
          ? 'Please enter a valid 10-digit phone number for UPI withdrawal'
          : 'Please enter a valid 10-digit phone number for bank withdrawal'
      );
      return;
    }
    if (requiredBet > 0) {
      showToast(`Need to bet ₹${requiredBet.toFixed(2)} to be able to withdraw`);
      return;
    }
    if (!isAmountInRange) {
      showToast(
        `Amount must be ₹${limits.min}.00 - ₹${limits.max.toLocaleString('en-IN')}.00`
      );
      return;
    }
    if (parsedAmount > withdrawableBalance) {
      showToast('Insufficient withdrawable balance');
      return;
    }
    if (remainingTimes <= 0) {
      showToast('Daily withdrawal limit reached');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.createWithdrawal({
        amount: parsedAmount,
        method,
        phone: cleanPayoutPhone,
      });
      onAccountUpdated(res.account);
      setAmountInput('');
      const wdList = await api.listWithdrawals();
      setRecentWithdrawals((wdList.withdrawals || []).slice(0, 5));
      showToast(res.message || 'Withdrawal request submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Withdrawal failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    showToast('Copy successfully');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Withdraw | Withdrawal history */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>

          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Withdraw</h1>

          <button
            type="button"
            onClick={onOpenHistory}
            className="absolute right-3.5 text-[#4a5163] text-[12.5px] font-normal hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            Withdrawal history
          </button>
        </header>

        <div className="px-3 pt-3 flex flex-col gap-3">
          {/* Blue Available Balance Card */}
          <WalletBalanceCard
            label="Available balance"
            balance={balance}
            onRefresh={onRefreshAccount}
          />

          {/* BANK CARD and UPI */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMethod('BANK_CARD');
                setAmountInput('');
              }}
              className={`h-[80px] rounded-[10px] flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.98] focus:outline-none ${
                method === 'BANK_CARD'
                  ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white shadow-lg'
                  : 'bg-[#ffffff] text-[#4a5163]'
              }`}
            >
              <BankCardSvgIcon active={method === 'BANK_CARD'} size={30} />
              <span className="text-[12px] font-semibold tracking-wide">BANK CARD</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMethod('UPI');
                setAmountInput('');
              }}
              className={`h-[80px] rounded-[10px] flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.98] focus:outline-none ${
                method === 'UPI'
                  ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white shadow-lg'
                  : 'bg-[#ffffff] text-[#4a5163]'
              }`}
            >
              <UpiBadgeIcon size={30} />
              <span className="text-[12px] font-semibold tracking-wide">UPI</span>
            </button>
          </div>

          {/* Bound Account Card OR Add Bank Card / Add UPI Trigger */}
          {method === 'BANK_CARD' ? (
            account?.bankCard ? (
              <button
                type="button"
                onClick={() =>
                  showToast('Bound bank card is locked and cannot be modified')
                }
                className="w-full rounded-[10px] bg-[#ffffff] px-4 py-3.5 flex items-center justify-between shadow-sm active:scale-[0.99] transition-transform focus:outline-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col items-center shrink-0 pr-3 border-r border-[#efe3dc]">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M12 3L3 8v2h18V8l-9-5z" fill="#f9593b" />
                      <path d="M5 11v7M9.5 11v7M14.5 11v7M19 11v7" stroke="#f9593b" strokeWidth="2" />
                      <rect x="3" y="18" width="18" height="2.5" rx="1" fill="#ff9472" />
                    </svg>
                    <span className="text-[#4a5163] text-[10.5px] mt-0.5 max-w-[82px] truncate">
                      {account.bankCard.bankName}
                    </span>
                  </div>

                  <div className="text-left min-w-0">
                    <div className="text-[#1f2433] text-[13.5px] font-medium tracking-wider truncate">
                      {account.bankCard.maskedAccountNumber}
                    </div>
                    <div className="text-[#6d7485] text-[11px] truncate mt-0.5">
                      {account.bankCard.holderName} · {account.bankCard.ifsc}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[#6d7485] shrink-0">
                  <Lock className="w-3.5 h-3.5 text-[#f9593b]" />
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenBindBank}
                className="w-full rounded-[10px] bg-[#ffffff] border border-dashed border-[#f9593b]/55 py-5 px-4 flex flex-col items-center justify-center gap-2 active:scale-[0.99] transition-transform focus:outline-none"
              >
                <div className="w-[38px] h-[38px] rounded-full bg-[#ffffff] border border-[#f9593b]/60 flex items-center justify-center text-[#f9593b]">
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </div>
                <span className="text-[#f9593b] text-[13.5px] font-medium">
                  Add bank card
                </span>
              </button>
            )
          ) : account?.upiAccount ? (
            <button
              type="button"
              onClick={() => showToast('Bound UPI ID is locked and cannot be modified')}
              className="w-full rounded-[10px] bg-[#ffffff] px-4 py-3.5 flex items-center justify-between shadow-sm active:scale-[0.99] transition-transform focus:outline-none"
            >
              <div className="flex flex-col items-start min-w-0">
                <div className="flex items-center gap-2">
                  <div className="scale-[0.75] -ml-1">
                    <UpiBadgeIcon size={24} />
                  </div>
                  <span className="text-[#1f2433] text-[13.5px] font-semibold uppercase tracking-wide truncate">
                    {account.upiAccount.holderName}
                  </span>
                </div>
                <span className="text-[#6d7485] text-[12.5px] mt-1 truncate">
                  {account.upiAccount.upiId}
                </span>
              </div>

              <div className="flex items-center gap-1 text-[#6d7485] shrink-0">
                <Lock className="w-3.5 h-3.5 text-[#f9593b]" />
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenBindUpi}
              className="w-full rounded-[10px] bg-[#ffffff] border border-dashed border-[#f9593b]/55 py-5 px-4 flex flex-col items-center justify-center gap-2 active:scale-[0.99] transition-transform focus:outline-none"
            >
              <div className="w-[38px] h-[38px] rounded-full bg-[#ffffff] border border-[#f9593b]/60 flex items-center justify-center text-[#f9593b]">
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </div>
              <span className="text-[#f9593b] text-[13.5px] font-medium">
                Add UPI account
              </span>
            </button>
          )}

          {/* Withdrawal Amount Card */}
          <form onSubmit={handleWithdrawSubmit} className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md">
            <div className="flex items-center gap-2 mb-3">
              <SectionWalletIcon />
              <h2 className="text-[#1f2433] text-[14.5px] font-semibold tracking-tight">
                Withdrawal Amount
              </h2>
            </div>

            {/* 4-column Preset Buttons Grid */}
            <div className="grid grid-cols-4 gap-2">
              {limits.presets.map((val) => {
                const selected = Number(amountInput) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`h-[34px] rounded-[6px] text-[13px] font-semibold transition-all active:scale-[0.97] focus:outline-none ${
                      selected
                        ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-sm'
                        : 'bg-[#faf5f2] border border-[#efe3dc] text-[#f9593b]'
                    }`}
                  >
                    {formatPresetLabel(val)}
                  </button>
                );
              })}
            </div>

            {/* Amount Input Field */}
            <div className="mt-3.5 h-[44px] rounded-full bg-[#faf5f2] px-4 flex items-center gap-2.5 border border-[#efe3dc]">
              <span className="text-[#f9593b] text-[16px] font-bold">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={limits.min}
                max={limits.max}
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Please enter the amount"
                className="flex-1 bg-transparent text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
              />
              {amountInput && (
                <button
                  type="button"
                  onClick={() => setAmountInput('')}
                  aria-label="Clear amount"
                  className="w-5 h-5 rounded-full border border-[#eadcd4] text-[#6d7485] flex items-center justify-center hover:text-[#f9593b] focus:outline-none"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Required Phone Number for Bank Card & UPI Payout */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[#4a5163] text-[12px] font-medium">
                  {method === 'UPI'
                    ? 'Phone Number (Required for UPI Transfer)'
                    : 'Phone Number (Required for Bank Transfer)'}
                </span>
              </div>
              <div className="h-[44px] rounded-full bg-[#faf5f2] px-4 flex items-center gap-2 border border-[#efe3dc]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0" aria-hidden="true">
                  <rect x="6" y="2" width="12" height="20" rx="2.5" fill="#f9593b" />
                  <rect x="9.5" y="18" width="5" height="1.6" rx="0.8" fill="#ffffff" />
                </svg>
                <span className="text-[#4a5163] text-[13px] font-semibold shrink-0">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={payoutPhoneInput}
                  onChange={(e) =>
                    setPayoutPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="Enter 10-digit mobile number"
                  className="flex-1 bg-transparent text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
                />
                {payoutPhoneInput && (
                  <button
                    type="button"
                    onClick={() => setPayoutPhoneInput('')}
                    aria-label="Clear phone number"
                    className="w-5 h-5 rounded-full border border-[#eadcd4] text-[#6d7485] flex items-center justify-center hover:text-[#f9593b] focus:outline-none"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Withdrawable balance & All button */}
            <div className="mt-3 flex items-center justify-between text-[12px]">
              <div className="text-[#6d7485]">
                Withdrawable balance{' '}
                <span className="text-[#f59f2a] font-semibold">
                  ₹{withdrawableBalance.toFixed(2)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="h-[22px] px-4 rounded-[5px] border border-[#f9593b]/80 text-[#f9593b] text-[11.5px] font-medium active:scale-95 transition-transform focus:outline-none"
              >
                All
              </button>
            </div>

            {/* Withdrawal amount received */}
            <div className="mt-2 flex items-center justify-between text-[12px]">
              <span className="text-[#6d7485]">Withdrawal amount received</span>
              <span className="text-[#f59f2a] font-bold text-[14px]">
                ₹{isAmountInRange ? parsedAmount.toFixed(2) : '0.00'}
              </span>
            </div>

            {/* Withdraw Submit Button */}
            <button
              type="submit"
              className={`mt-3.5 w-full h-[42px] rounded-full text-[15px] font-semibold tracking-wide transition-all focus:outline-none ${
                canWithdraw
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md active:scale-[0.99]'
                  : 'bg-[#fff4ef] text-[#4a5163]'
              }`}
            >
              Withdraw
            </button>

            {/* Inner Rules Box matching Screenshots 9, 11, 12 */}
            <div className="mt-4 rounded-[8px] border border-[#efe3dc] bg-[#ffffff] p-3.5 flex flex-col gap-2 text-[11.5px] text-[#6d7485] leading-[1.45]">
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  Need to bet{' '}
                  <span className="text-[#ff5d6c] font-semibold">₹{requiredBet.toFixed(2)}</span>{' '}
                  to be able to withdraw
                </p>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  Withdraw time{' '}
                  <span className="text-[#ff5d6c] font-semibold">
                    {WITHDRAW_LIMITS.TIME_WINDOW_LABEL}
                  </span>
                </p>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  Today Remaining Withdrawal Times{' '}
                  <span className="text-[#ff5d6c] font-semibold">{remainingTimes}</span>
                </p>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  Withdrawal amount range{' '}
                  <span className="text-[#ff5d6c] font-semibold">
                    ₹{limits.min.toFixed(2)}-₹
                    {limits.max.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </p>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  Please check your registered bank information again before making a withdrawal. If
                  your registered bank information is incorrect, our company will not be responsible
                  for any losses you may incur.
                </p>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                <p>
                  If your registered bank information is incorrect, please contact customer service.
                </p>
              </div>
            </div>
          </form>

          {/* Bottom Withdrawal History Section right on Withdraw page */}
          <div className="pt-1">
            <div className="flex items-center gap-2 mb-2.5 px-0.5">
              <SectionDocIcon />
              <h2 className="text-[#1f2433] text-[14.5px] font-semibold tracking-tight">
                Withdrawal history
              </h2>
            </div>

            {recentWithdrawals.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {recentWithdrawals.map((item) => (
                  <div
                    key={item.orderNumber}
                    className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                      <span className="px-3.5 py-1 rounded-[6px] bg-[#e5484d] text-white text-[12.5px] font-semibold leading-tight">
                        Withdraw
                      </span>
                      <WithdrawStatusBadge status={item.status} />
                    </div>

                    <div className="pt-2.5 flex flex-col gap-2 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Balance</span>
                        <span className="text-[#f59f2a] font-bold text-[13.5px]">
                          ₹{item.amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Type</span>
                        <span className="text-[#4a5163]">{item.methodDisplay}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Time</span>
                        <span className="text-[#4a5163]">{item.createdAt}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6d7485] shrink-0">Order number</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.orderNumber)}
                          className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] focus:outline-none truncate"
                        >
                          <span className="truncate">{item.orderNumber}</span>
                          <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6d7485] shrink-0">UTR</span>
                        {item.utr ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.utr)}
                            className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] focus:outline-none truncate"
                          >
                            <span className="truncate">{item.utr}</span>
                            <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                          </button>
                        ) : (
                          <span className="text-[#6d7485]">--</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="mt-1 w-full h-[38px] rounded-full border border-[#f9593b]/75 text-[#f9593b] text-[13.5px] font-medium active:scale-[0.99] transition-transform focus:outline-none"
                >
                  All history
                </button>
              </div>
            ) : (
              loadedHistory && (
                <>
                  <EmptyScrollIllustration label="Nothing here" />
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="w-full h-[38px] rounded-full border border-[#f9593b]/75 text-[#f9593b] text-[13.5px] font-medium active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    All history
                  </button>
                </>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
