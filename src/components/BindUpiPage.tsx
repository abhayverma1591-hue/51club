import React, { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { AccountSummary } from '../shared/financeTypes';
import { api } from '../services/api';
import { UpiBadgeIcon } from './SharedIcons';

interface BindUpiPageProps {
  onBack: () => void;
  onBoundSuccess: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const BindUpiPage: React.FC<BindUpiPageProps> = ({
  onBack,
  onBoundSuccess,
  setGlobalLoading,
  showToast,
}) => {
  const [holderName, setHolderName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [mobile, setMobile] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = holderName.trim();
    const cleanUpi = upiId.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, '');

    if (cleanName.length < 2) {
      showToast('Please enter full recipient name');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(cleanUpi)) {
      showToast('Please enter a valid UPI ID (e.g., name@ybl)');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanMobile)) {
      showToast('Please enter a valid 10-digit mobile number');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.bindUpi({
        holderName: cleanName,
        upiId: cleanUpi,
        mobile: cleanMobile,
      });
      showToast(res.message || 'UPI account bound permanently');
      onBoundSuccess(res.account);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to bind UPI account');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Header: Add UPI */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Add UPI</h1>
        </header>

        {/* Security Immutability Notice */}
        <div className="mx-3 mt-3 rounded-[10px] bg-[#ffffff] border border-[#f9593b]/30 px-3.5 py-2.5 flex items-start gap-2.5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0 mt-0.5" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="#ff6b72" strokeWidth="1.8" />
            <path d="M12 7.5v5.5" stroke="#ff6b72" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="16.2" r="1.2" fill="#ff6b72" />
          </svg>
          <p className="text-[#ff858c] text-[11.5px] leading-[1.45]">
            Please verify your UPI ID carefully. Once bound, this UPI ID cannot be modified or
            bound to another DMX CLUB account.
          </p>
        </div>

        {/* UPI Form with crisp SVG icons */}
        <form onSubmit={handleSubmit} className="px-4 pt-5 flex flex-col gap-4">
          {/* 1. Name */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="8" r="4" fill="#f9593b" />
                <path d="M4.5 20c0-3.8 3.4-6.5 7.5-6.5s7.5 2.7 7.5 6.5" fill="#f9593b" />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">Name</label>
            </div>
            <input
              type="text"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value.slice(0, 64))}
              placeholder="Please enter your full name"
              className="w-full h-[46px] rounded-[9px] bg-[#ffffff] px-4 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
            />
          </div>

          {/* 2. UPI ID */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <UpiBadgeIcon size={20} />
              <label className="text-[14px] font-medium text-[#1f2433]">UPI ID</label>
            </div>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value.trim().slice(0, 96))}
              placeholder="Please enter your UPI ID (e.g., 9876543210@ybl)"
              className="w-full h-[46px] rounded-[9px] bg-[#ffffff] px-4 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
            />
          </div>

          {/* 3. Mob numbers */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="2.5" fill="#f9593b" />
                <rect x="9.5" y="18" width="5" height="1.6" rx="0.8" fill="#ffffff" />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">Mobile number</label>
            </div>
            <div className="h-[46px] rounded-[9px] bg-[#ffffff] px-4 flex items-center gap-2 focus-within:ring-1 focus-within:ring-[#f9593b]">
              <span className="text-[#4a5163] text-[13.5px] font-semibold shrink-0">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter 10-digit mobile number"
                className="flex-1 bg-transparent text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
              />
            </div>
          </div>

          {/* Save Button */}
          <button
            type="submit"
            className="mt-3 w-full h-[44px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[15.5px] font-bold tracking-wider shadow-md active:scale-[0.99] transition-transform focus:outline-none"
          >
            Save
          </button>
        </form>
      </div>
    </div>
  );
};
