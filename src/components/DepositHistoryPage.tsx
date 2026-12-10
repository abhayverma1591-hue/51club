import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronDown, Copy, X } from 'lucide-react';
import type { AccountSummary, DepositRecord } from '../shared/financeTypes';
import { DEPOSIT_CHANNELS } from '../shared/financeTypes';
import { api } from '../services/api';
import {
  AllGridIcon,
  DepositChannelIcon,
  DepositStatusBadge,
  EmptyScrollIllustration,
} from './SharedIcons';

interface DepositHistoryPageProps {
  onBack: () => void;
  onAccountUpdated?: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const STATUS_OPTIONS = ['All', 'Pending', 'Success', 'Failed'];

export const DepositHistoryPage: React.FC<DepositHistoryPageProps> = ({
  onBack,
  onAccountUpdated,
  setGlobalLoading,
  showToast,
}) => {
  const [selectedChannel, setSelectedChannel] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [verifyModalItem, setVerifyModalItem] = useState<DepositRecord | null>(null);
  const [utrInput, setUtrInput] = useState('');

  const loadDeposits = async (channelVal: string, statusVal: string, dateVal: string) => {
    setGlobalLoading(true);
    try {
      const res = await api.listDeposits({
        channel: channelVal,
        status: statusVal,
        date: dateVal,
      });
      setDeposits(res.deposits || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load deposit history');
    } finally {
      setLoadedOnce(true);
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadDeposits(selectedChannel, selectedStatus, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannel, selectedStatus, selectedDate]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback
    }
    showToast('Copy successfully');
  };

  const openVerifyModal = (item: DepositRecord) => {
    setVerifyModalItem(item);
    setUtrInput(item.utr || '');
  };

  const handleSubmitUtrVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyModalItem) return;
    const cleanUtr = utrInput.trim().replace(/\s+/g, '');
    if (!/^[A-Za-z0-9]{8,32}$/.test(cleanUtr)) {
      showToast('Please enter a valid UTR / Reference Number (8-32 letters or digits)');
      return;
    }

    const orderNumber = verifyModalItem.orderNumber;
    setVerifyModalItem(null);
    setUtrInput('');
    setGlobalLoading(true);
    try {
      const res = await api.verifyDeposit(orderNumber, cleanUtr);
      if (res.account && onAccountUpdated) {
        onAccountUpdated(res.account);
      }
      const listRes = await api.listDeposits({
        channel: selectedChannel,
        status: selectedStatus,
        date: selectedDate,
      });
      setDeposits(listRes.deposits || []);
      showToast(
        res.status === 'Completed'
          ? 'Deposit completed! Wallet balance updated.'
          : res.message || 'Payment status checked'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to verify payment right now');
    } finally {
      setGlobalLoading(false);
    }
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
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Deposit history</h1>
        </header>

        {/* Horizontal Channel Tabs Row (NO ARPay) */}
        <div className="px-3 pt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedChannel('All')}
            className={`h-[38px] px-4 rounded-[8px] flex items-center gap-1.5 text-[12.5px] font-medium shrink-0 transition-all focus:outline-none ${
              selectedChannel === 'All'
                ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                : 'bg-[#ffffff] text-[#4a5163]'
            }`}
          >
            <AllGridIcon />
            <span>All</span>
          </button>

          {DEPOSIT_CHANNELS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setSelectedChannel(ch.id)}
              className={`h-[38px] px-3 rounded-[8px] flex items-center gap-1.5 text-[12px] font-medium shrink-0 transition-all focus:outline-none ${
                selectedChannel === ch.id
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                  : 'bg-[#ffffff] text-[#4a5163]'
              }`}
            >
              <div className="scale-[0.65] -mx-1">
                <DepositChannelIcon channel={ch.id} />
              </div>
              <span className="whitespace-nowrap">{ch.label}</span>
            </button>
          ))}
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

        {/* Deposit Record Cards (NO "You get" line as explicitly requested) */}
        <div className="px-3 pt-1 flex-1 flex flex-col gap-3">
          {deposits.length > 0 ? (
            <>
              {deposits.map((item) => (
                <div
                  key={item.orderNumber}
                  className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md"
                >
                  {/* Top Row: Green Deposit Badge | Status */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                    <span className="px-3.5 py-1 rounded-[6px] bg-[#18b660] text-white text-[12.5px] font-semibold leading-tight">
                      Deposit
                    </span>
                    <DepositStatusBadge status={item.status} />
                  </div>

                  {/* Detail Rows (Order amount, Type, Time, Order number — NO "You get" line) */}
                  <div className="pt-2.5 flex flex-col gap-2 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Order amount</span>
                      <span className="text-[#f59f2a] font-bold text-[13.5px]">
                        ₹{item.amount.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Type</span>
                      <span className="text-[#4a5163] font-normal">{item.channelDisplay}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Time</span>
                      <span className="text-[#4a5163] font-normal">{item.createdAt}</span>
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
                    {item.utr && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6d7485] shrink-0">UTR</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.utr!)}
                          className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none truncate"
                        >
                          <span className="truncate">{item.utr}</span>
                          <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                        </button>
                      </div>
                    )}
                    {item.status === 'Pending' && (
                      <div className="pt-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => openVerifyModal(item)}
                          className="h-[30px] px-4 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[12px] font-semibold active:scale-95 transition-transform focus:outline-none"
                        >
                          Verify
                        </button>
                      </div>
                    )}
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

        {/* UTR Verification Modal */}
        {verifyModalItem && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 px-5">
            <div className="w-full max-w-[360px] rounded-[14px] bg-[#ffffff] border border-[#efe3dc] p-4 shadow-2xl">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                <h2 className="text-[#1f2433] text-[15px] font-semibold">Submit UTR Reference</h2>
                <button
                  type="button"
                  onClick={() => {
                    setVerifyModalItem(null);
                    setUtrInput('');
                  }}
                  aria-label="Close"
                  className="p-1 text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 rounded-[9px] bg-[#faf5f2] border border-[#efe3dc] p-3 flex flex-col gap-1.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6d7485]">Order number</span>
                  <span className="text-[#1f2433] font-medium truncate">
                    {verifyModalItem.orderNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6d7485]">Order amount</span>
                  <span className="text-[#f59f2a] font-bold">
                    ₹{verifyModalItem.amount.toFixed(2)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitUtrVerification} className="mt-3.5 flex flex-col gap-3">
                <div>
                  <label className="block text-[12px] text-[#f9593b] font-medium mb-1.5">
                    Enter UTR / Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value.replace(/[^A-Za-z0-9]/g, ''))}
                    placeholder="Enter 12-digit UTR number"
                    autoFocus
                    className="w-full h-[42px] rounded-[8px] bg-[#faf5f2] border border-[#efe3dc] px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:border-[#f9593b]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#6d7485] leading-[1.4]">
                    Save your UTR or reference number against this deposit order.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyModalItem(null);
                      setUtrInput('');
                    }}
                    className="h-[38px] rounded-full border border-[#efe3dc] text-[#f9593b] text-[13px] font-medium active:scale-[0.98] transition-transform focus:outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-[38px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[13px] font-semibold shadow-md active:scale-[0.98] transition-transform focus:outline-none"
                  >
                    Verify
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
