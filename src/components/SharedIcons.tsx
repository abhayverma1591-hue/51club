import React from 'react';
import type { DepositStatus, WithdrawStatus } from '../shared/financeTypes';

export const UPI_LOGO_URL = 'https://iili.io/onj01UP.png';
export const PAYTM_LOGO_URL = 'https://iili.io/onjYPcX.webp';
export const QR_LOGO_URL = 'https://iili.io/onj0aiQ.png';
export const GAME_COIN_LOGO_URL = 'https://iili.io/onjUzgt.md.jpg';
export const ROBOT_CS_ICON_URL = '/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png';
export const GAME_CS_LOGO_URL = ROBOT_CS_ICON_URL;

/** Stationary rectangular loop-arrows refresh icon (never spins or moves on tap) */
export const RectangularRefreshIcon: React.FC<{ className?: string }> = ({
  className = 'w-[22px] h-[16px]',
}) => (
  <svg
    viewBox="0 0 28 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`${className} shrink-0`}
    aria-hidden="true"
  >
    <path d="M4.5 10V6.5C4.5 4.84 5.84 3.5 7.5 3.5H21.5" />
    <path d="M18.5 1.2L22 3.5L18.5 5.8" />
    <path d="M23.5 10V13.5C23.5 15.16 22.16 16.5 20.5 16.5H6.5" />
    <path d="M9.5 14.2L6 16.5L9.5 18.8" />
  </svg>
);

/** Light warm rolled scroll & paper plane empty state matching coral-light theme */
export const EmptyScrollIllustration: React.FC<{ label?: string }> = ({ label = 'No data' }) => (
  <div className="flex flex-col items-center justify-center py-8 select-none">
    <svg width="168" height="114" viewBox="0 0 180 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="scrollBgGlow" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#f5e7df" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#faf5f2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="scrollBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4ddd2" />
          <stop offset="100%" stopColor="#e5c7b8" />
        </linearGradient>
        <linearGradient id="scrollRollGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f9eae2" />
          <stop offset="100%" stopColor="#dfbfb0" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="86" rx="74" ry="20" fill="url(#scrollBgGlow)" />
      <circle cx="52" cy="68" r="22" fill="#f5e9e2" opacity="0.7" />
      <circle cx="128" cy="66" r="24" fill="#f5e9e2" opacity="0.7" />
      <path d="M40 84c0-7 5-14 5-14s5 7 5 14a5 5 0 0 1-10 0z" fill="#e8cfc2" />
      <path d="M138 82c0-5 3.5-10 3.5-10s3.5 5 3.5 10a3.5 3.5 0 0 1-7 0z" fill="#e8cfc2" />
      <path d="M56 36l17 6-9 4-8-10z" fill="#f98c6f" />
      <path d="M64 46l9-4-6 8-3-4z" fill="#e0674c" />
      <path
        d="M68 28h54c4 0 7 3 7 7v46c0 4-3 7-7 7H62V35c0-4 3-7 6-7z"
        fill="url(#scrollBodyGrad)"
      />
      <ellipse cx="123" cy="31" rx="8" ry="4" fill="#f5dfd4" />
      <rect x="52" y="80" width="68" height="12" rx="6" fill="url(#scrollRollGrad)" />
      <rect x="115" y="74" width="22" height="16" rx="2" fill="#d9b7a7" />
      <path
        d="M46 58c8-6 18-6 26-2"
        stroke="#d8b8a8"
        strokeWidth="1.2"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
    </svg>
    <span className="mt-1 text-[#8d94a5] text-[13px] font-normal tracking-wide">{label}</span>
  </div>
);

/** Red circular SVG cross icon for Rejected/Failed status badges */
export const RedCrossCircleIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={`${className} shrink-0`} aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" fill="#ff6b72" fillOpacity="0.18" stroke="#ff6b72" strokeWidth="1.6" />
    <path
      d="M7 7l6 6M13 7l-6 6"
      stroke="#ff6b72"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const DepositStatusBadge: React.FC<{ status: DepositStatus }> = ({ status }) => {
  if (status === 'Completed' || status === 'Success') {
    return <span className="text-[#18c964] text-[13px] font-medium">Success</span>;
  }
  if (status === 'Pending') {
    return <span className="text-[#facc15] text-[13px] font-medium">Pending</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-[#ff6b72] text-[13px] font-medium">
      <RedCrossCircleIcon />
      <span>Failed</span>
    </span>
  );
};

export const WithdrawStatusBadge: React.FC<{ status: WithdrawStatus }> = ({ status }) => {
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1 text-[#18c964] text-[13px] font-semibold">
        <svg viewBox="0 0 20 20" fill="none" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="8.5" fill="#18c964" fillOpacity="0.18" stroke="#18c964" strokeWidth="1.6" />
          <path d="M6.5 10.2l2.3 2.3 4.7-4.7" stroke="#18c964" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Completed</span>
      </span>
    );
  }
  if (status === 'Processing') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fff7ed] border border-[#fed7aa] text-[#ea580c] text-[12.5px] font-semibold">
        <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" stroke="#ea580c" strokeWidth="1.5" />
          <path d="M8 4.5v3.8l2.5 1.4" stroke="#f97316" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Processing</span>
      </span>
    );
  }
  if (status === 'Pending') {
    return <span className="text-[#f59e0b] text-[13px] font-medium">Pending</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-[#ef4444] text-[13px] font-semibold">
      <RedCrossCircleIcon />
      <span>Rejected</span>
    </span>
  );
};

/** Warm coral-orange gradient balance card matching Deposit & Withdraw light theme */
export const WalletBalanceCard: React.FC<{
  label: string;
  balance: number;
  onRefresh: () => void;
}> = ({ label, balance, onRefresh }) => (
  <div className="rounded-[12px] bg-gradient-to-br from-[#ff8a5c] via-[#ff6a45] to-[#f54d33] p-4 relative overflow-hidden shadow-[0_6px_18px_rgba(249,89,59,0.28)]">
    {/* Decorative translucent wave arcs */}
    <div className="absolute -right-8 -top-10 w-44 h-44 rounded-full bg-white/12 pointer-events-none" />
    <div className="absolute right-8 -bottom-16 w-48 h-48 rounded-full bg-white/[0.08] pointer-events-none" />

    <div className="relative z-10 flex items-center gap-2">
      {/* Small gold wallet SVG icon */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="3" fill="#ffd43b" />
        <path d="M15 10h7v4h-7a2 2 0 0 1 0-4z" fill="#f59f00" />
        <circle cx="17.2" cy="12" r="1.1" fill="#ffffff" />
      </svg>
      <span className="text-white/95 text-[13px] font-normal tracking-wide">{label}</span>
    </div>

    <div className="relative z-10 mt-2 flex items-center gap-2.5">
      <span className="text-white text-[24px] font-bold tracking-tight leading-none">
        ₹{balance.toFixed(2)}
      </span>
      <button
        type="button"
        onClick={onRefresh}
        aria-label="Refresh balance"
        className="p-1 text-white/95 hover:text-white focus:outline-none"
      >
        <RectangularRefreshIcon className="w-[22px] h-[16px]" />
      </button>
    </div>

    <div className="relative z-10 mt-6 flex items-center justify-between">
      {/* Card chip SVG */}
      <svg width="26" height="18" viewBox="0 0 28 20" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="26" height="18" rx="3" fill="#ffe6d6" fillOpacity="0.72" />
        <path d="M9 1v18M19 1v18M1 7h8M19 7h8M1 13h8M19 13h8" stroke="#d94a2b" strokeWidth="1.2" opacity="0.55" />
      </svg>
      <div className="flex items-center gap-3 text-white/90 text-[13px] tracking-[0.2em] font-semibold">
        <span>****</span>
        <span>****</span>
      </div>
    </div>
  </div>
);

/** Red gift ribbon "+3%" badge used on Deposit channel tiles */
export const BonusRibbonBadge: React.FC<{ text?: string }> = ({ text = '+3%' }) => (
  <div className="absolute top-0 right-0 flex flex-col items-center bg-gradient-to-b from-[#ff3b30] to-[#d92121] rounded-bl-[8px] rounded-tr-[8px] px-1.5 py-0.5 shadow-sm">
    <svg width="12" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="9" width="16" height="4" rx="1" fill="#ffd43b" />
      <rect x="5.5" y="13" width="13" height="8" rx="1.5" fill="#ffc107" />
      <path d="M12 9v12" stroke="#d92121" strokeWidth="2" />
      <path d="M9 9a2.5 2.5 0 1 1 3-2.5A2.5 2.5 0 1 1 15 9" stroke="#ffe066" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
    <span className="text-white text-[9.5px] font-bold leading-none mt-0.5">{text}</span>
  </div>
);

/** Official Uploaded UPI Logo Badge used everywhere UPI is displayed */
export const UpiBadgeIcon: React.FC<{ size?: number }> = ({ size = 28 }) => {
  const width = Math.round(size * 1.32);
  const height = Math.round(size * 0.9);
  return (
    <span
      className="inline-flex items-center justify-center rounded-[6px] bg-white px-1 overflow-hidden shadow-sm shrink-0"
      style={{ width: `${width}px`, height: `${height}px` }}
    >
      <img
        src={UPI_LOGO_URL}
        alt="UPI"
        loading="eager"
        decoding="sync"
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
};

export const BankCardSvgIcon: React.FC<{ active?: boolean; size?: number }> = ({
  active = false,
  size = 28,
}) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect
      x="3"
      y="8"
      width="30"
      height="20"
      rx="4"
      fill={active ? '#ffd43b' : '#f05454'}
    />
    <rect x="3" y="13" width="30" height="4" fill={active ? '#2b4cb8' : '#b83232'} />
    <rect x="7" y="21" width="9" height="2.6" rx="1.3" fill={active ? '#ffffff' : '#ffcccc'} />
  </svg>
);

export const UsdtTrc20Icon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="15" fill="#26A17B" />
    <path
      d="M11 11.5H25V14.7H19.8V17.4C23.2 17.6 25.8 18.4 25.8 19.5C25.8 20.6 23.2 21.4 19.8 21.6V26.5H16.2V21.6C12.8 21.4 10.2 20.6 10.2 19.5C10.2 18.4 12.8 17.6 16.2 17.4V14.7H11V11.5Z"
      fill="#FFFFFF"
    />
    <ellipse cx="18" cy="19.3" rx="6.2" ry="1.25" fill="#26A17B" />
    <rect x="16.2" y="17.8" width="3.6" height="3.1" fill="#FFFFFF" />
  </svg>
);

export const DepositChannelIcon: React.FC<{ channel: string }> = ({ channel }) => {
  switch (channel) {
    case 'UPI-QR':
      return <UpiBadgeIcon size={32} />;
    case 'UPI x QR':
      return (
        <span className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[6px] bg-white p-[3px] overflow-hidden shadow-sm shrink-0">
          <img
            src={QR_LOGO_URL}
            alt="QR Code"
            loading="eager"
            decoding="sync"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain select-none"
          />
        </span>
      );
    case 'E-Wallet':
      return (
        <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M12 10l6-4 6 4H12z" fill="#22c55e" />
          <path d="M8 22c0-7 4.5-11 10-11s10 4 10 11c0 5-4 8-10 8s-10-3-10-8z" fill="#16a34a" />
          <text x="18" y="24" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">
            ₹
          </text>
        </svg>
      );
    case 'Paytm x QR':
      return (
        <span className="inline-flex items-center justify-center w-[42px] h-[28px] rounded-[6px] bg-white px-1 overflow-hidden shadow-sm shrink-0">
          <img
            src={PAYTM_LOGO_URL}
            alt="Paytm"
            loading="eager"
            decoding="sync"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain select-none"
          />
        </span>
      );
    default:
      return <UpiBadgeIcon size={32} />;
  }
};

export const AllGridIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
    <rect x="11.5" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
    <rect x="2" y="11.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
    <rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
  </svg>
);

export const SectionWalletIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="6" width="18" height="13" rx="3" fill="#f9593b" />
    <path d="M15 10.5h6v4h-6a2 2 0 0 1 0-4z" fill="#ff9e80" />
    <circle cx="17.2" cy="12.5" r="1" fill="#ffffff" />
  </svg>
);

export const SectionBookIcon: React.FC = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" rx="2.5" fill="#f9593b" />
    <path d="M8 8h8M8 12h8M8 16h5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const SectionDocIcon: React.FC = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" rx="3" fill="#f9593b" />
    <path d="M8 8.5h8M8 12.5h8M8 16.5h4.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** Metallic VIP Shield/Star Emblem SVG for VIP1-VIP10 cards */
export const VipEmblemSvg: React.FC<{
  level: number;
  primary: string;
  secondary: string;
  accent: string;
}> = ({ level, primary, secondary, accent }) => (
  <svg width="64" height="64" viewBox="0 0 72 72" fill="none" aria-hidden="true" className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)]">
    <defs>
      <linearGradient id={`vipOuter${level}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor={accent} />
        <stop offset="50%" stopColor={primary} />
        <stop offset="100%" stopColor={secondary} />
      </linearGradient>
    </defs>
    {/* Laurel wreath wings */}
    <path
      d="M12 36c0-13 10-24 24-24s24 11 24 24c0 11-7 20-17 23"
      stroke={accent}
      strokeWidth="2.5"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path
      d="M29 59C19 56 12 47 12 36"
      stroke={accent}
      strokeWidth="2.5"
      strokeLinecap="round"
      opacity="0.7"
    />
    {/* Shield circle */}
    <circle cx="36" cy="35" r="20" fill={`url(#vipOuter${level})`} stroke={accent} strokeWidth="2.2" />
    <circle cx="36" cy="35" r="15.5" fill={secondary} fillOpacity="0.45" stroke={accent} strokeWidth="1.2" />
    {/* Crown on top for VIP7+ */}
    {level >= 7 && (
      <path d="M27 17l4.5-6 4.5 4 4.5-4 4.5 6H27z" fill="#ffd43b" stroke="#ffffff" strokeWidth="1" />
    )}
    {/* Center 5-point star */}
    <polygon
      points="36,21 40.2,30.2 50,31.2 42.6,37.8 44.6,47.5 36,42.5 27.4,47.5 29.4,37.8 22,31.2 31.8,30.2"
      fill={accent}
    />
    {/* Small level tag at bottom */}
    <rect x="27" y="51" width="18" height="11" rx="5.5" fill={secondary} stroke={accent} strokeWidth="1" />
    <text x="36" y="59" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">
      V{level}
    </text>
  </svg>
);
