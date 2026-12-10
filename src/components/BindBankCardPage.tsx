import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronDown, Search, X, Check } from 'lucide-react';
import {
  INDIAN_BANK_CATALOG,
  type AccountSummary,
  type IndianBankSector,
} from '../shared/financeTypes';
import { api } from '../services/api';

interface BindBankCardPageProps {
  onBack: () => void;
  onBoundSuccess: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const BANK_SECTORS: Array<'All' | IndianBankSector> = [
  'All',
  'Public Sector',
  'Private Sector',
  'Gramin Banks',
  'Payments Banks',
  'Small Finance',
  'Co-operative',
];

export const BindBankCardPage: React.FC<BindBankCardPageProps> = ({
  onBack,
  onBoundSuccess,
  setGlobalLoading,
  showToast,
}) => {
  const [holderName, setHolderName] = useState('');
  const [mobile, setMobile] = useState('');
  const [bankName, setBankName] = useState('');
  const [showBankList, setShowBankList] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedSector, setSelectedSector] = useState<'All' | IndianBankSector>('All');
  const [ifsc, setIfsc] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return INDIAN_BANK_CATALOG.filter((entry) => {
      if (selectedSector !== 'All' && entry.sector !== selectedSector) {
        return false;
      }
      if (!q) return true;
      if (entry.name.toLowerCase().includes(q)) return true;
      if (entry.sector.toLowerCase().includes(q)) return true;
      return Boolean(entry.aliases?.some((alias) => alias.toLowerCase().includes(q)));
    });
  }, [bankSearch, selectedSector]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = holderName.trim();
    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanBank = bankName.trim();
    const cleanIfsc = ifsc.trim().toUpperCase();
    const cleanAccount = accountNumber.replace(/\D/g, '');

    if (cleanName.length < 2) {
      showToast('Please enter full recipient name');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanMobile)) {
      showToast('Please enter a valid 10-digit mobile number');
      return;
    }
    if (cleanBank.length < 2) {
      showToast('Please enter or select your bank name');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      showToast('Please enter a valid 11-character IFSC code');
      return;
    }
    if (!/^[0-9]{9,18}$/.test(cleanAccount)) {
      showToast('Please enter a valid bank account number (9-18 digits)');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.bindBankCard({
        holderName: cleanName,
        mobile: cleanMobile,
        bankName: cleanBank,
        ifsc: cleanIfsc,
        accountNumber: cleanAccount,
      });
      showToast(res.message || 'Bank card bound permanently');
      onBoundSuccess(res.account);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to bind bank card');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Header: Bank Card */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Bank Card</h1>
        </header>

        {/* Security Immutability Notice */}
        <div className="mx-3 mt-3 rounded-[10px] bg-[#ffffff] border border-[#f9593b]/30 px-3.5 py-2.5 flex items-start gap-2.5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0 mt-0.5" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="#ff6b72" strokeWidth="1.8" />
            <path d="M12 7.5v5.5" stroke="#ff6b72" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="16.2" r="1.2" fill="#ff6b72" />
          </svg>
          <p className="text-[#ff858c] text-[11.5px] leading-[1.45]">
            To ensure the safety of your funds, please bind your real bank account. Once bound,
            this bank card cannot be modified or bound to another DMX CLUB account.
          </p>
        </div>

        {/* Bank Card Form with crisp SVG icons */}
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
              placeholder="Please enter the recipient's full name"
              className="w-full h-[46px] rounded-[9px] bg-[#ffffff] px-4 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
            />
          </div>

          {/* 2. Mob no. */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="2.5" fill="#f9593b" />
                <rect x="9.5" y="18" width="5" height="1.6" rx="0.8" fill="#ffffff" />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">Mob no.</label>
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

          {/* 3. Bank name */}
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3L3 8v2h18V8l-9-5z" fill="#f9593b" />
                <path d="M5 11v7M9.5 11v7M14.5 11v7M19 11v7" stroke="#f9593b" strokeWidth="2.1" />
                <rect x="3" y="18.5" width="18" height="2.5" rx="1" fill="#f9593b" />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">Bank name</label>
            </div>
            <div className="relative flex items-center">
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value.slice(0, 64))}
                placeholder="Select or enter your bank name"
                className="w-full h-[46px] rounded-[9px] bg-[#ffffff] pl-4 pr-11 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
              />
              <button
                type="button"
                onClick={() => {
                  setBankSearch('');
                  setSelectedSector('All');
                  setShowBankList(true);
                }}
                aria-label="Choose bank"
                className="absolute right-0 top-0 bottom-0 px-3.5 flex items-center justify-center text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 4. IFSC CODE */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L4.5 5.8v5.5c0 4.9 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.8 7.5-10.7V5.8L12 2.5z"
                  fill="#f9593b"
                />
                <path
                  d="M9 12l2 2 4-4"
                  stroke="#ffffff"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">IFSC CODE</label>
            </div>
            <input
              type="text"
              value={ifsc}
              onChange={(e) =>
                setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))
              }
              placeholder="Please enter 11-character IFSC code"
              className="w-full h-[46px] rounded-[9px] bg-[#ffffff] px-4 text-[13.5px] uppercase text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
            />
          </div>

          {/* 5. ACCOUNT NUMBER */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="5" width="19" height="14" rx="3" fill="#f9593b" />
                <rect x="2.5" y="9" width="19" height="2.8" fill="#ffffff" />
                <rect x="5.5" y="14.5" width="6" height="2" rx="1" fill="#ffffff" />
              </svg>
              <label className="text-[14px] font-medium text-[#1f2433]">ACCOUNT NUMBER</label>
            </div>
            <input
              type="tel"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
              placeholder="Please enter your bank account number"
              className="w-full h-[46px] rounded-[9px] bg-[#ffffff] px-4 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
            />
          </div>

          {/* SAVE Button */}
          <button
            type="submit"
            className="mt-3 w-full h-[44px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[15.5px] font-bold tracking-wider shadow-md active:scale-[0.99] transition-transform focus:outline-none"
          >
            Save
          </button>
        </form>
      </div>

      {/* Full Searchable & Categorized Indian Banks Picker Sheet */}
      {showBankList && (
        <div
          onClick={() => setShowBankList(false)}
          className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] h-[82dvh] sm:h-[76dvh] bg-[#ffffff] border-t sm:border border-[#efe3dc] rounded-t-[18px] sm:rounded-[16px] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Picker Header */}
            <div className="px-4 py-3.5 bg-[#ffffff] border-b border-[#efe3dc] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-[#1f2433] text-[15.5px] font-semibold">Select Bank</h2>
                <p className="text-[#6d7485] text-[11px] mt-0.5">
                  {filteredBanks.length} banks available
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBankList(false)}
                aria-label="Close bank picker"
                className="w-8 h-8 rounded-full bg-[#ffffff] text-[#4a5163] hover:text-[#f9593b] flex items-center justify-center active:scale-95 transition-transform focus:outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Bar */}
            <div className="px-3.5 pt-3 pb-2 bg-[#ffffff] shrink-0">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#6d7485] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="Search SBI, BOB, PNB, Canara, Gramin, Airtel..."
                  autoFocus
                  className="w-full h-[40px] rounded-[9px] bg-[#ffffff] pl-9 pr-9 text-[13px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
                />
                {bankSearch && (
                  <button
                    type="button"
                    onClick={() => setBankSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 p-1 text-[#6d7485] hover:text-[#f9593b]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Sector Filter Tabs */}
              <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {BANK_SECTORS.map((sector) => {
                  const active = selectedSector === sector;
                  return (
                    <button
                      key={sector}
                      type="button"
                      onClick={() => setSelectedSector(sector)}
                      className={`px-3 py-1.5 rounded-[7px] text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none ${
                        active
                          ? 'bg-[#f9593b] text-white'
                          : 'bg-white text-[#4a5163] hover:text-[#f9593b]'
                      }`}
                    >
                      {sector}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bank Results List */}
            <div className="flex-1 overflow-y-auto px-2 pb-4 divide-y divide-[#efe3dc]/70">
              {filteredBanks.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <p className="text-[#6d7485] text-[13px]">
                    No matching bank found in the list.
                  </p>
                  {bankSearch.trim().length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setBankName(bankSearch.trim().slice(0, 64));
                        setShowBankList(false);
                      }}
                      className="mt-3 px-4 py-2 rounded-[8px] bg-[#f9593b] text-white text-[12.5px] font-medium active:scale-95 transition-transform"
                    >
                      Use &ldquo;{bankSearch.trim().slice(0, 40)}&rdquo;
                    </button>
                  )}
                </div>
              ) : (
                filteredBanks.map((entry) => {
                  const isSelected = bankName.toLowerCase() === entry.name.toLowerCase();
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => {
                        setBankName(entry.name);
                        setShowBankList(false);
                      }}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left rounded-[8px] transition-colors focus:outline-none ${
                        isSelected
                          ? 'bg-[#fff4ef] text-[#1f2433]'
                          : 'hover:bg-[#ffffff] active:bg-[#fff4ef] text-[#f9593b]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-medium truncate">{entry.name}</div>
                        <div className="text-[11px] text-[#6d7485] mt-0.5 flex items-center gap-1.5">
                          <span>{entry.sector}</span>
                          {entry.aliases && entry.aliases.length > 0 && (
                            <>
                              <span className="opacity-50">|</span>
                              <span className="truncate">{entry.aliases[0]}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#f9593b] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

