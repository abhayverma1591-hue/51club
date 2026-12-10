import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronDown, Copy } from 'lucide-react';
import type { WithdrawalRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import {
  AllGridIcon,
  BankCardSvgIcon,
  EmptyScrollIllustration,
  UpiBadgeIcon,
  WithdrawStatusBadge,
} from './SharedIcons';

interface WithdrawalHistoryPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const STATUS_OPTIONS = ['All', 'Pending', 'Processing', 'Completed', 'Rejected'];

export const WithdrawalHistoryPage: React.FC<WithdrawalHistoryPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'All' | 'BANK_CARD' | 'UPI'>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [loadedOnce, setLoadedOnce] = useState(false);

  const loadWithdrawals = async (methodVal: string, statusVal: string, dateVal: string) => {
    setGlobalLoading(true);
    try {
      const res = await api.listWithdrawals({
        method: methodVal,
        status: statusVal,
        date: dateVal,
      });
      setWithdrawals(res.withdrawals || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load withdrawal history');
    } finally {
      setLoadedOnce(true);
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadWithdrawals(selectedMethod, selectedStatus, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMethod, selectedStatus, selectedDate]);

  const hasProcessingWithdrawal = withdrawals.some((w) => w.status === 'Processing');
  useEffect(() => {
    if (!hasProcessingWithdrawal) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await api.listWithdrawals({
          method: selectedMethod,
          status: selectedStatus,
          date: selectedDate,
        });
        if (!cancelled) {
          setWithdrawals(res.withdrawals || []);
        }
      } catch {
        // silent background refresh
      }
    }, 12000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasProcessingWithdrawal, selectedMethod, selectedStatus, selectedDate]);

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
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Withdrawal history</h1>
        </header>

        {/* Channel Filter Tabs: All | BANK CARD | UPI */}
        <div className="px-3 pt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSelectedMethod('All')}
            className={`h-[38px] rounded-[8px] flex items-center justify-center gap-1.5 text-[12px] font-medium transition-all focus:outline-none ${
              selectedMethod === 'All'
                ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                : 'bg-[#ffffff] text-[#4a5163]'
            }`}
          >
            <AllGridIcon />
            <span>All</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMethod('BANK_CARD')}
            className={`h-[38px] rounded-[8px] flex items-center justify-center gap-1.5 text-[12px] font-medium transition-all focus:outline-none ${
              selectedMethod === 'BANK_CARD'
                ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                : 'bg-[#ffffff] text-[#4a5163]'
            }`}
          >
            <BankCardSvgIcon active={selectedMethod === 'BANK_CARD'} size={18} />
            <span className="whitespace-nowrap">BANK CARD</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMethod('UPI')}
            className={`h-[38px] rounded-[8px] flex items-center justify-center gap-1.5 text-[12px] font-medium transition-all focus:outline-none ${
              selectedMethod === 'UPI'
                ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                : 'bg-[#ffffff] text-[#4a5163]'
            }`}
          >
            <UpiBadgeIcon size={18} />
            <span>UPI</span>
          </button>
        </div>

        {/* Status & Date Filter Dropdowns */}
        <div className="px-3 pt-3 pb-2 grid grid-cols-2 gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStatusDropdown((v) => !v)}
              className="w-full h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#4a5163] focus:outline-none"
            >
              <span>{selectedStatus}</span>
              <ChevronDown className="w-4 h-4 text-[#6d7485]" />
            </button>

            {showStatusDropdown && (
              <div className="absolute left-0 right-0 top-[44px] z-40 rounded-[10px] bg-[#ffffff] border border-[#efe3dc] shadow-2xl py-1">
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(st);
                      setShowStatusDropdown(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] ${
                      selectedStatus === st
                        ? 'bg-[#fff4ef] text-[#1f2433] font-semibold'
                        : 'text-[#4a5163] hover:bg-[#fff5f0]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="relative h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#4a5163] cursor-pointer">
            <span className="truncate">{selectedDate || 'Choose a date'}</span>
            <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Choose a date"
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </label>
        </div>

        {selectedDate && (
          <div className="px-3 pb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-[11.5px] text-[#f9593b] hover:underline focus:outline-none"
            >
              Clear date filter
            </button>
          </div>
        )}

        {/* Withdrawal Record Cards matching Screenshot 1 */}
        <div className="px-3 pt-1 flex-1 flex flex-col gap-3">
          {withdrawals.length > 0 ? (
            <>
              {withdrawals.map((item) => (
                <div
                  key={item.orderNumber}
                  className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md"
                >
                  {/* Top Row: Red Withdraw Badge | Colored Status */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                    <span className="px-3.5 py-1 rounded-[6px] bg-[#e5484d] text-white text-[12.5px] font-semibold leading-tight">
                      Withdraw
                    </span>
                    <WithdrawStatusBadge status={item.status} />
                  </div>

                  {/* Detail Rows */}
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
                        className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none truncate"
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

              <div className="py-3 text-center text-[#4a5163] text-[13px] font-normal">
                No more
              </div>
            </>
          ) : (
            loadedOnce && (
              <div className="flex-1 flex flex-col items-center justify-center pt-10">
                <EmptyScrollIllustration label="No more" />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
