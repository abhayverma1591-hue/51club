import React, { useEffect, useState } from 'react';
import { ChevronLeft, Copy } from 'lucide-react';
import type { GiftCouponRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration } from './SharedIcons';

interface TopUpCouponsPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const TopUpCouponsPage: React.FC<TopUpCouponsPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [coupons, setCoupons] = useState<GiftCouponRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCoupons = async () => {
      setGlobalLoading(true);
      try {
        const res = await api.listGiftCoupons();
        if (active) {
          setCoupons(res.coupons || []);
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Failed to load gift card history');
        }
      } finally {
        if (active) {
          setLoaded(true);
          setGlobalLoading(false);
        }
      }
    };
    loadCoupons();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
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
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">My Top-Up Coupons</h1>
        </header>

        {/* Subheader Info Banner */}
        <div className="px-3 pt-3">
          <div className="rounded-[10px] bg-gradient-to-r from-[#ff7e52] to-[#fff7f4] px-4 py-3.5 flex items-center gap-3 border border-[#efe3dc]/50 shadow-sm">
            <div className="w-10 h-10 rounded-[9px] bg-[#f9593b]/20 flex items-center justify-center shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7z"
                  fill="#f9593b"
                />
                <path
                  d="M9.5 8v8"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeDasharray="2 2"
                />
              </svg>
            </div>
            <div>
              <div className="text-[#1f2433] text-[14px] font-semibold">Gift Card History</div>
              <div className="text-[#6d7485] text-[12px] mt-0.5">
                All redeemed DMX CLUB gift cards and top-up coupons appear here.
              </div>
            </div>
          </div>
        </div>

        {/* Gift Card History List */}
        <div className="px-3 pt-3.5 flex-1 flex flex-col gap-3">
          {coupons.length > 0 ? (
            <>
              {coupons.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md border border-[#efe3dc]/60"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                    <span className="px-3 py-0.5 rounded-[5px] bg-[#18b660] text-white text-[12px] font-semibold">
                      {item.title}
                    </span>
                    <span
                      className={`text-[12.5px] font-semibold ${
                        item.status === 'Redeemed'
                          ? 'text-[#22c55e]'
                          : item.status === 'Active'
                          ? 'text-[#f9593b]'
                          : 'text-[#ff6b72]'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="pt-2.5 flex flex-col gap-2 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Amount</span>
                      <span className="text-[#22c55e] font-bold text-[14px]">
                        +₹{item.amount.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#6d7485] shrink-0">Gift Code</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(item.code)}
                        className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] focus:outline-none truncate"
                      >
                        <span className="truncate font-mono">{item.code}</span>
                        <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#6d7485]">Time</span>
                      <span className="text-[#4a5163]">{item.createdAt}</span>
                    </div>
                  </div>
                </div>
              ))}
              <div className="py-2 text-center text-[#6d7485] text-[13px]">No more</div>
            </>
          ) : (
            loaded && (
              <div className="pt-4">
                <EmptyScrollIllustration label="Nothing here" />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
