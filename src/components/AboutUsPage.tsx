import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AboutUsPageProps {
  onBack: () => void;
  initialDoc?: AboutSectionKey | null;
  onOpenCustomerService?: () => void;
}

export type AboutSectionKey = 'confidentiality' | 'risk' | 'platform';

const ABOUT_DOCS: Record<
  AboutSectionKey,
  { title: string; subtitle: string; paragraphs: string[] }
> = {
  confidentiality: {
    title: 'Confidentiality Agreement',
    subtitle: 'Data protection and account security standards on DMX CLUB.',
    paragraphs: [
      'DMX CLUB is committed to protecting the confidentiality of every registered member. Account credentials are stored exclusively as cryptographic hashes and payment bindings are protected against unauthorized modification.',
      'We never request your login password or OTP through external chats or unofficial websites. All financial operations, including deposits, withdrawals, and VIP reward claims, are verified exclusively through DMX CLUB servers.',
      'Members must keep their login credentials confidential and verify that they are accessing the official DMX CLUB portal before signing in.',
    ],
  },
  risk: {
    title: 'Risk Disclosure Agreement',
    subtitle: 'User Agreement',
    paragraphs: [
      '1. To avoid betting disputes, members must read the company\'s rules before entering the app. Once the player clicks "I agree" by entering this company to bet, you will be considered to be in agreement with the company\'s User Agreement.',
      '2. It is the member\'s responsibility to ensure the confidentiality of their account and login information. Any online bets placed using your account number and member password will be considered valid. Please change your password from time to time. The company is not responsible for any compensation for bets made with a stolen account and password.',
      '3. The company reserves the right to change this agreement or the game rules or confidentiality rules from time to time. The modified terms will take effect on the date specified after the change occurs, and the right to make final decisions on all disputes is reserved by the company.',
      '4. Users must be of legal age according to the laws of the country of residence to use an online casino or application. Online bets that have not been successfully submitted will be considered void.',
      '5. When a player is automatically or forcibly disconnected from the game before the game result is announced, it will not affect the game result.',
    ],
  },
  platform: {
    title: 'About DMX CLUB',
    subtitle: 'Official platform overview and version information.',
    paragraphs: [
      'DMX CLUB delivers a fast, secure mobile entertainment experience featuring transparent transaction ledgers, instant server-validated account protection, and a 10-tier VIP rewards program.',
      'Our engineering focus prioritizes real-time accuracy, immutable payout binding protection for Bank Card and UPI accounts, and clear turnover tracking for smooth withdrawals.',
    ],
  },
};

export const AboutUsPage: React.FC<AboutUsPageProps> = ({
  onBack,
  initialDoc = null,
  onOpenCustomerService,
}) => {
  const [activeDoc, setActiveDoc] = useState<AboutSectionKey | null>(initialDoc);

  if (activeDoc === 'risk') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] sm:bg-[#777c8f] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#fbf7f5] text-[#1f2433] flex flex-col pb-20 relative">
          <header className="sticky top-0 z-30 bg-white h-[52px] px-4 flex items-center justify-center border-b border-[#f2eae5] shrink-0">
            <button
              type="button"
              onClick={() => (initialDoc ? onBack() : setActiveDoc(null))}
              aria-label="Back"
              className="absolute left-3 p-1 text-[#2c3140] active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <h1 className="text-[#1f2433] text-[17px] font-medium tracking-tight">
              Risk Disclosure Agreement
            </h1>
          </header>

          <div className="px-6 pt-5 flex flex-col gap-4 text-[#c81e1e] text-[13.5px] leading-[1.55] font-normal">
            <p className="font-medium text-[#c81e1e]">User Agreement</p>
            {ABOUT_DOCS.risk.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          {onOpenCustomerService && (
            <button
              type="button"
              onClick={onOpenCustomerService}
              aria-label="Customer Service"
              className="fixed bottom-12 z-40 w-[56px] h-[56px] rounded-full bg-white p-1 flex items-center justify-center active:scale-95 transition-transform focus:outline-none shadow-[0_6px_18px_rgba(30,80,180,0.22)]"
              style={{ right: 'max(14px, calc(50vw - 215px + 14px))' }}
            >
              <img
                src="/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png"
                alt="Customer Service"
                draggable={false}
                className="w-full h-full object-contain select-none"
              />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] sm:bg-[#777c8f] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white h-[50px] px-4 flex items-center justify-center shadow-sm border-b border-[#f0e6e1] shrink-0">
          <button
            type="button"
            onClick={() => (activeDoc ? setActiveDoc(null) : onBack())}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#2c3140] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">
            {activeDoc ? ABOUT_DOCS[activeDoc].title : 'About us'}
          </h1>
        </header>

        {!activeDoc ? (
          <div className="px-3 pt-3 flex flex-col gap-3">
            {/* Brand Hero Card */}
            <div className="rounded-[12px] bg-gradient-to-b from-[#ff7b52] to-[#f85636] p-6 flex flex-col items-center text-center shadow-md">
              <img
                src="/assets/aistudio/1000126938_f5009c4d.png"
                alt="DMX CLUB"
                draggable={false}
                className="h-10 w-auto object-contain select-none drop-shadow-sm"
              />
              <p className="mt-2 text-white/95 text-[12.5px]">
                Secure Entertainment &amp; Rewards Platform
              </p>
              <span className="mt-3 px-3 py-1 rounded-full bg-white/20 text-white text-[11.5px] font-medium">
                Version 1.0.9
              </span>
            </div>

            {/* Policy & Agreement Rows */}
            <div className="rounded-[12px] bg-white divide-y divide-[#f3eae5] overflow-hidden shadow-sm border border-[#f2e8e3]">
              {(
                [
                  { key: 'confidentiality', label: 'Confidentiality Agreement' },
                  { key: 'risk', label: 'Risk Disclosure Agreement' },
                  { key: 'platform', label: 'About DMX CLUB' },
                ] as { key: AboutSectionKey; label: string }[]
              ).map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setActiveDoc(row.key)}
                  className="w-full h-[54px] px-4 flex items-center justify-between active:bg-[#faf5f2] transition-colors focus:outline-none"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-[8px] bg-[#fff1ec] flex items-center justify-center shrink-0">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect x="4" y="3" width="16" height="18" rx="3" fill="#f9593b" />
                        <path
                          d="M8 8h8M8 12h8M8 16h5"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    <span className="text-[#1f2433] text-[14px] font-normal">{row.label}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9aa1b0]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-3 pt-3">
            <div className="rounded-[12px] bg-white p-4 shadow-sm border border-[#f2e8e3]">
              <h2 className="text-[#1f2433] text-[16px] font-semibold">
                {ABOUT_DOCS[activeDoc].title}
              </h2>
              <p className="mt-1 text-[#f9593b] text-[12px]">{ABOUT_DOCS[activeDoc].subtitle}</p>
              <div className="mt-4 flex flex-col gap-3.5 text-[#4b5263] text-[13px] leading-[1.6]">
                {ABOUT_DOCS[activeDoc].paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
