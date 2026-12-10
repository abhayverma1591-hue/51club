import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import type { TransactionRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration } from './SharedIcons';

interface TransactionHistoryPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const TRANSACTION_TYPE_OPTIONS = [
  'All',
  'Deposit',
  'Withdraw',
  'Game moved in',
  'Game moved out',
  'One-Click rebate',
  'Deposit Gift',
  'VIP Level Reward',
  'VIP Monthly Reward',
];

export const TransactionHistoryPage: React.FC<TransactionHistoryPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [showTypeSheet, setShowTypeSheet] = useState(false);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loadedOnce, setLoadedOnce] = useState(false);

  const loadTransactions = async (typeVal: string, dateVal: string) => {
    setGlobalLoading(true);
    try {
      const res = await api.listTransactions({ type: typeVal, date: dateVal });
      setTransactions(res.transactions || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load transaction history');
    } finally {
      setLoadedOnce(true);
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions(selectedType, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType, selectedDate]);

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
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Transaction history</h1>
        </header>

        {/* Two Filter Dropdowns: All | Choose a date */}
        <div className="px-3 pt-3 pb-2 grid grid-cols-2 gap-2.5">
          {/* Type Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTypeSheet((v) => !v)}
              className="w-full h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#4a5163] active:scale-[0.99] transition-transform focus:outline-none"
            >
              <span className="truncate">{selectedType}</span>
              <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0 ml-1" />
            </button>

            {showTypeSheet && (
              <div className="absolute left-0 right-0 top-[44px] z-40 rounded-[10px] bg-[#ffffff] border border-[#efe3dc] shadow-2xl py-1 max-h-[260px] overflow-y-auto">
                {TRANSACTION_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSelectedType(opt);
                      setShowTypeSheet(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] transition-colors ${
                      selectedType === opt
                        ? 'bg-[#fff4ef] text-[#1f2433] font-semibold'
                        : 'text-[#4a5163] hover:bg-[#fff5f0]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date Selector */}
          <label className="relative h-[40px] rounded-[8px] bg-[#ffffff] px-3.5 flex items-center justify-between text-[13px] text-[#4a5163] cursor-pointer">
            <span className="truncate">{selectedDate || 'Choose a date'}</span>
            <ChevronDown className="w-4 h-4 text-[#6d7485] shrink-0 ml-1" />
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

        {/* Transaction Cards matching reference screenshot 4 */}
        <div className="px-3 pt-1 flex-1 flex flex-col gap-3">
          {transactions.length > 0 ? (
            <>
              {transactions.map((tx) => {
                const isCredit = tx.direction === 'credit';
                return (
                  <div
                    key={tx.id}
                    className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-md"
                  >
                    {/* Top Blue Title Banner */}
                    <div className="bg-[#fff4ef] px-3.5 py-2.5">
                      <h2 className="text-[#1f2433] text-[14.5px] font-semibold leading-tight tracking-wide">
                        {tx.type}
                      </h2>
                    </div>

                    {/* 3 Inset Rows + Bottom Remark Box */}
                    <div className="p-2.5 flex flex-col gap-2">
                      <div className="rounded-[5px] bg-[#ffffff] px-3 py-2 flex items-center justify-between text-[12.5px]">
                        <span className="text-[#6d7485]">Detail</span>
                        <span className="text-[#4a5163] font-normal">{tx.detail}</span>
                      </div>

                      <div className="rounded-[5px] bg-[#ffffff] px-3 py-2 flex items-center justify-between text-[12.5px]">
                        <span className="text-[#6d7485]">Time</span>
                        <span className="text-[#4a5163] font-normal">{tx.createdAt}</span>
                      </div>

                      <div className="rounded-[5px] bg-[#ffffff] px-3 py-2 flex items-center justify-between text-[12.5px]">
                        <span className="text-[#6d7485]">Balance</span>
                        <span
                          className={`font-bold text-[13.5px] ${
                            isCredit ? 'text-[#18c964]' : 'text-[#ef4444]'
                          }`}
                        >
                          ₹{tx.amount.toFixed(2)}
                        </span>
                      </div>

                      <div className="mt-0.5 min-h-[54px] rounded-[6px] border border-[#efe3dc]/80 bg-[#ffffff] px-3 py-2 text-[11.5px] text-[#6d7485]">
                        {tx.remark || ''}
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="py-3 text-center text-[#6d7485] text-[12.5px]">No more</div>
            </>
          ) : (
            loadedOnce && (
              <div className="flex-1 flex flex-col items-center justify-center pt-10">
                <EmptyScrollIllustration label="Nothing here" />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
