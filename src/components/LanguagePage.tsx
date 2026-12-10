import React from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import type { AccountSummary, AppLanguage } from '../shared/financeTypes';
import { api } from '../services/api';

interface LanguagePageProps {
  currentLanguage: AppLanguage;
  onBack: () => void;
  onLanguageChanged: (lang: AppLanguage, updatedAccount?: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const UsFlagSvg: React.FC = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" fill="none" className="rounded-full shrink-0" aria-hidden="true">
    <clipPath id="usFlagClip">
      <circle cx="16" cy="16" r="15" />
    </clipPath>
    <g clipPath="url(#usFlagClip)">
      <rect width="32" height="32" fill="#ffffff" />
      <rect y="0" width="32" height="2.6" fill="#d80027" />
      <rect y="5.2" width="32" height="2.6" fill="#d80027" />
      <rect y="10.4" width="32" height="2.6" fill="#d80027" />
      <rect y="15.6" width="32" height="2.6" fill="#d80027" />
      <rect y="20.8" width="32" height="2.6" fill="#d80027" />
      <rect y="26" width="32" height="2.6" fill="#d80027" />
      <rect y="30" width="32" height="2" fill="#d80027" />
      <rect width="16" height="16" fill="#f9593b" />
      <circle cx="4" cy="4" r="1" fill="#ffffff" />
      <circle cx="8" cy="4" r="1" fill="#ffffff" />
      <circle cx="12" cy="4" r="1" fill="#ffffff" />
      <circle cx="6" cy="7.5" r="1" fill="#ffffff" />
      <circle cx="10" cy="7.5" r="1" fill="#ffffff" />
      <circle cx="4" cy="11" r="1" fill="#ffffff" />
      <circle cx="8" cy="11" r="1" fill="#ffffff" />
      <circle cx="12" cy="11" r="1" fill="#ffffff" />
    </g>
  </svg>
);

const IndiaFlagSvg: React.FC = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" fill="none" className="rounded-full shrink-0" aria-hidden="true">
    <clipPath id="inFlagClip">
      <circle cx="16" cy="16" r="15" />
    </clipPath>
    <g clipPath="url(#inFlagClip)">
      <rect y="0" width="32" height="10.7" fill="#ff9933" />
      <rect y="10.7" width="32" height="10.6" fill="#ffffff" />
      <rect y="21.3" width="32" height="10.7" fill="#138808" />
      <circle cx="16" cy="16" r="3.6" stroke="#ffffff" strokeWidth="1.2" fill="none" />
      <circle cx="16" cy="16" r="0.9" fill="#ffffff" />
    </g>
  </svg>
);

export const LanguagePage: React.FC<LanguagePageProps> = ({
  currentLanguage,
  onBack,
  onLanguageChanged,
  setGlobalLoading,
  showToast,
}) => {
  const handleSelectLanguage = async (lang: AppLanguage) => {
    if (lang === currentLanguage) return;
    setGlobalLoading(true);
    try {
      const res = await api.updateProfile({ language: lang });
      onLanguageChanged(lang, res.account);
      showToast(lang === 'hi' ? 'भाषा हिंदी में बदल गई' : 'Language switched to English');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update language');
    } finally {
      setGlobalLoading(false);
    }
  };

  const options: { id: AppLanguage; label: string; icon: React.ReactNode }[] = [
    { id: 'en', label: 'English', icon: <UsFlagSvg /> },
    { id: 'hi', label: 'हिंदी', icon: <IndiaFlagSvg /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Language (Exact match to Screenshot 5) */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Language</h1>
        </header>

        <div className="px-3 pt-3.5 flex flex-col gap-1.5">
          {options.map((opt) => {
            const selected = currentLanguage === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectLanguage(opt.id)}
                className={`w-full h-[54px] px-4 rounded-[10px] flex items-center justify-between transition-colors focus:outline-none ${
                  selected ? 'bg-[#ffffff]' : 'bg-transparent hover:bg-[#ffffff]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {opt.icon}
                  <span className="text-[#1f2433] text-[14.5px] font-normal">{opt.label}</span>
                </div>

                {selected ? (
                  <span className="w-[22px] h-[22px] rounded-full bg-[#f9593b] flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                  </span>
                ) : (
                  <span className="w-[22px] h-[22px] rounded-full border border-[#eadcd4]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
