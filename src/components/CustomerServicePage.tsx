import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  Search,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { api } from '../services/api';
import { UPI_LOGO_URL } from './SharedIcons';
import { INDIAN_BANKS } from '../shared/financeTypes';
import type {
  AccountSummary,
  DepositRecord,
  WithdrawalRecord,
  WorkOrderRecord,
} from '../shared/financeTypes';
import { OnlineServiceChatPage } from './OnlineServiceChatPage';
import { AiSupportChatPage } from './AiSupportChatPage';

interface CustomerServicePageProps {
  account: AccountSummary | null;
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

type CsSubView =
  | 'menu'
  | 'deposit_not_received'
  | 'submit_receipt'
  | 'withdrawal_problem'
  | 'ifsc_modification'
  | 'change_login_password'
  | 'change_bank_name'
  | 'modify_bank_info'
  | 'modify_upi'
  | 'progress_query'
  | 'online_service'
  | 'customer_service_247';

interface UploadedFileState {
  url: string;
  fileName: string;
  size: number;
  kind: 'photo' | 'pdf' | 'video';
}

const SELF_SERVICE_BANNER_URL = 'https://i.ibb.co/mF2wc4Mg/064632983-371-12.png';

const MODIFICATION_CATEGORIES = [
  'Change Bank Account',
  'Change Beneficiary Name',
  'Change Bank & Account Number',
  'Modify Wrong Bank Card Details',
];

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function getWeekdayFromDateString(dateStr: string): string {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAYS[dt.getDay()] || '';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// =========================================================================
// CRISP SVG ICONS MATCHING REFERENCE SCREENSHOTS (ZERO EMOJIS)
// =========================================================================
const UsFlagCircleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <clipPath id="usFlagClip">
      <circle cx="12" cy="12" r="10" />
    </clipPath>
    <g clipPath="url(#usFlagClip)">
      <rect x="2" y="2" width="20" height="20" fill="#ffffff" />
      <rect x="2" y="2" width="20" height="2.2" fill="#d9303e" />
      <rect x="2" y="6.2" width="20" height="2.2" fill="#d9303e" />
      <rect x="2" y="10.4" width="20" height="2.2" fill="#d9303e" />
      <rect x="2" y="14.6" width="20" height="2.2" fill="#d9303e" />
      <rect x="2" y="18.8" width="20" height="2.2" fill="#d9303e" />
      <rect x="2" y="2" width="10.5" height="10.6" fill="#f9593b" />
      <circle cx="5" cy="5" r="0.8" fill="#fff" />
      <circle cx="8" cy="5" r="0.8" fill="#fff" />
      <circle cx="10.5" cy="5" r="0.8" fill="#fff" />
      <circle cx="6.5" cy="7.3" r="0.8" fill="#fff" />
      <circle cx="9.2" cy="7.3" r="0.8" fill="#fff" />
      <circle cx="5" cy="9.7" r="0.8" fill="#fff" />
      <circle cx="8" cy="9.7" r="0.8" fill="#fff" />
      <circle cx="10.5" cy="9.7" r="0.8" fill="#fff" />
    </g>
    <circle cx="12" cy="12" r="10" stroke="#f9593b" strokeWidth="0.7" />
  </svg>
);

const HelpCircleBlueIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" stroke="#f9593b" strokeWidth="1.6" />
    <path
      d="M9.6 9.3a2.5 2.5 0 0 1 4.7 1.1c0 1.4-2.1 1.8-2.1 3.1"
      stroke="#f9593b"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="12.2" cy="16.7" r="1" fill="#f9593b" />
  </svg>
);

const CsDepositIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <rect x="10" y="12.5" width="16" height="11.5" rx="2.5" fill="#ffffff" />
    <path d="M12 10.5h11a1.5 1.5 0 0 1 1.5 1.5v1H11v-1.5a1 1 0 0 1 1-1z" fill="#f9593b" />
    <rect x="20" y="16.5" width="6" height="3.8" rx="1.2" fill="#f9593b" />
    <circle cx="22.3" cy="18.4" r="1" fill="#ffffff" />
  </svg>
);

const CsWithdrawalIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <rect x="9.5" y="11" width="17" height="13.5" rx="2.5" fill="#ffffff" />
    <rect x="9.5" y="14.5" width="17" height="3" fill="#f9593b" />
    <rect x="12" y="20" width="6" height="2" rx="1" fill="#ff9472" />
    <circle cx="22.5" cy="12.5" r="3" fill="#f9593b" stroke="#ffffff" strokeWidth="1" />
    <path d="M22.5 11.2v2.6M21.2 12.5h2.6" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const CsIfscIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <text
      x="18"
      y="21.5"
      textAnchor="middle"
      fill="#ffffff"
      fontSize="10.5"
      fontWeight="800"
      fontFamily="sans-serif"
      letterSpacing="0.2"
    >
      IFSC
    </text>
  </svg>
);

const CsKeyIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <circle cx="21.5" cy="14.5" r="3.6" stroke="#ffffff" strokeWidth="2.4" />
    <path
      d="M18.8 17.2L12 24m0 0l2.2 2.2M14.5 21.5l1.8 1.8"
      stroke="#ffffff"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CsBankGearIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <path d="M18 9.5L10.5 14h15L18 9.5z" fill="#ffffff" />
    <rect x="12" y="15.2" width="2.2" height="7" rx="0.8" fill="#ffffff" />
    <rect x="16.9" y="15.2" width="2.2" height="7" rx="0.8" fill="#ffffff" />
    <rect x="10.5" y="23" width="11.5" height="2" rx="0.9" fill="#ffffff" />
    <circle cx="23.5" cy="21.5" r="3.5" fill="#ffffff" stroke="#f9593b" strokeWidth="1.2" />
    <circle cx="23.5" cy="21.5" r="1.4" fill="#f9593b" />
  </svg>
);

const CsUpiIcon = () => (
  <span className="w-[30px] h-[30px] rounded-full bg-white border border-[#ffd8c9] p-1 inline-flex items-center justify-center overflow-hidden shrink-0">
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

const CsOnlineServiceIcon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#f9593b" />
    <path
      d="M11 19v-1.5a7 7 0 0 1 14 0V19"
      stroke="#ffffff"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="18" cy="17.5" r="4.2" fill="#ffffff" />
    <path
      d="M11.5 26c1.5-2.6 4-3.8 6.5-3.8s5 1.2 6.5 3.8"
      stroke="#ffffff"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <rect x="9.5" y="16.5" width="2.8" height="5.2" rx="1.4" fill="#ffffff" />
    <rect x="23.7" y="16.5" width="2.8" height="5.2" rx="1.4" fill="#ffffff" />
  </svg>
);

const CsAi247Icon = () => (
  <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="csAi247Grad" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f9593b" />
        <stop offset="100%" stopColor="#f9593b" />
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="16" fill="url(#csAi247Grad)" />
    <path
      d="M10.5 18.2v-1a7.5 7.5 0 0 1 15 0v1"
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <rect x="8.8" y="16.2" width="3" height="5.2" rx="1.5" fill="#ffffff" />
    <rect x="24.2" y="16.2" width="3" height="5.2" rx="1.5" fill="#ffffff" />
    <path
      d="M18 11.6l1.15 2.75 2.75 1.15-2.75 1.15L18 19.4l-1.15-2.75-2.75-1.15 2.75-1.15L18 11.6z"
      fill="#ffe066"
    />
    <rect x="11.2" y="22.4" width="13.6" height="5.6" rx="2.8" fill="#ffffff" />
    <text
      x="18"
      y="26.5"
      textAnchor="middle"
      fill="#f9593b"
      fontSize="5.2"
      fontWeight="800"
      fontFamily="sans-serif"
      letterSpacing="0.2"
    >
      24/7
    </text>
  </svg>
);

// =========================================================================
// REUSABLE UPLOAD TILE (Photo / PDF / Video matching screenshots 100%)
// =========================================================================
interface UploadTileProps {
  label: string;
  required?: boolean;
  kind: 'photo' | 'pdf' | 'video';
  helperText?: string;
  value: UploadedFileState | null;
  onUploaded: (file: UploadedFileState | null) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const UploadTile: React.FC<UploadTileProps> = ({
  label,
  required = false,
  kind,
  helperText,
  value,
  onUploaded,
  setGlobalLoading,
  showToast,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const accept =
    kind === 'pdf'
      ? '.pdf,application/pdf'
      : kind === 'video'
      ? '.mp4,.mov,.avi,.mkv,.wmv,video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,video/x-ms-wmv'
      : 'image/jpeg,image/png,image/webp';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast('File size cannot exceed 50MB');
      return;
    }

    const lower = file.name.toLowerCase();
    if (kind === 'pdf' && !lower.endsWith('.pdf')) {
      showToast('Only PDF files are supported');
      return;
    }
    if (
      kind === 'video' &&
      !['.mp4', '.mov', '.avi', '.mkv', '.wmv'].some((ext) => lower.endsWith(ext))
    ) {
      showToast('Only MP4/MOV/AVI/MKV/WMV formats are supported');
      return;
    }
    if (
      kind === 'photo' &&
      !file.type.startsWith('image/') &&
      !['.jpg', '.jpeg', '.png', '.webp'].some((ext) => lower.endsWith(ext))
    ) {
      showToast('Only JPG/PNG/WEBP image files are supported');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.uploadSupportFile(file, kind);
      onUploaded(res);
      showToast('Uploaded successfully');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-[13.5px] text-[#1f2433] leading-[1.4] font-normal">
        {label}
        {required && <span className="text-[#ef4444] ml-0.5">*</span>}
      </label>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />

      {!value ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-[104px] h-[104px] rounded-[8px] bg-white shadow-[0_2px_10px_rgba(24,39,75,0.06)] border border-[#ffd8c9] hover:border-[#f9593b]/40 flex flex-col items-center justify-center gap-1.5 text-[#7c8496] active:scale-[0.98] transition-all focus:outline-none"
        >
          {kind === 'photo' && (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" stroke="#6d7485" strokeWidth="1.6" />
              <circle cx="8.5" cy="9.5" r="1.5" fill="#6d7485" />
              <path
                d="M4 17l4.5-4.5 3.2 3.2 2.8-2.8L20 17"
                stroke="#6d7485"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M17.5 8.5v4M15.5 10.5l2-2 2 2" stroke="#6d7485" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          )}
          {kind === 'pdf' && (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
                stroke="#6d7485"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M3 10.5h18" stroke="#6d7485" strokeWidth="1.4" />
            </svg>
          )}
          {kind === 'video' && (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="6.5" width="13.5" height="11" rx="2" stroke="#6d7485" strokeWidth="1.6" />
              <path
                d="M16.5 10.2l4.2-2.4v8.4l-4.2-2.4v-3.6z"
                stroke="#6d7485"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M8 10.5v3M10.5 9.8v4.4" stroke="#6d7485" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          )}
          <span className="text-[12px] text-[#6d7485]">
            {kind === 'photo' ? 'photo' : kind === 'pdf' ? 'Upload' : 'Video'}
          </span>
        </button>
      ) : (
        <div className="relative w-fit max-w-full">
          {kind === 'photo' ? (
            <div className="relative w-[104px] h-[104px] rounded-[8px] overflow-hidden border border-[#ffd8c9] shadow-sm bg-white">
              <img
                src={value.url}
                alt={value.fileName}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onUploaded(null)}
                aria-label="Remove photo"
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="rounded-[8px] bg-white border border-[#ffd8c9] px-3 py-2.5 flex items-center gap-2.5 shadow-sm max-w-[340px]">
              <div className="w-9 h-9 rounded-[6px] bg-[#fff4ef] text-[#f9593b] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium text-[#1f2433] truncate">
                  {value.fileName}
                </div>
                <div className="text-[11px] text-[#7c8496] tabular-nums">
                  {formatFileSize(value.size)} · Uploaded
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUploaded(null)}
                aria-label="Remove file"
                className="p-1 text-[#6d7485] hover:text-[#ef4444]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {helperText && (
        <p className="text-[11.5px] text-[#5b6274] leading-[1.45]">{helperText}</p>
      )}
    </div>
  );
};

// =========================================================================
// MAIN CUSTOMER SERVICE PORTAL COMPONENT
// =========================================================================
export const CustomerServicePage: React.FC<CustomerServicePageProps> = ({
  account,
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [view, setView] = useState<CsSubView>('menu');
  const [bannerError, setBannerError] = useState(false);
  const [helpModalText, setHelpModalText] = useState<{ title: string; body: string } | null>(null);
  const [submittedSuccessOrder, setSubmittedSuccessOrder] = useState<WorkOrderRecord | null>(null);

  // Bank picker / Category picker bottom sheet state
  const [bankPickerTarget, setBankPickerTarget] = useState<null | 'change_bank' | 'modify_new_bank'>(null);
  const [bankSearch, setBankSearch] = useState('');
  const [showModCategoryPicker, setShowModCategoryPicker] = useState(false);

  // Deposit Not Received state
  const [pendingDeposits, setPendingDeposits] = useState<DepositRecord[]>([]);
  const [depositsLoaded, setDepositsLoaded] = useState(false);
  const [rcOrderNumber, setRcOrderNumber] = useState('');
  const [rcAmount, setRcAmount] = useState('');
  const [rcTime, setRcTime] = useState('');
  const [rcUtr, setRcUtr] = useState('');
  const [rcPhoto, setRcPhoto] = useState<UploadedFileState | null>(null);

  // Withdrawal Problem state
  const [recentWithdrawals, setRecentWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [wdOrderNumber, setWdOrderNumber] = useState('');
  const [wdAmount, setWdAmount] = useState('');
  const [wdDate, setWdDate] = useState('');
  const [wdDay, setWdDay] = useState('');
  const [wdPdf, setWdPdf] = useState<UploadedFileState | null>(null);

  // IFSC Modification state
  const [ifscBankNum, setIfscBankNum] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Change Login Password state
  const [pwMode, setPwMode] = useState<'direct' | 'workorder'>(account ? 'direct' : 'workorder');
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwWoPhone, setPwWoPhone] = useState(account?.phone || '');
  const [pwWoUid, setPwWoUid] = useState(account?.uid || '');
  const [pwWoIdPhoto, setPwWoIdPhoto] = useState<UploadedFileState | null>(null);
  const [pwWoReceiptPhoto, setPwWoReceiptPhoto] = useState<UploadedFileState | null>(null);

  // Change Bank Name state
  const [cbnBankNumber, setCbnBankNumber] = useState('');
  const [cbnBankName, setCbnBankName] = useState('');

  // Modify Bank Information state (All 17 fields from screenshots)
  const [mbiCategory, setMbiCategory] = useState('');
  const [mbiOldBankName, setMbiOldBankName] = useState('');
  const [mbiOldBeneficiary, setMbiOldBeneficiary] = useState('');
  const [mbiOldAccountNo, setMbiOldAccountNo] = useState('');
  const [mbiOldIfsc, setMbiOldIfsc] = useState('');
  const [mbiNewBankName, setMbiNewBankName] = useState('');
  const [mbiNewBeneficiary, setMbiNewBeneficiary] = useState('');
  const [mbiNewAccountNo, setMbiNewAccountNo] = useState('');
  const [mbiNewIfsc, setMbiNewIfsc] = useState('');
  const [mbiIdCardPdf, setMbiIdCardPdf] = useState<UploadedFileState | null>(null);
  const [mbiNewIdPhoto, setMbiNewIdPhoto] = useState<UploadedFileState | null>(null);
  const [mbiOldPassbook, setMbiOldPassbook] = useState<UploadedFileState | null>(null);
  const [mbiNewPassbook, setMbiNewPassbook] = useState<UploadedFileState | null>(null);
  const [mbiReceipt1, setMbiReceipt1] = useState<UploadedFileState | null>(null);
  const [mbiReceipt2, setMbiReceipt2] = useState<UploadedFileState | null>(null);
  const [mbiExtraPdf, setMbiExtraPdf] = useState<UploadedFileState | null>(null);
  const [mbiVideo, setMbiVideo] = useState<UploadedFileState | null>(null);

  // Modify UPI state (All 11 fields from screenshots)
  const [upiOldId, setUpiOldId] = useState('');
  const [upiOldName, setUpiOldName] = useState('');
  const [upiNewId, setUpiNewId] = useState('');
  const [upiNewName, setUpiNewName] = useState('');
  const [upiOldScreenshot, setUpiOldScreenshot] = useState<UploadedFileState | null>(null);
  const [upiNewScreenshot, setUpiNewScreenshot] = useState<UploadedFileState | null>(null);
  const [upiIdCard, setUpiIdCard] = useState<UploadedFileState | null>(null);
  const [upiPassbook, setUpiPassbook] = useState<UploadedFileState | null>(null);
  const [upiVideo, setUpiVideo] = useState<UploadedFileState | null>(null);
  const [upiReceipt1, setUpiReceipt1] = useState<UploadedFileState | null>(null);
  const [upiReceipt2, setUpiReceipt2] = useState<UploadedFileState | null>(null);

  // Progress Query state
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [lookupOrderId, setLookupOrderId] = useState('');

  // Load pending deposits when entering Deposit Not Received
  useEffect(() => {
    if (view !== 'deposit_not_received') return;
    if (!account) {
      setPendingDeposits([]);
      setDepositsLoaded(true);
      return;
    }
    let active = true;
    setGlobalLoading(true);
    api
      .listDeposits({ status: 'Pending' })
      .then((res) => {
        if (!active) return;
        setPendingDeposits(res.deposits || []);
      })
      .catch(() => {
        if (active) setPendingDeposits([]);
      })
      .finally(() => {
        if (active) {
          setDepositsLoaded(true);
          setGlobalLoading(false);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, account]);

  // Load recent withdrawals for quick-fill when entering Withdrawal problem
  useEffect(() => {
    if (view !== 'withdrawal_problem' || !account) return;
    let active = true;
    api
      .listWithdrawals()
      .then((res) => {
        if (active) setRecentWithdrawals((res.withdrawals || []).slice(0, 6));
      })
      .catch(() => {
        if (active) setRecentWithdrawals([]);
      });
    return () => {
      active = false;
    };
  }, [view, account]);

  // Load Progress Query work orders
  const loadWorkOrders = async (idQuery?: string) => {
    setGlobalLoading(true);
    try {
      const res = await api.listWorkOrders(idQuery);
      setWorkOrders(res.workOrders || []);
    } catch {
      setWorkOrders([]);
    } finally {
      setProgressLoaded(true);
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    if (view !== 'progress_query') return;
    loadWorkOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    showToast('Copy successfully');
  };

  const openReceiptFormForDeposit = (deposit?: DepositRecord) => {
    if (deposit) {
      setRcOrderNumber(deposit.orderNumber);
      setRcAmount(String(deposit.amount));
      setRcTime(deposit.createdAt);
    } else {
      setRcOrderNumber('');
      setRcAmount('');
      setRcTime('');
    }
    setRcUtr('');
    setRcPhoto(null);
    setView('submit_receipt');
  };

  // =========================================================================
  // SUBMIT HANDLERS (ALL PERSISTED TO FIRESTORE WORK ORDERS)
  // =========================================================================
  const handleSubmitDepositReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rcOrderNumber.trim()) {
      showToast('Please enter the deposit order number');
      return;
    }
    if (!rcTime.trim()) {
      showToast('Please enter the deposit order time');
      return;
    }
    if (!rcUtr.trim() || rcUtr.trim().length < 6) {
      showToast('Please enter a valid UTR / Reference number');
      return;
    }
    if (!rcPhoto) {
      showToast('Please upload your payment receipt screenshot');
      return;
    }

    setGlobalLoading(true);
    try {
      const parsedAmt = Number(rcAmount) || 0;
      const res = await api.createWorkOrder({
        category: 'deposit_not_received',
        categoryLabel: 'Deposit Not Received',
        uid: account?.uid || '',
        phone: account?.phone || '',
        orderNumber: rcOrderNumber.trim(),
        amount: parsedAmt,
        utr: rcUtr.trim(),
        orderTime: rcTime.trim(),
        formEntries: [
          `Order Number: ${rcOrderNumber.trim()}`,
          `Order Amount: ₹${parsedAmt.toFixed(2)}`,
          `Deposit Time: ${rcTime.trim()}`,
          `UTR Number: ${rcUtr.trim()}`,
        ],
        attachmentUrls: [`Payment Receipt|${rcPhoto.fileName}|${rcPhoto.url}`],
      });
      setSubmittedSuccessOrder(res.workOrder);
      showToast('Receipt submitted for review');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit receipt');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitWithdrawalProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = Number(wdAmount);
    if (!wdOrderNumber.trim()) {
      showToast('Please enter withdrawal order number');
      return;
    }
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      showToast('Please enter a valid withdrawal amount');
      return;
    }
    if (!wdDate.trim()) {
      showToast('Please select the withdrawal date');
      return;
    }
    if (!wdDay.trim()) {
      showToast('Please select the withdrawal day');
      return;
    }
    if (!wdPdf) {
      showToast('Please upload bank statement PDF file');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.createWorkOrder({
        category: 'withdrawal_problem',
        categoryLabel: 'Withdrawal problem',
        uid: account?.uid || '',
        phone: account?.phone || '',
        orderNumber: wdOrderNumber.trim(),
        amount: parsedAmt,
        dateStr: wdDate.trim(),
        dayStr: wdDay.trim(),
        formEntries: [
          `Order Number: ${wdOrderNumber.trim()}`,
          `Withdrawal Amount: ₹${parsedAmt.toFixed(2)}`,
          `Date: ${wdDate.trim()}`,
          `Day: ${wdDay.trim()}`,
        ],
        attachmentUrls: [`Bank Statement PDF|${wdPdf.fileName}|${wdPdf.url}`],
      });
      setWdOrderNumber('');
      setWdAmount('');
      setWdDate('');
      setWdDay('');
      setWdPdf(null);
      setSubmittedSuccessOrder(res.workOrder);
      showToast('Withdrawal problem submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitIfscModification = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBankNo = ifscBankNum.replace(/\D/g, '');
    const cleanIfsc = ifscCode.trim().toUpperCase();
    if (cleanBankNo.length < 8) {
      showToast('Please enter a valid Bank Card Number');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      showToast('Please enter a valid 11-character IFSC Code (e.g., SBIN0001234)');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.createWorkOrder({
        category: 'ifsc_modification',
        categoryLabel: 'IFSC Modification',
        uid: account?.uid || '',
        phone: account?.phone || '',
        formEntries: [
          `Bank number: ${cleanBankNo}`,
          `Correct IFSC Code: ${cleanIfsc}`,
        ],
        attachmentUrls: [],
      });
      setIfscBankNum('');
      setIfscCode('');
      setSubmittedSuccessOrder(res.workOrder);
      showToast('IFSC modification request submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwMode === 'direct' && account) {
      if (!oldPw.trim() || newPw.trim().length < 4 || newPw !== confirmPw) {
        showToast('Please fill old password and matching new password (min 4 chars)');
        return;
      }
      setGlobalLoading(true);
      try {
        const res = await api.changePassword({
          oldPassword: oldPw,
          newPassword: newPw,
          confirmPassword: confirmPw,
        });
        setOldPw('');
        setNewPw('');
        setConfirmPw('');
        showToast(res.message || 'Login password changed successfully');
        setView('menu');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to change password');
      } finally {
        setGlobalLoading(false);
      }
      return;
    }

    const cleanPhone = pwWoPhone.replace(/\D/g, '');
    const cleanUid = pwWoUid.replace(/\D/g, '');
    if (cleanPhone.length < 5) {
      showToast('Please enter your registered phone number');
      return;
    }
    if (!pwWoIdPhoto) {
      showToast('Please upload your Identity Card photo');
      return;
    }

    setGlobalLoading(true);
    try {
      const attachments = [`Identity Card|${pwWoIdPhoto.fileName}|${pwWoIdPhoto.url}`];
      if (pwWoReceiptPhoto) {
        attachments.push(`Latest Deposit Receipt|${pwWoReceiptPhoto.fileName}|${pwWoReceiptPhoto.url}`);
      }
      const res = await api.createWorkOrder({
        category: 'change_login_password',
        categoryLabel: 'Change Login Password',
        phone: cleanPhone,
        uid: cleanUid,
        formEntries: [
          `Registered Phone: ${cleanPhone}`,
          `Player UID: ${cleanUid || 'Not provided'}`,
        ],
        attachmentUrls: attachments,
      });
      setPwWoIdPhoto(null);
      setPwWoReceiptPhoto(null);
      setSubmittedSuccessOrder(res.workOrder);
      showToast('Password reset work order submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitChangeBankName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBankNo = cbnBankNumber.replace(/\D/g, '');
    if (cleanBankNo.length < 8) {
      showToast('Please enter your Bank Card Number');
      return;
    }
    if (!cbnBankName.trim()) {
      showToast('Please select a correct bank card name');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.createWorkOrder({
        category: 'change_bank_name',
        categoryLabel: 'Change bank name',
        uid: account?.uid || '',
        phone: account?.phone || '',
        formEntries: [
          `Bank number: ${cleanBankNo}`,
          `Correct bank name: ${cbnBankName.trim()}`,
        ],
        attachmentUrls: [],
      });
      setCbnBankNumber('');
      setCbnBankName('');
      setSubmittedSuccessOrder(res.workOrder);
      showToast('Change bank name request submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitModifyBankInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mbiCategory) {
      showToast('Please select modification category');
      return;
    }
    if (
      !mbiOldBankName.trim() ||
      !mbiOldBeneficiary.trim() ||
      !mbiOldAccountNo.trim() ||
      !mbiOldIfsc.trim() ||
      !mbiNewBankName.trim() ||
      !mbiNewBeneficiary.trim() ||
      !mbiNewAccountNo.trim() ||
      !mbiNewIfsc.trim()
    ) {
      showToast('Please complete all required OLD and NEW bank fields');
      return;
    }
    if (!mbiIdCardPdf) {
      showToast('Please upload Identity Card (PDF)');
      return;
    }
    if (!mbiOldPassbook) {
      showToast('Please upload OLD Passbook/Digital Banking photo');
      return;
    }
    if (!mbiReceipt1) {
      showToast('Please upload Latest Deposit Receipt Proof 1');
      return;
    }
    if (!mbiVideo) {
      showToast('Please upload the required verification video');
      return;
    }

    setGlobalLoading(true);
    try {
      const attachments: string[] = [
        `Identity Card (PDF)|${mbiIdCardPdf.fileName}|${mbiIdCardPdf.url}`,
        `OLD Passbook/Digital Banking|${mbiOldPassbook.fileName}|${mbiOldPassbook.url}`,
        `Latest Deposit Receipt Proof 1|${mbiReceipt1.fileName}|${mbiReceipt1.url}`,
        `Verification Video|${mbiVideo.fileName}|${mbiVideo.url}`,
      ];
      if (mbiNewIdPhoto) {
        attachments.push(`NEW Identity Card|${mbiNewIdPhoto.fileName}|${mbiNewIdPhoto.url}`);
      }
      if (mbiNewPassbook) {
        attachments.push(`NEW Passbook/Digital Banking|${mbiNewPassbook.fileName}|${mbiNewPassbook.url}`);
      }
      if (mbiReceipt2) {
        attachments.push(`Latest Deposit Receipt Proof 2|${mbiReceipt2.fileName}|${mbiReceipt2.url}`);
      }
      if (mbiExtraPdf) {
        attachments.push(`PDF File|${mbiExtraPdf.fileName}|${mbiExtraPdf.url}`);
      }

      const res = await api.createWorkOrder({
        category: 'modify_bank_info',
        categoryLabel: 'Modify Bank Information',
        uid: account?.uid || '',
        phone: account?.phone || '',
        formEntries: [
          `Select modification: ${mbiCategory}`,
          `OLD Bank Name: ${mbiOldBankName.trim()}`,
          `OLD Beneficiary Name: ${mbiOldBeneficiary.trim()}`,
          `OLD Account No: ${mbiOldAccountNo.trim()}`,
          `OLD IFSC Code: ${mbiOldIfsc.trim().toUpperCase()}`,
          `NEW Bank Name: ${mbiNewBankName.trim()}`,
          `NEW Beneficiary Name: ${mbiNewBeneficiary.trim()}`,
          `NEW Account No: ${mbiNewAccountNo.trim()}`,
          `NEW IFSC Code: ${mbiNewIfsc.trim().toUpperCase()}`,
        ],
        attachmentUrls: attachments,
      });

      setSubmittedSuccessOrder(res.workOrder);
      showToast('Modify Bank Information submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSubmitModifyUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiOldId.trim() || !upiOldName.trim() || !upiNewId.trim() || !upiNewName.trim()) {
      showToast('Please enter all required Old and New UPI details');
      return;
    }
    if (!upiOldScreenshot || !upiNewScreenshot || !upiIdCard || !upiPassbook) {
      showToast('Please upload all required screenshots, identity card, and passbook');
      return;
    }
    if (!upiVideo) {
      showToast('Please upload the required verification video');
      return;
    }
    if (!upiReceipt1) {
      showToast('Please upload Latest Deposit Receipt 1');
      return;
    }

    setGlobalLoading(true);
    try {
      const attachments: string[] = [
        `Old UPI ID Screenshot|${upiOldScreenshot.fileName}|${upiOldScreenshot.url}`,
        `New UPI ID Screenshot|${upiNewScreenshot.fileName}|${upiNewScreenshot.url}`,
        `Identity card|${upiIdCard.fileName}|${upiIdCard.url}`,
        `Passbook / Digital Banking|${upiPassbook.fileName}|${upiPassbook.url}`,
        `Verification Video|${upiVideo.fileName}|${upiVideo.url}`,
        `Latest Deposit Receipt 1|${upiReceipt1.fileName}|${upiReceipt1.url}`,
      ];
      if (upiReceipt2) {
        attachments.push(`Latest Deposit Receipt 2|${upiReceipt2.fileName}|${upiReceipt2.url}`);
      }

      const res = await api.createWorkOrder({
        category: 'modify_upi',
        categoryLabel: 'Modify UPI',
        uid: account?.uid || '',
        phone: account?.phone || '',
        formEntries: [
          `Old UPI ID: ${upiOldId.trim()}`,
          `Old UPI Name: ${upiOldName.trim()}`,
          `New UPI ID: ${upiNewId.trim()}`,
          `New UPI Name: ${upiNewName.trim()}`,
        ],
        attachmentUrls: attachments,
      });

      setSubmittedSuccessOrder(res.workOrder);
      showToast('Modify UPI request submitted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setGlobalLoading(false);
    }
  };

  // =========================================================================
  // SUB-VIEW: ONLINE SERVICE (UID PROMPT -> LIVE CHAT)
  // =========================================================================
  if (view === 'online_service') {
    return (
      <OnlineServiceChatPage
        account={account}
        onBack={() => setView('menu')}
        setGlobalLoading={setGlobalLoading}
        showToast={showToast}
      />
    );
  }

  if (view === 'customer_service_247') {
    return (
      <AiSupportChatPage
        account={account}
        onBack={() => setView('menu')}
        showToast={showToast}
      />
    );
  }

  // Reusable Light Workorder Header
  const renderSubHeader = (
    title: string,
    onBackClick: () => void,
    helpInfo?: { title: string; body: string }
  ) => (
    <header className="sticky top-0 z-30 bg-[#fff4ef] border-b border-[#ffd8c9] h-[48px] px-3 flex items-center justify-center shrink-0">
      <button
        type="button"
        onClick={onBackClick}
        aria-label="Back"
        className="absolute left-2.5 w-9 h-9 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
      >
        <ChevronLeft className="w-5 h-5 stroke-[2]" />
      </button>

      <h1 className="text-[#1f2433] text-[15.5px] font-medium tracking-tight">{title}</h1>

      {helpInfo && (
        <button
          type="button"
          onClick={() => setHelpModalText(helpInfo)}
          aria-label="Help instructions"
          className="absolute right-3 w-9 h-9 flex items-center justify-center active:scale-95 transition-transform focus:outline-none"
        >
          <HelpCircleBlueIcon />
        </button>
      )}
    </header>
  );

  // Filtered bank list for Bank Picker Modal
  const filteredBanks = INDIAN_BANKS.filter((b) =>
    b.toLowerCase().includes(bankSearch.trim().toLowerCase())
  );

  const MENU_ITEMS: {
    key: CsSubView;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { key: 'deposit_not_received', label: 'Deposit Not Received', icon: <CsDepositIcon /> },
    { key: 'withdrawal_problem', label: 'Withdrawal problem', icon: <CsWithdrawalIcon /> },
    { key: 'ifsc_modification', label: 'IFSC Modification', icon: <CsIfscIcon /> },
    { key: 'change_login_password', label: 'Change Login Password', icon: <CsKeyIcon /> },
    { key: 'change_bank_name', label: 'Change bank name', icon: <CsBankGearIcon /> },
    { key: 'modify_bank_info', label: 'Modify Bank Information', icon: <CsBankGearIcon /> },
    { key: 'modify_upi', label: 'Modify UPI', icon: <CsUpiIcon /> },
    { key: 'online_service', label: 'Online service', icon: <CsOnlineServiceIcon /> },
    { key: 'customer_service_247', label: 'Customer service 24/7', icon: <CsAi247Icon /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#fff4ef] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#fff4ef] text-[#1f2433] flex flex-col relative">
        {/* ===================================================================== */}
        {/* MAIN VIEW: SELF SERVICE CENTER (Screenshot_20261120_071857)           */}
        {/* ===================================================================== */}
        {view === 'menu' && (
          <>
            {/* Top Bar: Home icon | Self Service Center | Flag + EN */}
            <header className="sticky top-0 z-30 bg-white border-b border-[#ffd8c9] h-[48px] px-3.5 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-[#1f2433] hover:bg-[#fff4ef] active:scale-95 transition-all focus:outline-none"
              >
                <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
              </button>

              <h1 className="text-[#1f2433] text-[15.5px] font-medium tracking-tight">
                Self Service Center
              </h1>

              <div className="flex items-center gap-1.5 shrink-0">
                <UsFlagCircleIcon />
                <span className="text-[13px] font-medium text-[#1f2433]">EN</span>
              </div>
            </header>

            {/* Top Hero Banner Image */}
            <div className="w-full bg-[#fff0ea] overflow-hidden shrink-0">
              {!bannerError ? (
                <img
                  src={SELF_SERVICE_BANNER_URL}
                  alt="Welcome to the Self Service Customer Service Center"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block select-none"
                  onError={() => setBannerError(true)}
                />
              ) : (
                <div className="w-full h-[118px] px-5 flex items-center justify-between bg-gradient-to-r from-[#fff4ef] via-[#f9593b] to-[#f2492d]">
                  <div className="max-w-[230px]">
                    <p className="text-[#f9593b] text-[17px] font-extrabold leading-[1.25] drop-shadow-sm">
                      Welcome to the Self Service Customer Service Center
                    </p>
                  </div>
                  <div className="w-14 h-14 rounded-full bg-white/85 flex items-center justify-center shadow-md">
                    <CsOnlineServiceIcon />
                  </div>
                </div>
              )}
            </div>

            {/* Self Service Menu List (Exactly up to Modify UPI + Online service) */}
            <div className="px-3 pt-3.5 pb-8 flex-1 flex flex-col">
              <h2 className="text-[#1f2433] text-[14.5px] font-medium mb-2.5 px-0.5">
                Self Service
              </h2>

              <div className="rounded-[10px] bg-white shadow-[0_2px_12px_rgba(31,45,86,0.04)] border border-[#ffd8c9] divide-y divide-[#ffd8c9] overflow-hidden">
                {MENU_ITEMS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setView(item.key)}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between hover:bg-[#fff4ef] active:bg-[#fff4ef] transition-colors text-left focus:outline-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0">{item.icon}</span>
                      <span className="text-[#1f2433] text-[14px] font-normal truncate">
                        {item.label}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#6d7485] shrink-0" />
                  </button>
                ))}
              </div>

              {/* Kind tips (Exact copy from screenshot) */}
              <div className="mt-5 px-0.5">
                <h3 className="text-[#1f2433] text-[14px] font-medium mb-2">Kind tips</h3>
                <div className="flex flex-col gap-1.5 text-[12px] text-[#666d80] leading-[1.5]">
                  <p>
                    1. Please select the corresponding question and submit it for review. After
                    successful submission, the customer service specialist will handle it for you
                    within 10 minutes. Please wait patiently.
                  </p>
                  <p>
                    2. 15 minutes after submitting for review, you can use [Progress Query] to view
                    the review results of the work order you submitted.
                  </p>
                </div>
              </div>

              {/* Progress Query Primary Pill Button */}
              <button
                type="button"
                onClick={() => setView('progress_query')}
                className="mt-6 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Progress Query
              </button>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 1A: DEPOSIT NOT RECEIVED (Pending Deposit History List)      */}
        {/* ===================================================================== */}
        {view === 'deposit_not_received' && (
          <>
            {renderSubHeader('Deposit Not Received', () => setView('menu'), {
              title: 'Deposit Not Received Guide',
              body: 'Select your pending deposit order below and tap "Submit Receipt" to upload your UTR number and payment receipt screenshot for fast verification.',
            })}

            <div className="p-3.5 flex-1 flex flex-col gap-3 pb-10">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-[14px] font-medium text-[#1f2433]">
                  Pending Deposit Orders
                </h2>
                <span className="text-[12px] text-[#6b7280] tabular-nums">
                  {pendingDeposits.length} Pending
                </span>
              </div>

              {pendingDeposits.length > 0 ? (
                <div className="flex flex-col gap-3.5">
                  {pendingDeposits.map((item) => (
                    <div
                      key={item.orderNumber}
                      className="rounded-[12px] bg-white border border-[#f2e8e3] text-[#1f2433] p-3.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                        <span className="px-3.5 py-1 rounded-[6px] bg-[#18b660] text-white text-[12px] font-semibold leading-tight">
                          Deposit
                        </span>
                        <span className="text-[#f59f2a] text-[13px] font-semibold">
                          Pending
                        </span>
                      </div>

                      <div className="pt-2.5 flex flex-col gap-2 text-[12.5px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#6d7485]">Order amount</span>
                          <span className="text-[#f59f2a] font-bold text-[14px] tabular-nums">
                            ₹{item.amount.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#6d7485]">Type</span>
                          <span className="text-[#1f2433] font-medium">{item.channelDisplay}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#6d7485]">Time</span>
                          <span className="text-[#5b6274] tabular-nums">{item.createdAt}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#6d7485] shrink-0">Order number</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.orderNumber)}
                            className="inline-flex items-center gap-1.5 text-[#f9593b] hover:opacity-80 truncate focus:outline-none"
                          >
                            <span className="truncate tabular-nums">{item.orderNumber}</span>
                            <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                          </button>
                        </div>
                      </div>

                      {/* Submit Receipt CTA directly underneath pending deposit */}
                      <button
                        type="button"
                        onClick={() => openReceiptFormForDeposit(item)}
                        className="mt-3.5 w-full h-[40px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] hover:opacity-95 active:scale-[0.99] text-white text-[13.5px] font-semibold shadow-md transition-all focus:outline-none"
                      >
                        Submit Receipt
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                depositsLoaded && (
                  <div className="rounded-[12px] bg-white border border-[#ffd8c9] p-6 text-center shadow-sm mt-2">
                    <div className="w-12 h-12 rounded-full bg-[#fff4ef] text-[#f9593b] mx-auto flex items-center justify-center mb-3">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-[14px] font-medium text-[#1f2433]">
                      No Pending Deposit Orders Found
                    </p>
                    <p className="text-[12px] text-[#7c8496] mt-1 leading-relaxed">
                      If you already transferred funds and have your Order Number and UTR, you can
                      still submit your payment receipt below.
                    </p>
                    <button
                      type="button"
                      onClick={() => openReceiptFormForDeposit()}
                      className="mt-4 w-full h-[42px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] text-white text-[13.5px] font-medium active:scale-[0.99] transition-all focus:outline-none"
                    >
                      Submit Receipt
                    </button>
                  </div>
                )
              )}
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 1B: SUBMIT RECEIPT FORM (Order No, Time, UTR, Receipt Image) */}
        {/* ===================================================================== */}
        {view === 'submit_receipt' && (
          <>
            {renderSubHeader('Submit Receipt', () => setView('deposit_not_received'), {
              title: 'Receipt Verification',
              body: 'Enter the exact 12-digit UTR number from your UPI/banking app along with the Order Number, Deposit Time, and a clear payment screenshot.',
            })}

            <form
              onSubmit={handleSubmitDepositReceipt}
              className="p-4 flex-1 flex flex-col gap-4 pb-10"
            >
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Order Number<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={rcOrderNumber}
                  onChange={(e) => setRcOrderNumber(e.target.value)}
                  placeholder="Please enter deposit order number"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Order Amount (₹)<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={rcAmount}
                  onChange={(e) => setRcAmount(e.target.value)}
                  placeholder="Please enter deposit amount"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Deposit Time<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={rcTime}
                  onChange={(e) => setRcTime(e.target.value)}
                  placeholder="YYYY-MM-DD HH:mm:ss"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  UTR Number<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={rcUtr}
                  onChange={(e) => setRcUtr(e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 32))}
                  placeholder="Please enter 12-digit UTR / Ref number"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <UploadTile
                label="Payment Receipt Image"
                required
                kind="photo"
                helperText="Upload a clear screenshot showing the UTR number, amount, and transfer time."
                value={rcPhoto}
                onUploaded={setRcPhoto}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 2: WITHDRAWAL PROBLEM (PDF, Order Number, Amount, Date, Day) */}
        {/* ===================================================================== */}
        {view === 'withdrawal_problem' && (
          <>
            {renderSubHeader('Withdrawal problem', () => setView('menu'), {
              title: 'Withdrawal Problem Instructions',
              body: 'Provide your Withdrawal Order Number, Amount, Date, Day, and attach your official Bank Statement PDF (up to 50MB) so our finance team can verify your payout.',
            })}

            <form
              onSubmit={handleSubmitWithdrawalProblem}
              className="p-4 flex-1 flex flex-col gap-4 pb-10"
            >
              {recentWithdrawals.length > 0 && (
                <div className="rounded-[10px] bg-white border border-[#ffd8c9] p-3 shadow-sm">
                  <div className="text-[12px] font-medium text-[#5c6475] mb-2">
                    Tap a recent withdrawal to auto-fill:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {recentWithdrawals.map((w) => {
                      const dOnly = w.createdAt.slice(0, 10);
                      return (
                        <button
                          key={w.orderNumber}
                          type="button"
                          onClick={() => {
                            setWdOrderNumber(w.orderNumber);
                            setWdAmount(String(w.amount));
                            setWdDate(dOnly);
                            setWdDay(getWeekdayFromDateString(dOnly));
                          }}
                          className="w-full rounded-[8px] bg-[#fff4ef] hover:bg-[#fff4ef] border border-[#ffd8c9] px-3 py-2 flex items-center justify-between text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold text-[#1f2433] truncate tabular-nums">
                              {w.orderNumber}
                            </div>
                            <div className="text-[11px] text-[#7c8496] tabular-nums">
                              {w.createdAt} · {w.status}
                            </div>
                          </div>
                          <span className="text-[13px] font-bold text-[#f9593b] shrink-0 ml-2 tabular-nums">
                            ₹{w.amount.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Order Number<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={wdOrderNumber}
                  onChange={(e) => setWdOrderNumber(e.target.value)}
                  placeholder="Please enter your Withdrawal Order Number"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Amount<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={wdAmount}
                  onChange={(e) => setWdAmount(e.target.value)}
                  placeholder="Please enter withdrawal amount (₹)"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Date<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="date"
                  value={wdDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWdDate(val);
                    const computedDay = getWeekdayFromDateString(val);
                    if (computedDay) setWdDay(computedDay);
                  }}
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Day<span className="text-[#ef4444]">*</span>
                </label>
                <select
                  value={wdDay}
                  onChange={(e) => setWdDay(e.target.value)}
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                >
                  <option value="">Please select day</option>
                  {WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <UploadTile
                label="Bank Statement PDF"
                required
                kind="pdf"
                helperText="Only PDF files are supported, and the size cannot exceed 50MB."
                value={wdPdf}
                onUploaded={setWdPdf}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 3: IFSC MODIFICATION (Screenshot_20261120_071924)            */}
        {/* ===================================================================== */}
        {view === 'ifsc_modification' && (
          <>
            {renderSubHeader('IFSC Modification', () => setView('menu'), {
              title: 'IFSC Modification Help',
              body: 'Enter your bound Bank Card Number and the correct 11-character IFSC Code (e.g., SBIN0001234). Customer service will review and update your IFSC within 10 minutes.',
            })}

            <form
              onSubmit={handleSubmitIfscModification}
              className="p-4 flex-1 flex flex-col gap-5"
            >
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-2">
                  Bank number<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ifscBankNum}
                  onChange={(e) => setIfscBankNum(e.target.value.replace(/\D/g, '').slice(0, 20))}
                  placeholder="Please enter your Bank Card Number"
                  className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_3px_12px_rgba(24,39,75,0.06)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-2">
                  Correct IFSC Code<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase().slice(0, 11))}
                  placeholder="Please enter IFSC"
                  className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_3px_12px_rgba(24,39,75,0.06)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none uppercase"
                />
              </div>

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 4: CHANGE LOGIN PASSWORD                                     */}
        {/* ===================================================================== */}
        {view === 'change_login_password' && (
          <>
            {renderSubHeader('Change Login Password', () => setView('menu'), {
              title: 'Password Assistance',
              body: 'If you know your current login password, update it immediately. If you forgot your password, submit a verification work order with your phone number and Identity Card.',
            })}

            <div className="p-4 flex-1 flex flex-col gap-4 pb-10">
              {account && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-white border border-[#ffd8c9] shadow-sm">
                  <button
                    type="button"
                    onClick={() => setPwMode('direct')}
                    className={`h-[36px] rounded-[8px] text-[13px] font-medium transition-colors ${
                      pwMode === 'direct'
                        ? 'bg-[#f9593b] text-white'
                        : 'text-[#5b6273] hover:text-[#1f2433]'
                    }`}
                  >
                    Direct Change
                  </button>
                  <button
                    type="button"
                    onClick={() => setPwMode('workorder')}
                    className={`h-[36px] rounded-[8px] text-[13px] font-medium transition-colors ${
                      pwMode === 'workorder'
                        ? 'bg-[#f9593b] text-white'
                        : 'text-[#5b6273] hover:text-[#1f2433]'
                    }`}
                  >
                    Forgot Password
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmitChangePassword} className="flex flex-col gap-4">
                {pwMode === 'direct' && account ? (
                  <>
                    <div>
                      <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                        Old Login Password<span className="text-[#ef4444]">*</span>
                      </label>
                      <input
                        type="password"
                        value={oldPw}
                        onChange={(e) => setOldPw(e.target.value)}
                        placeholder="Please enter current login password"
                        className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                        New Login Password<span className="text-[#ef4444]">*</span>
                      </label>
                      <input
                        type="password"
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder="Please enter new password (min 4 chars)"
                        className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                        Confirm New Password<span className="text-[#ef4444]">*</span>
                      </label>
                      <input
                        type="password"
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder="Please re-enter new password"
                        className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                        Registered Phone Number<span className="text-[#ef4444]">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={pwWoPhone}
                        onChange={(e) => setPwWoPhone(e.target.value.replace(/\D/g, '').slice(0, 15))}
                        placeholder="Please enter your phone number"
                        className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                        Player UID
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={pwWoUid}
                        onChange={(e) => setPwWoUid(e.target.value.replace(/\D/g, '').slice(0, 12))}
                        placeholder="Please enter your UID"
                        className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                      />
                    </div>
                    <UploadTile
                      label="Identity Card"
                      required
                      kind="photo"
                      value={pwWoIdPhoto}
                      onUploaded={setPwWoIdPhoto}
                      setGlobalLoading={setGlobalLoading}
                      showToast={showToast}
                    />
                    <UploadTile
                      label="Latest Deposit Receipt"
                      kind="photo"
                      value={pwWoReceiptPhoto}
                      onUploaded={setPwWoReceiptPhoto}
                      setGlobalLoading={setGlobalLoading}
                      showToast={showToast}
                    />
                  </>
                )}

                <button
                  type="submit"
                  className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
                >
                  Confirm
                </button>
              </form>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 5: CHANGE BANK NAME (Screenshot_20261120_071954)             */}
        {/* ===================================================================== */}
        {view === 'change_bank_name' && (
          <>
            {renderSubHeader('Change bank name', () => setView('menu'), {
              title: 'Change Bank Name Guide',
              body: 'Enter your bound Bank Card Number and select the correct Bank Name from the list.',
            })}

            <form
              onSubmit={handleSubmitChangeBankName}
              className="p-4 flex-1 flex flex-col gap-5"
            >
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-2">
                  Bank number<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cbnBankNumber}
                  onChange={(e) => setCbnBankNumber(e.target.value.replace(/\D/g, '').slice(0, 20))}
                  placeholder="Please enter your Bank Card Number"
                  className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_3px_12px_rgba(24,39,75,0.06)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-2">
                  Correct bank name<span className="text-[#ef4444]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setBankSearch('');
                    setBankPickerTarget('change_bank');
                  }}
                  className="w-full h-[46px] rounded-[8px] bg-white px-3.5 text-[13.5px] shadow-[0_3px_12px_rgba(24,39,75,0.06)] border border-[#ffd8c9] flex items-center justify-between text-left focus:outline-none"
                >
                  <span className={cbnBankName ? 'text-[#1f2433]' : 'text-[#4a5163]'}>
                    {cbnBankName || 'Please select a bank card name'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6d7485] shrink-0" />
                </button>
              </div>

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 6: MODIFY BANK INFORMATION (Screenshots 072006 & 072011)     */}
        {/* ===================================================================== */}
        {view === 'modify_bank_info' && (
          <>
            {renderSubHeader('Modify Bank Information', () => setView('menu'), {
              title: 'Modify Bank Information Guide',
              body: 'Fill in both your OLD and NEW bank details accurately, upload your Identity Card (PDF), passbook screenshots, deposit receipt proof, and the verification video holding your documents with today’s date.',
            })}

            <form
              onSubmit={handleSubmitModifyBankInfo}
              className="p-4 flex-1 flex flex-col gap-4 pb-10"
            >
              {/* 1. Select modification:* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Select modification:<span className="text-[#ef4444]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowModCategoryPicker(true)}
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] flex items-center justify-between text-left focus:outline-none"
                >
                  <span className={mbiCategory ? 'text-[#1f2433]' : 'text-[#4a5163]'}>
                    {mbiCategory || 'Category Selection'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6d7485] shrink-0" />
                </button>
              </div>

              {/* 2. OLD Bank Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  OLD Bank Name<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={mbiOldBankName}
                  onChange={(e) => setMbiOldBankName(e.target.value)}
                  placeholder="Please enter your Bank Card Name"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 3. OLD Beneficiary Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  OLD Beneficiary Name<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={mbiOldBeneficiary}
                  onChange={(e) => setMbiOldBeneficiary(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 4. OLD Account No* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  OLD Account No<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={mbiOldAccountNo}
                  onChange={(e) => setMbiOldAccountNo(e.target.value.replace(/\D/g, '').slice(0, 22))}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 5. OLD IFSC Code* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  OLD IFSC Code<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={mbiOldIfsc}
                  onChange={(e) => setMbiOldIfsc(e.target.value.toUpperCase().slice(0, 11))}
                  placeholder="Please enter IFSC"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none uppercase"
                />
              </div>

              {/* 6. NEW Bank Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  NEW Bank Name<span className="text-[#ef4444]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setBankSearch('');
                    setBankPickerTarget('modify_new_bank');
                  }}
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] flex items-center justify-between text-left focus:outline-none"
                >
                  <span className={mbiNewBankName ? 'text-[#1f2433]' : 'text-[#4a5163]'}>
                    {mbiNewBankName || 'Please select a bank card name'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6d7485] shrink-0" />
                </button>
              </div>

              {/* 7. NEW Beneficiary Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  NEW Beneficiary Name<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={mbiNewBeneficiary}
                  onChange={(e) => setMbiNewBeneficiary(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 8. NEW Account No* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  NEW Account No<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={mbiNewAccountNo}
                  onChange={(e) => setMbiNewAccountNo(e.target.value.replace(/\D/g, '').slice(0, 22))}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 9. NEW IFSC Code* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  NEW IFSC Code<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={mbiNewIfsc}
                  onChange={(e) => setMbiNewIfsc(e.target.value.toUpperCase().slice(0, 11))}
                  placeholder="Please enter IFSC"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none uppercase"
                />
              </div>

              {/* 10. Identity Card* (PDF) */}
              <UploadTile
                label="Identity Card"
                required
                kind="pdf"
                helperText="Only PDF files are supported, and the size cannot exceed 50MB."
                value={mbiIdCardPdf}
                onUploaded={setMbiIdCardPdf}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 11. NEW Identity Card *for change bank with different beneficiary name* */}
              <UploadTile
                label="NEW Identity Card *for change bank with different beneficiary name*"
                kind="photo"
                value={mbiNewIdPhoto}
                onUploaded={setMbiNewIdPhoto}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 12. OLD Passbook/Digital Banking* */}
              <UploadTile
                label="OLD Passbook/Digital Banking"
                required
                kind="photo"
                value={mbiOldPassbook}
                onUploaded={setMbiOldPassbook}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 13. NEW Passbook/Digital Banking */}
              <UploadTile
                label="NEW Passbook/Digital Banking"
                kind="photo"
                value={mbiNewPassbook}
                onUploaded={setMbiNewPassbook}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 14. Latest Deposit Receipt Proof 1* */}
              <UploadTile
                label="Latest Deposit Receipt Proof 1"
                required
                kind="photo"
                value={mbiReceipt1}
                onUploaded={setMbiReceipt1}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 15. Latest Deposit Receipt Proof 2 */}
              <UploadTile
                label="Latest Deposit Receipt Proof 2"
                kind="photo"
                value={mbiReceipt2}
                onUploaded={setMbiReceipt2}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 16. PDF File */}
              <UploadTile
                label="PDF File"
                kind="pdf"
                helperText="Only PDF files are supported, and the size cannot exceed 50MB."
                value={mbiExtraPdf}
                onUploaded={setMbiExtraPdf}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 17. Video holding: Identity Card, Passbook, Piece of paper with today's date written on it* */}
              <UploadTile
                label="Video holding: Identity Card, Passbook, Piece of paper with today's date written on it"
                required
                kind="video"
                helperText="Only MP4/MOV/AVI/MKV/WMV formats are supported, and the file size cannot exceed 50MB"
                value={mbiVideo}
                onUploaded={setMbiVideo}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 7: MODIFY UPI (Screenshots 072020 & 072025)                  */}
        {/* ===================================================================== */}
        {view === 'modify_upi' && (
          <>
            {renderSubHeader('Modify UPI', () => setView('menu'))}

            <form
              onSubmit={handleSubmitModifyUpi}
              className="p-4 flex-1 flex flex-col gap-4 pb-10"
            >
              {/* 1. Old UPI ID* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Old UPI ID<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={upiOldId}
                  onChange={(e) => setUpiOldId(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 2. Old UPI Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  Old UPI Name<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={upiOldName}
                  onChange={(e) => setUpiOldName(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 3. New UPI ID* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  New UPI ID<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={upiNewId}
                  onChange={(e) => setUpiNewId(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 4. New UPI Name* */}
              <div>
                <label className="block text-[13.5px] text-[#1f2433] mb-1.5">
                  New UPI Name<span className="text-[#ef4444]">*</span>
                </label>
                <input
                  type="text"
                  value={upiNewName}
                  onChange={(e) => setUpiNewName(e.target.value)}
                  placeholder="Please enter content"
                  className="w-full h-[44px] rounded-[8px] bg-white px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] shadow-[0_2px_10px_rgba(24,39,75,0.05)] border border-[#ffd8c9] focus:border-[#f9593b] focus:outline-none"
                />
              </div>

              {/* 5. Old UPI ID Screenshot* */}
              <UploadTile
                label="Old UPI ID Screenshot"
                required
                kind="photo"
                value={upiOldScreenshot}
                onUploaded={setUpiOldScreenshot}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 6. New UPI ID Screenshot* */}
              <UploadTile
                label="New UPI ID Screenshot"
                required
                kind="photo"
                value={upiNewScreenshot}
                onUploaded={setUpiNewScreenshot}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 7. Identity card* */}
              <UploadTile
                label="Identity card"
                required
                kind="photo"
                value={upiIdCard}
                onUploaded={setUpiIdCard}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 8. Passbook / Digital Banking* */}
              <UploadTile
                label="Passbook / Digital Banking"
                required
                kind="photo"
                value={upiPassbook}
                onUploaded={setUpiPassbook}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 9. Video holding: Identity Card, Passbook, OLD UPI ID and Piece of paper with today's date written on it* */}
              <UploadTile
                label="Video holding: Identity Card, Passbook, OLD UPI ID and Piece of paper with today's date written on it"
                required
                kind="video"
                helperText="Only MP4/MOV/AVI/MKV/WMV formats are supported, and the file size cannot exceed 50MB"
                value={upiVideo}
                onUploaded={setUpiVideo}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 10. Latest Deposit Receipt 1* */}
              <UploadTile
                label="Latest Deposit Receipt 1"
                required
                kind="photo"
                value={upiReceipt1}
                onUploaded={setUpiReceipt1}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              {/* 11. Latest Deposit Receipt 2 */}
              <UploadTile
                label="Latest Deposit Receipt 2"
                kind="photo"
                value={upiReceipt2}
                onUploaded={setUpiReceipt2}
                setGlobalLoading={setGlobalLoading}
                showToast={showToast}
              />

              <button
                type="submit"
                className="mt-4 w-full h-[44px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-[0.99] text-white text-[14.5px] font-medium shadow-[0_6px_16px_rgba(249,89,59,0.28)] transition-all focus:outline-none"
              >
                Confirm
              </button>
            </form>
          </>
        )}

        {/* ===================================================================== */}
        {/* SUB-VIEW 8: PROGRESS QUERY (Live Work Order Status Tracking)          */}
        {/* ===================================================================== */}
        {view === 'progress_query' && (
          <>
            {renderSubHeader('Progress Query', () => setView('menu'))}

            <div className="p-3.5 flex-1 flex flex-col gap-3 pb-10">
              {/* Search by Work Order ID */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadWorkOrders(lookupOrderId.trim() || undefined);
                }}
                className="flex items-center gap-2"
              >
                <div className="flex-1 h-[42px] rounded-full bg-white border border-[#ffd8c9] px-3.5 flex items-center gap-2 shadow-sm">
                  <Search className="w-4 h-4 text-[#6d7485] shrink-0" />
                  <input
                    type="text"
                    value={lookupOrderId}
                    onChange={(e) => setLookupOrderId(e.target.value)}
                    placeholder="Search by Work Order ID (optional)"
                    className="flex-1 bg-transparent text-[13px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-[42px] px-4 rounded-full bg-[#f9593b] text-white text-[13px] font-medium shrink-0 active:scale-95 transition-transform"
                >
                  Query
                </button>
              </form>

              {workOrders.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {workOrders.map((wo) => {
                    const statusStyle =
                      wo.status === 'Resolved'
                        ? 'text-[#16a34a] bg-[#ecfdf3]'
                        : wo.status === 'Rejected'
                        ? 'text-[#dc2626] bg-[#fef2f2]'
                        : wo.status === 'Processing'
                        ? 'text-[#f9593b] bg-[#fff4ef]'
                        : 'text-[#d97706] bg-[#fffbeb]';

                    return (
                      <div
                        key={wo.id}
                        className="rounded-[12px] bg-white border border-[#ffd8c9] p-3.5 shadow-[0_2px_10px_rgba(24,39,75,0.04)]"
                      >
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ffd8c9]">
                          <span className="text-[14px] font-semibold text-[#1f2433]">
                            {wo.categoryLabel}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${statusStyle}`}
                          >
                            {wo.status}
                          </span>
                        </div>

                        <div className="pt-2.5 flex flex-col gap-1.5 text-[12.5px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7c8496]">Work Order ID</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(wo.id)}
                              className="inline-flex items-center gap-1 text-[#1f2433] font-medium truncate"
                            >
                              <span className="truncate tabular-nums">{wo.id}</span>
                              <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-[#7c8496]">Submitted</span>
                            <span className="text-[#1f2433] tabular-nums">{wo.createdAt}</span>
                          </div>

                          {wo.formEntries.map((entry, idx) => {
                            const sepIdx = entry.indexOf(':');
                            const k = sepIdx > 0 ? entry.slice(0, sepIdx) : 'Detail';
                            const v = sepIdx > 0 ? entry.slice(sepIdx + 1).trim() : entry;
                            return (
                              <div key={idx} className="flex items-center justify-between gap-3">
                                <span className="text-[#7c8496] shrink-0">{k}</span>
                                <span className="text-[#1f2433] text-right truncate">{v}</span>
                              </div>
                            );
                          })}

                          {wo.attachmentUrls.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-[#ffd8c9] flex flex-wrap gap-1.5">
                              {wo.attachmentUrls.map((att, idx) => {
                                const [attLabel, , attUrl] = att.split('|');
                                if (!attUrl) return null;
                                return (
                                  <a
                                    key={idx}
                                    href={attUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#fff4ef] text-[#f9593b] text-[11.5px] font-medium hover:bg-[#fff4ef]"
                                  >
                                    <span>{attLabel || 'Attachment'}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                );
                              })}
                            </div>
                          )}

                          {wo.adminRemark && (
                            <div className="mt-2 rounded-[8px] bg-[#fff4ef] p-2.5 text-[12px] text-[#1f2433]">
                              <span className="font-semibold text-[#f9593b]">Support Reply: </span>
                              {wo.adminRemark}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                progressLoaded && (
                  <div className="rounded-[12px] bg-white border border-[#ffd8c9] p-8 text-center shadow-sm mt-2">
                    <div className="w-12 h-12 rounded-full bg-[#fff4ef] text-[#f9593b] mx-auto flex items-center justify-center mb-3">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-[14px] font-medium text-[#1f2433]">No Work Orders Yet</p>
                    <p className="text-[12px] text-[#7c8496] mt-1">
                      Submitted Self Service requests will appear here with their live review status.
                    </p>
                  </div>
                )
              )}
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* MODAL: BANK PICKER BOTTOM SHEET                                       */}
        {/* ===================================================================== */}
        {bankPickerTarget && (
          <div
            onClick={() => setBankPickerTarget(null)}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center animate-backdrop-fade"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] max-h-[72vh] rounded-t-[18px] bg-white text-[#1f2433] flex flex-col shadow-2xl"
            >
              <div className="px-4 py-3.5 border-b border-[#ffd8c9] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Select Bank Name</h3>
                <button
                  type="button"
                  onClick={() => setBankPickerTarget(null)}
                  className="p-1 text-[#7c8496] hover:text-[#1f2433]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-3 border-b border-[#ffd8c9]">
                <div className="h-[38px] rounded-[8px] bg-[#fff4ef] px-3 flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#6d7485]" />
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Search bank name..."
                    className="flex-1 bg-transparent text-[13px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#ffd8c9]">
                {filteredBanks.map((bank) => {
                  const selected =
                    (bankPickerTarget === 'change_bank' && cbnBankName === bank) ||
                    (bankPickerTarget === 'modify_new_bank' && mbiNewBankName === bank);
                  return (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => {
                        if (bankPickerTarget === 'change_bank') {
                          setCbnBankName(bank);
                        } else {
                          setMbiNewBankName(bank);
                        }
                        setBankPickerTarget(null);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#fff4ef]"
                    >
                      <span className="text-[13.5px] text-[#1f2433]">{bank}</span>
                      {selected && <Check className="w-4 h-4 text-[#f9593b]" />}
                    </button>
                  );
                })}
                {filteredBanks.length === 0 && (
                  <div className="py-8 text-center text-[13px] text-[#6d7485]">
                    No matching bank found
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL: MODIFICATION CATEGORY PICKER                                   */}
        {/* ===================================================================== */}
        {showModCategoryPicker && (
          <div
            onClick={() => setShowModCategoryPicker(false)}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center animate-backdrop-fade"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] rounded-t-[18px] bg-white text-[#1f2433] pb-4 shadow-2xl"
            >
              <div className="px-4 py-3.5 border-b border-[#ffd8c9] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Category Selection</h3>
                <button
                  type="button"
                  onClick={() => setShowModCategoryPicker(false)}
                  className="p-1 text-[#7c8496] hover:text-[#1f2433]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="divide-y divide-[#ffd8c9]">
                {MODIFICATION_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setMbiCategory(cat);
                      setShowModCategoryPicker(false);
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fff4ef]"
                  >
                    <span className="text-[13.5px] text-[#1f2433]">{cat}</span>
                    {mbiCategory === cat && <Check className="w-4 h-4 text-[#f9593b]" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL: HELP INSTRUCTIONS (?)                                          */}
        {/* ===================================================================== */}
        {helpModalText && (
          <div
            onClick={() => setHelpModalText(null)}
            className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-5 animate-backdrop-fade"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] rounded-[14px] bg-white p-5 shadow-2xl animate-modal-pop"
            >
              <h3 className="text-[15.5px] font-semibold text-[#1f2433] mb-2">
                {helpModalText.title}
              </h3>
              <p className="text-[13px] text-[#5b6273] leading-relaxed">{helpModalText.body}</p>
              <button
                type="button"
                onClick={() => setHelpModalText(null)}
                className="mt-4 w-full h-[40px] rounded-full bg-[#f9593b] text-white text-[14px] font-medium"
              >
                Got it
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL: WORK ORDER SUBMITTED CONFIRMATION                              */}
        {/* ===================================================================== */}
        {submittedSuccessOrder && (
          <div
            onClick={() => {
              setSubmittedSuccessOrder(null);
              setView('progress_query');
            }}
            className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-5 animate-backdrop-fade"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] rounded-[16px] bg-white p-5 shadow-2xl animate-modal-pop text-center"
            >
              <div className="w-12 h-12 rounded-full bg-[#ecfdf3] text-[#16a34a] mx-auto flex items-center justify-center mb-3">
                <Check className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h3 className="text-[16px] font-semibold text-[#1f2433]">
                Submitted Successfully
              </h3>
              <p className="text-[12.5px] text-[#666d80] mt-1.5 leading-relaxed">
                Your <strong>{submittedSuccessOrder.categoryLabel}</strong> work order has been
                submitted for review. Our specialist will handle it within 10 minutes.
              </p>

              <div className="mt-3.5 rounded-[8px] bg-[#fff4ef] px-3 py-2 flex items-center justify-between text-[12px]">
                <span className="text-[#6b7280]">Work Order ID</span>
                <button
                  type="button"
                  onClick={() => handleCopy(submittedSuccessOrder.id)}
                  className="inline-flex items-center gap-1 text-[#f9593b] font-semibold"
                >
                  <span className="tabular-nums">{submittedSuccessOrder.id}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedSuccessOrder(null);
                    setView('menu');
                  }}
                  className="flex-1 h-[40px] rounded-full border border-[#ffd8c9] text-[#5b6274] text-[13.5px] font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedSuccessOrder(null);
                    setView('progress_query');
                  }}
                  className="flex-1 h-[40px] rounded-full bg-[#f9593b] text-white text-[13.5px] font-medium"
                >
                  View Progress
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
