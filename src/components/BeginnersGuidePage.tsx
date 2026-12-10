import React, { useState } from 'react';
import { ChevronLeft, ChevronDown } from 'lucide-react';

interface BeginnersGuidePageProps {
  onBack: () => void;
}

const GUIDE_SECTIONS = [
  {
    id: 'register',
    step: '01',
    title: 'How to Register & Login',
    body: 'Create your DMX CLUB account using your active mobile number and a secure login password. Keep your login password private and update it anytime inside Settings Center -> Security information.',
  },
  {
    id: 'deposit',
    step: '02',
    title: 'How to Deposit Funds',
    body: 'Open Account -> Deposit, select your preferred payment channel, enter an amount between ₹100.00 and ₹50,000.00, and complete the transfer strictly matching the generated order amount. Your balance updates once confirmed by the gateway.',
  },
  {
    id: 'turnover',
    step: '03',
    title: 'Betting & Turnover Rules',
    body: 'Each deposit carries a 1x valid bet requirement before withdrawal. On multiplier games, cashouts below 2x count profit multiplier only (for example, ₹100 cashed out at 1.1x reduces required bet by ₹10), while cashouts at 2x or higher count the full 1x bet. Hedged rounds on Win Go (betting both Big and Small, more than 2 numbers, or more than 1 color in one round) do not count toward withdrawal turnover or VIP EXP.',
  },
  {
    id: 'withdraw',
    step: '04',
    title: 'Bind Bank Card / UPI & Withdraw',
    body: 'Before your first withdrawal, permanently bind your Bank Card (min ₹110) or UPI ID (min ₹300). For account safety, once a Bank Card or UPI ID is bound, it cannot be edited or linked to another account. Withdrawals are processed between 00:00 and 23:55 (up to 3 times per day).',
  },
  {
    id: 'vip',
    step: '05',
    title: 'VIP Levels & Monthly Rewards',
    body: 'Every ₹1 of valid bet earns 1 VIP EXP. Reach higher VIP levels (VIP1 to VIP10) to unlock one-time level-up rewards, monthly rewards starting at VIP3, higher safe rates, and real-time rebate rates.',
  },
];

export const BeginnersGuidePage: React.FC<BeginnersGuidePageProps> = ({ onBack }) => {
  const [openId, setOpenId] = useState<string>('register');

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
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Beginner&apos;s Guide</h1>
        </header>

        <div className="px-3 pt-3 flex flex-col gap-3">
          {/* Hero Banner */}
          <div className="rounded-[12px] bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#e04328] p-4 shadow-lg flex items-center justify-between gap-3">
            <div>
              <div className="text-white text-[16.5px] font-bold tracking-tight">
                DMX CLUB Starter Guide
              </div>
              <p className="mt-1 text-[#1f2433] text-[12px] leading-[1.45]">
                Everything you need to know about deposits, valid turnover, withdrawals, and VIP
                benefits.
              </p>
            </div>
            <div className="w-12 h-12 rounded-[10px] bg-white/15 flex items-center justify-center shrink-0">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3.5 6.5C6.5 5.5 9.5 6 12 7.8c2.5-1.8 5.5-2.3 8.5-1.3v11.5c-3-1-6-.5-8.5 1.3-2.5-1.8-5.5-2.3-8.5-1.3V6.5z"
                  fill="#ffffff"
                />
                <path d="M12 7.8v11.5" stroke="#f9593b" strokeWidth="1.8" />
              </svg>
            </div>
          </div>

          {/* Expandable Guide Cards */}
          <div className="flex flex-col gap-2.5">
            {GUIDE_SECTIONS.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-[10px] bg-[#ffffff] border border-[#efe3dc]/60 overflow-hidden shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? '' : item.id)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left focus:outline-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-[7px] bg-[#fff4ef] text-[#f9593b] text-[12px] font-bold flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <span className="text-[#1f2433] text-[14px] font-medium truncate">
                        {item.title}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6d7485] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#f9593b]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 border-t border-[#efe3dc]/60">
                      <p className="text-[#4a5163] text-[12.5px] leading-[1.6]">{item.body}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
