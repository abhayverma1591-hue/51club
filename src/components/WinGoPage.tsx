import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
  Check,
} from 'lucide-react';
import { api } from '../services/api';
import { RectangularRefreshIcon } from './SharedIcons';
import {
  WINGO_BALL_IMAGES,
  WINGO_CLOCK_ICON_URL,
  WINGO_INTERVALS,
  WINGO_PAYOUT_MULTIPLIERS,
} from '../shared/financeTypes';
import type {
  AccountSummary,
  WinGoBetRecord,
  WinGoBetType,
  WinGoColorName,
  WinGoInterval,
  WinGoLiveStatusResponse,
  WinGoRoundResult,
} from '../shared/financeTypes';
import { WinGoResultModal, type WinGoResultModalData } from './WinGoResultModal';

interface WinGoPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenCustomerService: () => void;
  onOpenNotification: () => void;
  onAccountUpdated: (updated: AccountSummary) => void;
  onRefreshAccount: () => Promise<void>;
  showToast: (message: string) => void;
}

type BottomSectionTab = 'game-history' | 'chart' | 'my-history';

interface BetSelectionDraft {
  betType: WinGoBetType;
  selection: string;
}

const BALANCE_UNITS = [1, 10, 100, 1000] as const;
const MULTIPLIERS = [1, 5, 10, 20, 50, 100] as const;
const WINGO_COUNTDOWN_TICK_SOUND = '/assets/aistudio/5_to_4_0f3d86cb.mp3';
const WINGO_COUNTDOWN_FINAL_SOUND = '/assets/aistudio/last_1_second_sound_ad9aa8fb.mp3';

function getSelectionVisualTheme(draft: BetSelectionDraft): {
  headerBg: string;
  accentBg: string;
  accentText: string;
  multiplierLabel: string;
} {
  if (draft.betType === 'size') {
    if (draft.selection === 'Big') {
      return {
        headerBg: 'linear-gradient(135deg, #ffa822 0%, #f58d0c 100%)',
        accentBg: '#ffa217',
        accentText: '#ffa217',
        multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.BIG_SMALL}x`,
      };
    }
    return {
      headerBg: 'linear-gradient(135deg, #6db0fb 0%, #4d91ee 100%)',
      accentBg: '#5ca5f9',
      accentText: '#5ca5f9',
      multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.BIG_SMALL}x`,
    };
  }

  if (draft.betType === 'color') {
    if (draft.selection === 'Green') {
      return {
        headerBg: 'linear-gradient(135deg, #21c16a 0%, #14a353 100%)',
        accentBg: '#18b660',
        accentText: '#18b660',
        multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.COLOR}x`,
      };
    }
    if (draft.selection === 'Violet') {
      return {
        headerBg: 'linear-gradient(135deg, #bf64ff 0%, #9b45eb 100%)',
        accentBg: '#b658fe',
        accentText: '#b658fe',
        multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.VIOLET}x`,
      };
    }
    return {
      headerBg: 'linear-gradient(135deg, #ff5b64 0%, #f23c47 100%)',
      accentBg: '#ff4b55',
      accentText: '#ff4b55',
      multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.COLOR}x`,
    };
  }

  const num = Number(draft.selection);
  if (num === 0) {
    return {
      headerBg: 'linear-gradient(135deg, #ff4b55 0%, #ff4b55 50%, #b658fe 50%, #b658fe 100%)',
      accentBg: '#ff4b55',
      accentText: '#ff4b55',
      multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.NUMBER}x`,
    };
  }
  if (num === 5) {
    return {
      headerBg: 'linear-gradient(135deg, #18b660 0%, #18b660 50%, #b658fe 50%, #b658fe 100%)',
      accentBg: '#18b660',
      accentText: '#18b660',
      multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.NUMBER}x`,
    };
  }
  if (num % 2 === 1) {
    return {
      headerBg: 'linear-gradient(135deg, #21c16a 0%, #14a353 100%)',
      accentBg: '#18b660',
      accentText: '#18b660',
      multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.NUMBER}x`,
    };
  }
  return {
    headerBg: 'linear-gradient(135deg, #ff5b64 0%, #f23c47 100%)',
    accentBg: '#ff4b55',
    accentText: '#ff4b55',
    multiplierLabel: `${WINGO_PAYOUT_MULTIPLIERS.NUMBER}x`,
  };
}

function getHistoryBadgeStyle(bet: WinGoBetRecord): React.CSSProperties {
  if (bet.betType === 'size') {
    return {
      background: bet.selection === 'Big' ? '#ffa217' : '#5ca5f9',
    };
  }
  if (bet.betType === 'color') {
    if (bet.selection === 'Green') return { background: '#18b660' };
    if (bet.selection === 'Violet') return { background: '#b658fe' };
    return { background: '#ff4b55' };
  }
  const num = Number(bet.selection);
  if (num === 0) {
    return { background: 'linear-gradient(135deg, #ff4b55 50%, #b658fe 50%)' };
  }
  if (num === 5) {
    return { background: 'linear-gradient(135deg, #18b660 50%, #b658fe 50%)' };
  }
  return { background: num % 2 === 1 ? '#18b660' : '#ff4b55' };
}

function getNumberCircleStyle(num: number): React.CSSProperties {
  if (num === 0) {
    return { background: 'linear-gradient(135deg, #ff4b55 50%, #b658fe 50%)' };
  }
  if (num === 5) {
    return { background: 'linear-gradient(135deg, #18b660 50%, #b658fe 50%)' };
  }
  return { background: num % 2 === 1 ? '#18b660' : '#ff4b55' };
}

function getColorDotHex(color: WinGoColorName): string {
  if (color === 'Green') return '#18b660';
  if (color === 'Violet') return '#b658fe';
  return '#ff4b55';
}

function getColorTextHex(color: WinGoColorName): string {
  if (color === 'Green') return '#22d074';
  if (color === 'Violet') return '#c57aff';
  return '#ff5b66';
}

function formatTimerDigits(totalSeconds: number): [string, string, string, string] {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mStr = String(mins).padStart(2, '0');
  const sStr = String(secs).padStart(2, '0');
  return [mStr[0], mStr[1], sStr[0], sStr[1]];
}

// Reusable Expandable Order Row (used in both My history tab & full-screen Detail page)
const WinGoBetRowCard: React.FC<{
  bet: WinGoBetRecord;
  isExpanded: boolean;
  onToggle: () => void;
  onCopyOrder: (orderNo: string) => void;
}> = ({ bet, isExpanded, onToggle, onCopyOrder }) => {
  const isSuccess = bet.status === 'Success';
  const isLose = bet.status === 'Lose';
  const isPending = bet.status === 'Pending';

  const statusBadgeClass = isSuccess
    ? 'border-[#18b660] text-[#22d074] bg-[#18b660]/12'
    : isLose
    ? 'border-[#ff4b55] text-[#ff5e68] bg-[#ff4b55]/12'
    : 'border-[#ffa217] text-[#ffb647] bg-[#ffa217]/12';

  const amountText = isSuccess
    ? `+₹${bet.payoutAmount.toFixed(2)}`
    : isLose
    ? `-₹${bet.purchaseAmount.toFixed(2)}`
    : `₹${bet.purchaseAmount.toFixed(2)}`;

  const amountColorClass = isSuccess
    ? 'text-[#22d074]'
    : isLose
    ? 'text-[#ff5b66]'
    : 'text-[#ffb647]';

  const badgeFontSize =
    bet.selection.length <= 1
      ? 'text-[19px]'
      : bet.selection.length <= 4
      ? 'text-[13px]'
      : 'text-[11.5px]';

  return (
    <div className="border-b border-white/[0.07] last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left active:bg-white/[0.03] transition-colors focus:outline-none"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-[42px] h-[42px] rounded-[11px] shrink-0 flex items-center justify-center text-[#1f2433] font-bold shadow-md ${badgeFontSize}`}
            style={getHistoryBadgeStyle(bet)}
          >
            {bet.selection}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[#1f2433] text-[13.5px] font-semibold tracking-tight truncate">
                {bet.period}
              </span>
              <svg
                width="10"
                height="10"
                viewBox="0 0 12 12"
                fill="none"
                className={`shrink-0 text-[#6d7485] transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              >
                <path d="M2.5 4.2L6 7.8L9.5 4.2H2.5Z" fill="currentColor" />
              </svg>
            </div>
            <p className="text-[#6d7485] text-[11.5px] mt-0.5 leading-tight">{bet.orderTime}</p>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span
            className={`min-w-[74px] h-[22px] px-2.5 rounded-[5px] border text-[11px] font-semibold inline-flex items-center justify-center ${statusBadgeClass}`}
          >
            {bet.status}
          </span>
          <span className={`text-[13.5px] font-bold mt-1 ${amountColorClass}`}>{amountText}</span>
        </div>
      </button>

      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-1 bg-[#faf5f2]/85 border-t border-white/[0.06]">
          <div className="text-[#1f2433] text-[14px] font-bold mb-2.5">Details</div>
          <div className="space-y-1.5">
            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[#4a5163] text-[12px] shrink-0">Order number</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[#1f2433] text-[11.5px] font-medium truncate">
                  {bet.orderNumber}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyOrder(bet.orderNumber);
                  }}
                  aria-label="Copy order number"
                  className="text-[#f9593b] active:scale-90 transition-transform shrink-0 p-0.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Period</span>
              <span className="text-[#1f2433] text-[12px] font-medium">{bet.period}</span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Purchase amount</span>
              <span className="text-[#1f2433] text-[12px] font-semibold">
                ₹{bet.purchaseAmount.toFixed(2)}
              </span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Quantity</span>
              <span className="text-[#1f2433] text-[12px] font-medium">{bet.quantity}</span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Amount after tax</span>
              <span className="text-[#ff6a73] text-[12px] font-semibold">
                ₹{bet.amountAfterTax.toFixed(2)}
              </span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Tax</span>
              <span className="text-[#f9593b] text-[12px] font-medium">
                ₹{bet.tax.toFixed(2)}
              </span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Result</span>
              {isPending || bet.resultNumber === null ? (
                <span className="text-[#ffb647] text-[12px] font-medium">Waiting for draw</span>
              ) : (
                <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                  <span className="text-[#1f2433]">{bet.resultNumber}</span>
                  {bet.resultColors.map((col) => (
                    <span key={col} style={{ color: getColorTextHex(col) }}>
                      {col}
                    </span>
                  ))}
                  <span
                    style={{
                      color: bet.resultSize === 'Big' ? '#ffb238' : '#63adff',
                    }}
                  >
                    {bet.resultSize}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Select</span>
              <span className="text-[#1f2433] text-[12px] font-semibold">{bet.selection}</span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Status</span>
              <span
                className={`text-[12px] font-bold ${
                  isSuccess ? 'text-[#22d074]' : isLose ? 'text-[#ff5b66]' : 'text-[#ffb647]'
                }`}
              >
                {bet.status}
              </span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Win/lose</span>
              <span className={`text-[12px] font-bold ${amountColorClass}`}>
                {isPending ? '--' : amountText}
              </span>
            </div>

            <div className="rounded-[7px] bg-[#ffffff] px-3 py-2 flex items-center justify-between">
              <span className="text-[#4a5163] text-[12px]">Order time</span>
              <span className="text-[#f9593b] text-[12px] font-medium">{bet.orderTime}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Chart Trend SVG Connector across real completed rounds
const WinGoChartList: React.FC<{
  rows: WinGoRoundResult[];
}> = ({ rows }) => {
  const rowHeight = 36;
  const svgHeight = Math.max(rowHeight, rows.length * rowHeight);

  const polylinePoints = useMemo(() => {
    return rows
      .map((row, idx) => {
        const x = (row.number + 0.5) * 100;
        const y = idx * rowHeight + rowHeight / 2;
        return `${x},${y}`;
      })
      .join(' ');
  }, [rows]);

  if (rows.length === 0) {
    return (
      <div className="py-12 px-4 text-center text-[#6d7485] text-[12.5px]">
        Waiting for live completed rounds...
      </div>
    );
  }

  return (
    <div className="relative">
      {rows.map((row) => {
        const isBig = row.size === 'Big';
        return (
          <div
            key={row.period}
            className="grid grid-cols-[126px_1fr_28px] items-center px-2.5 border-b border-white/[0.06] last:border-b-0"
            style={{ height: `${rowHeight}px` }}
          >
            <span className="text-[#f9593b] text-[11px] font-medium tracking-tight truncate pr-1">
              {row.period}
            </span>

            <div className="grid grid-cols-10 items-center justify-items-center relative z-10">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
                const isWinner = row.number === digit;
                return (
                  <span
                    key={digit}
                    className={`w-[17px] h-[17px] rounded-full flex items-center justify-center text-[10px] font-bold leading-none ${
                      isWinner
                        ? 'text-[#1f2433] shadow-[0_0_8px_rgba(255,255,255,0.3)] scale-105'
                        : 'border border-[#eadcd4]/65 text-[#6d7485] bg-[#faf5f2]'
                    }`}
                    style={isWinner ? getNumberCircleStyle(digit) : undefined}
                  >
                    {digit}
                  </span>
                );
              })}
            </div>

            <div className="flex justify-end">
              <span
                className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[#1f2433] text-[10px] font-bold"
                style={{ backgroundColor: isBig ? '#ffa217' : '#5ca5f9' }}
              >
                {isBig ? 'B' : 'S'}
              </span>
            </div>
          </div>
        );
      })}

      {rows.length > 1 && (
        <div
          className="pointer-events-none absolute top-0 bottom-0 z-[5]"
          style={{ left: '136px', right: '38px' }}
        >
          <svg
            viewBox={`0 0 1000 ${svgHeight}`}
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#ff5c66"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      )}
    </div>
  );
};

export const WinGoPage: React.FC<WinGoPageProps> = ({
  account,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenCustomerService,
  onOpenNotification,
  onAccountUpdated,
  onRefreshAccount,
  showToast,
}) => {
  // Stable callback refs prevent infinite re-fetch loops when parent re-renders
  const onAccountUpdatedRef = useRef(onAccountUpdated);
  onAccountUpdatedRef.current = onAccountUpdated;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const onRefreshAccountRef = useRef(onRefreshAccount);
  onRefreshAccountRef.current = onRefreshAccount;

  const [activeInterval, setActiveInterval] = useState<WinGoInterval>('30s');
  const [historyPage, setHistoryPage] = useState<number>(1);
  const [activeBottomTab, setActiveBottomTab] = useState<BottomSectionTab>('game-history');

  const [liveStatus, setLiveStatus] = useState<WinGoLiveStatusResponse | null>(null);
  const [isLoadingState, setIsLoadingState] = useState<boolean>(true);
  const [isRefreshingBalance, setIsRefreshingBalance] = useState<boolean>(false);

  // Official live countdown driven directly from activeEndTime + Date.now() (RTT clock-offset aligned)
  const activeEndTimeRef = useRef<number>(0);
  const clockOffsetRef = useRef<number>(0);
  const durationSecondsRef = useRef<number>(30);
  const activePeriodRef = useRef<string>('');
  const latestDrawIssueRef = useRef<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const rolloverTriggeredKeyRef = useRef<string>('');
  const rolloverRetryTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef<number>(0);
  const activeModeRef = useRef<WinGoInterval>('30s');
  activeModeRef.current = activeInterval;

  // Countdown audio refs (5,4,3,2 tick MP3 + final 1s MP3, referenced directly with zero duplicates)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const tickAudioRef = useRef<HTMLAudioElement | null>(null);
  const finalAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const lastCountdownSoundKeyRef = useRef<string>('');

  // Quick multiplier bar & Random ball animation
  const [selectedMultiplier, setSelectedMultiplier] = useState<number>(1);
  const [randomHighlightBall, setRandomHighlightBall] = useState<number | null>(null);
  const [isRandomSpinning, setIsRandomSpinning] = useState<boolean>(false);
  const randomTimerRef = useRef<number | null>(null);

  // Betting Bottom Sheet State
  const [betDraft, setBetDraft] = useState<BetSelectionDraft | null>(null);
  const [unitAmount, setUnitAmount] = useState<number>(1);
  const [quantity, setQuantity] = useState<number>(1);
  const [agreePresale, setAgreePresale] = useState<boolean>(true);
  const [isSubmittingBet, setIsSubmittingBet] = useState<boolean>(false);

  // Modals & Sub-views
  const [showHowToPlay, setShowHowToPlay] = useState<boolean>(false);
  const [showPresaleRules, setShowPresaleRules] = useState<boolean>(false);
  const [expandedOrderNo, setExpandedOrderNo] = useState<string | null>(null);

  // Full-Screen My History Detail Page
  const [showDetailPage, setShowDetailPage] = useState<boolean>(false);
  const [detailInterval, setDetailInterval] = useState<WinGoInterval>('30s');
  const [detailBets, setDetailBets] = useState<WinGoBetRecord[]>([]);
  const [isLoadingDetailBets, setIsLoadingDetailBets] = useState<boolean>(false);
  const [detailExpandedOrderNo, setDetailExpandedOrderNo] = useState<string | null>(null);

  // Result Popup Modal (deduplicated per orderNumber)
  const shownSettledOrdersRef = useRef<Set<string>>(new Set());
  const [resultModalData, setResultModalData] = useState<WinGoResultModalData | null>(null);

  const activeIntervalConfig = useMemo(
    () => WINGO_INTERVALS.find((item) => item.id === activeInterval) || WINGO_INTERVALS[0],
    [activeInterval]
  );

  const isLocked =
    Boolean(liveStatus) &&
    activeEndTimeRef.current > 0 &&
    remainingSeconds <= WINGO_PAYOUT_MULTIPLIERS.LOCK_SECONDS;

  const triggerResultModalIfNew = useCallback((settledBets: WinGoBetRecord[]) => {
    if (!settledBets || settledBets.length === 0) return;
    const unseen = settledBets.filter(
      (b) => b.status !== 'Pending' && !shownSettledOrdersRef.current.has(b.orderNumber)
    );
    if (unseen.length === 0) return;

    unseen.forEach((b) => shownSettledOrdersRef.current.add(b.orderNumber));

    const latestBet = unseen[0];
    const samePeriodBets = unseen.filter(
      (b) => b.period === latestBet.period && b.interval === latestBet.interval
    );

    const totalBetAmount = samePeriodBets.reduce((sum, b) => sum + b.purchaseAmount, 0);
    const totalPayoutAmount = samePeriodBets.reduce((sum, b) => sum + b.payoutAmount, 0);
    const didWin = totalPayoutAmount > 0;

    const cfg =
      WINGO_INTERVALS.find((item) => item.id === latestBet.interval) || WINGO_INTERVALS[0];

    setResultModalData({
      mode: didWin ? 'win' : 'lose',
      intervalLabel: cfg.label,
      shortIntervalLabel: cfg.shortLabel,
      period: latestBet.period,
      resultNumber: latestBet.resultNumber ?? 0,
      resultColors: latestBet.resultColors.length > 0 ? latestBet.resultColors : ['Red'],
      resultSize: latestBet.resultSize ?? 'Small',
      totalBetAmount,
      totalPayoutAmount,
    });
  }, []);

  const clearRolloverRetry = useCallback(() => {
    if (rolloverRetryTimerRef.current !== null) {
      window.clearTimeout(rolloverRetryTimerRef.current);
      rolloverRetryTimerRef.current = null;
    }
  }, []);

  const fetchLiveStatus = useCallback(
    async (mode: WinGoInterval, silent = false): Promise<WinGoLiveStatusResponse | null> => {
      const seq = ++requestSeqRef.current;
      if (!silent) setIsLoadingState(true);
      try {
        const reqStartMs = Date.now();
        const res = await api.getWinGoLiveStatus(mode);
        const reqEndMs = Date.now();
        // Ignore stale responses if the user switched modes while this fetch was in flight
        if (seq !== requestSeqRef.current || activeModeRef.current !== mode) {
          return null;
        }
        const clientMidMs = Math.round((reqStartMs + reqEndMs) / 2);
        clockOffsetRef.current = res.serverNowMs - clientMidMs;
        activeEndTimeRef.current = res.activeEndTime;
        durationSecondsRef.current = res.durationSeconds;
        activePeriodRef.current = res.activePeriod;
        latestDrawIssueRef.current = res.current?.issueNumber || '';
        setLiveStatus(res);

        const syncedNowMs = Date.now() + clockOffsetRef.current;
        const nextSecs = Math.min(
          res.durationSeconds - 1,
          Math.max(0, Math.floor((res.activeEndTime - syncedNowMs) / 1000))
        );
        setRemainingSeconds(nextSecs);

        if (res.account) {
          onAccountUpdatedRef.current(res.account);
        }
        if (res.newlySettledBets && res.newlySettledBets.length > 0) {
          triggerResultModalIfNew(res.newlySettledBets);
        }
        return res;
      } catch (err) {
        if (!silent && activeModeRef.current === mode) {
          showToastRef.current(
            err instanceof Error ? err.message : 'Unable to sync live Win-Go status'
          );
        }
        return null;
      } finally {
        if (!silent && seq === requestSeqRef.current) {
          setIsLoadingState(false);
        }
      }
    },
    [triggerResultModalIfNew]
  );

  // Instant rollover sync at 00:00 with up to 5 retries every 1000ms until new official issue appears
  const runRolloverSync = useCallback(
    async (
      mode: WinGoInterval,
      previousActivePeriod: string,
      previousLatestIssue: string,
      attempt: number
    ) => {
      clearRolloverRetry();
      const res = await fetchLiveStatus(mode, true);
      if (activeModeRef.current !== mode) return;

      const periodIncremented = Boolean(
        res?.activePeriod && res.activePeriod !== previousActivePeriod
      );
      const drawIncremented = Boolean(
        res?.current?.issueNumber && res.current.issueNumber !== previousLatestIssue
      );

      // Retry every 1000ms (up to 5 attempts) until the new official period & draw result arrive
      if ((!periodIncremented || (previousActivePeriod && !drawIncremented)) && attempt < 5) {
        rolloverRetryTimerRef.current = window.setTimeout(() => {
          runRolloverSync(mode, previousActivePeriod, previousLatestIssue, attempt + 1);
        }, 1000);
      }
    },
    [clearRolloverRetry, fetchLiveStatus]
  );

  // Fetch live status immediately on mount and whenever the active mode tab changes
  useEffect(() => {
    clearRolloverRetry();
    rolloverTriggeredKeyRef.current = '';
    activeEndTimeRef.current = 0;
    activePeriodRef.current = '';
    latestDrawIssueRef.current = '';
    durationSecondsRef.current = activeIntervalConfig.durationSec;
    setLiveStatus(null);
    setRemainingSeconds(0);
    fetchLiveStatus(activeInterval, false);

    return () => {
      clearRolloverRetry();
    };
  }, [activeInterval, activeIntervalConfig.durationSec, clearRolloverRetry, fetchLiveStatus]);

  // Countdown driven directly from activeEndTime using Date.now() each tick + instant 00:00 rollover
  useEffect(() => {
    const timer = window.setInterval(() => {
      const endMs = activeEndTimeRef.current;
      if (!endMs) return;

      const diffMs = endMs - (Date.now() + clockOffsetRef.current);
      const durationSec = durationSecondsRef.current || activeIntervalConfig.durationSec;
      const secs = Math.min(durationSec - 1, Math.max(0, Math.floor(diffMs / 1000)));
      setRemainingSeconds((prev) => (prev === secs ? prev : secs));

      if (diffMs <= 0) {
        const currentActivePeriod = activePeriodRef.current;
        const lockKey = `${activeInterval}_${currentActivePeriod}`;
        if (currentActivePeriod && rolloverTriggeredKeyRef.current !== lockKey) {
          rolloverTriggeredKeyRef.current = lockKey;
          runRolloverSync(activeInterval, currentActivePeriod, latestDrawIssueRef.current, 1);
        }
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [activeInterval, activeIntervalConfig.durationSec, runRolloverSync]);

  // Preload exact MP3 countdown sounds once and unlock on first user interaction for mobile browsers
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const tickAudio = new Audio(WINGO_COUNTDOWN_TICK_SOUND);
    tickAudio.preload = 'auto';
    const finalAudio = new Audio(WINGO_COUNTDOWN_FINAL_SOUND);
    finalAudio.preload = 'auto';
    tickAudio.load();
    finalAudio.load();

    tickAudioRef.current = tickAudio;
    finalAudioRef.current = finalAudio;

    const unlockAudio = () => {
      if (audioUnlockedRef.current) return;
      audioUnlockedRef.current = true;
      [tickAudio, finalAudio].forEach((el) => {
        try {
          const prevMuted = el.muted;
          el.muted = true;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise
              .then(() => {
                el.pause();
                el.currentTime = 0;
                el.muted = prevMuted;
              })
              .catch(() => {
                el.muted = prevMuted;
                audioUnlockedRef.current = false;
              });
          } else {
            el.pause();
            el.currentTime = 0;
            el.muted = prevMuted;
          }
        } catch {
          audioUnlockedRef.current = false;
        }
      });
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      tickAudio.pause();
      finalAudio.pause();
      tickAudioRef.current = null;
      finalAudioRef.current = null;
    };
  }, []);

  // Play 5_to_4 MP3 on seconds 5, 4, 3, 2, 1 and last_1_second MP3 when countdown reaches 00
  useEffect(() => {
    if (!soundEnabled) {
      if (tickAudioRef.current) {
        tickAudioRef.current.pause();
        tickAudioRef.current.currentTime = 0;
      }
      if (finalAudioRef.current) {
        finalAudioRef.current.pause();
        finalAudioRef.current.currentTime = 0;
      }
      return;
    }
    if (showDetailPage || !liveStatus || activeEndTimeRef.current <= 0) return;
    if (remainingSeconds < 0 || remainingSeconds > 5) return;

    const periodKey = activePeriodRef.current || liveStatus?.activePeriod || activeInterval;
    const soundKey = `${activeInterval}_${periodKey}_${remainingSeconds}`;
    if (lastCountdownSoundKeyRef.current === soundKey) return;
    lastCountdownSoundKeyRef.current = soundKey;

    const tickAudio = tickAudioRef.current;
    const finalAudio = finalAudioRef.current;

    if (remainingSeconds >= 1 && remainingSeconds <= 5) {
      if (finalAudio) {
        finalAudio.pause();
        finalAudio.currentTime = 0;
      }
      if (tickAudio) {
        tickAudio.muted = false;
        tickAudio.pause();
        tickAudio.currentTime = 0;
        tickAudio.play().catch(() => {});
      }
    } else if (remainingSeconds === 0) {
      if (tickAudio) {
        tickAudio.pause();
        tickAudio.currentTime = 0;
      }
      if (finalAudio) {
        finalAudio.muted = false;
        finalAudio.pause();
        finalAudio.currentTime = 0;
        finalAudio.play().catch(() => {});
      }
    }
  }, [remainingSeconds, activeInterval, soundEnabled, showDetailPage, liveStatus]);

  // Auto-close betting sheet if 5-second lockout begins
  useEffect(() => {
    if (isLocked && betDraft) {
      setBetDraft(null);
    }
  }, [isLocked, betDraft]);

  // Cleanup random timer on unmount
  useEffect(() => {
    return () => {
      if (randomTimerRef.current) window.clearTimeout(randomTimerRef.current);
    };
  }, []);

  // Load full-screen Detail page bets when opened or interval switched
  const fetchDetailBets = useCallback(async (interval: WinGoInterval) => {
    setIsLoadingDetailBets(true);
    try {
      const res = await api.getWinGoMyBets(interval);
      setDetailBets(res.bets);
      if (res.account) onAccountUpdatedRef.current(res.account);
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : 'Unable to load betting records');
    } finally {
      setIsLoadingDetailBets(false);
    }
  }, []);

  useEffect(() => {
    if (showDetailPage) {
      fetchDetailBets(detailInterval);
    }
  }, [showDetailPage, detailInterval, fetchDetailBets]);

  const handleOpenBetSheet = (betType: WinGoBetType, selection: string) => {
    if (isLocked) {
      showToastRef.current('Betting is paused during the final 5 seconds');
      return;
    }
    setBetDraft({ betType, selection });
    setQuantity(selectedMultiplier);
    setAgreePresale(true);
  };

  const handleRandomPick = () => {
    if (isLocked || isRandomSpinning) return;
    setIsRandomSpinning(true);

    let step = 0;
    const totalSteps = 14;
    const targetBall = Math.floor(Math.random() * 10);

    const runStep = () => {
      step += 1;
      if (step < totalSteps) {
        setRandomHighlightBall(Math.floor(Math.random() * 10));
        randomTimerRef.current = window.setTimeout(runStep, 60 + step * 7);
      } else {
        setRandomHighlightBall(targetBall);
        randomTimerRef.current = window.setTimeout(() => {
          setIsRandomSpinning(false);
          setRandomHighlightBall(null);
          handleOpenBetSheet('number', String(targetBall));
        }, 260);
      }
    };

    runStep();
  };

  const handleConfirmBet = async () => {
    if (!betDraft || !liveStatus) return;
    if (!agreePresale) {
      showToastRef.current('Please agree to the Pre-sale rules first');
      return;
    }
    if (isLocked) {
      showToastRef.current('Betting is closed for this period');
      setBetDraft(null);
      return;
    }
    const totalAmount = unitAmount * quantity;
    const currentBal = account?.balance ?? 0;
    if (totalAmount > currentBal) {
      showToastRef.current('Insufficient wallet balance');
      return;
    }

    setIsSubmittingBet(true);
    try {
      const res = await api.placeWinGoBet({
        interval: activeInterval,
        betType: betDraft.betType,
        selection: betDraft.selection,
        unitAmount,
        quantity,
        period: liveStatus.activePeriod,
      });
      onAccountUpdatedRef.current(res.account);
      setBetDraft(null);
      showToastRef.current('Bet successful');
      await fetchLiveStatus(activeInterval, true);
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : 'Unable to place bet');
    } finally {
      setIsSubmittingBet(false);
    }
  };

  const handleRefreshWallet = async () => {
    setIsRefreshingBalance(true);
    try {
      await onRefreshAccountRef.current();
      showToastRef.current('Balance refreshed');
    } finally {
      window.setTimeout(() => setIsRefreshingBalance(false), 400);
    }
  };

  const handleCopyOrderNumber = (orderNo: string) => {
    try {
      navigator.clipboard.writeText(orderNo);
      showToastRef.current('Order number copied');
    } catch {
      showToastRef.current('Order number copied');
    }
  };

  const [m1, m2, s1, s2] = formatTimerDigits(remainingSeconds);
  const walletBalance = account?.balance ?? 0;
  const allHistory = liveStatus?.history ?? [];
  const totalPages = Math.max(1, Math.ceil(allHistory.length / 10));
  const safeHistoryPage = Math.min(historyPage, totalPages);
  const recentFive = allHistory.slice(0, 5);
  const historyRows = allHistory.slice((safeHistoryPage - 1) * 10, safeHistoryPage * 10);
  const myBets = liveStatus?.myBets ?? [];
  const chartStats = liveStatus?.chartStats;

  // =========================================================================
  // FULL-SCREEN MY HISTORY DETAIL PAGE (DMX CLUB DARK-NAVY OVERLAY)
  // =========================================================================
  if (showDetailPage) {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-screen bg-[#faf5f2] text-[#1f2433] flex flex-col">
          {/* Sticky Top Header */}
          <header className="sticky top-0 z-30 h-[52px] px-3 bg-[#ffffff] border-b border-[#efe3dc] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowDetailPage(false)}
              aria-label="Back to WinGo"
              className="w-9 h-9 flex items-center justify-center rounded-full text-[#1f2433] active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[17px] font-bold tracking-tight text-[#1f2433]">WinGo</h1>
            <div className="w-9" />
          </header>

          {/* 4-Interval Tab Bar */}
          <div className="sticky top-[52px] z-20 bg-[#ffffff] border-b border-[#efe3dc] grid grid-cols-4">
            {WINGO_INTERVALS.map((tab) => {
              const active = detailInterval === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDetailInterval(tab.id);
                    setDetailExpandedOrderNo(null);
                  }}
                  className={`relative py-3 text-[12.5px] font-semibold transition-colors focus:outline-none ${
                    active ? 'text-[#1f2433]' : 'text-[#6d7485]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[42px] h-[3px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Full Scrollable Orders List */}
          <div className="flex-1 px-3 py-3 pb-10">
            <div className="rounded-[12px] bg-[#ffffff] border border-white/[0.08] overflow-hidden shadow-lg">
              {isLoadingDetailBets ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#4a5163]">
                  <RefreshCw className="w-5 h-5 animate-spin text-[#f9593b]" />
                  <span className="text-[12.5px]">Loading DMX CLUB records...</span>
                </div>
              ) : detailBets.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-[#6d7485] gap-2">
                  <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                    <rect x="9" y="7" width="30" height="34" rx="5" stroke="#6d7485" strokeWidth="2.2" />
                    <path d="M16 17H32M16 24H28M16 31H24" stroke="#6d7485" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <span className="text-[13px]">No betting records yet</span>
                </div>
              ) : (
                detailBets.map((bet) => (
                  <WinGoBetRowCard
                    key={bet.orderNumber}
                    bet={bet}
                    isExpanded={detailExpandedOrderNo === bet.orderNumber}
                    onToggle={() =>
                      setDetailExpandedOrderNo((prev) =>
                        prev === bet.orderNumber ? null : bet.orderNumber
                      )
                    }
                    onCopyOrder={handleCopyOrderNumber}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeTheme = betDraft ? getSelectionVisualTheme(betDraft) : null;
  const totalBetCost = unitAmount * quantity;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-screen bg-[#faf5f2] text-[#1f2433] flex flex-col pb-8 relative">
        {/* Brand DMX CLUB App Logo + Spinning Arc Loader while WinGo initial live feed loads */}
        {isLoadingState && !liveStatus && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#faf5f2]/85 backdrop-blur-[2px]">
            <div className="relative flex items-center justify-center w-[156px] h-[156px]">
              <svg
                className="absolute inset-0 w-full h-full animate-spin"
                style={{ animationDuration: '1.1s' }}
                viewBox="0 0 120 120"
                fill="none"
              >
                <defs>
                  <linearGradient id="wingoBrandLoaderGrad" x1="15%" y1="95%" x2="95%" y2="25%">
                    <stop offset="0%" stopColor="#ff9472" stopOpacity="0.85" />
                    <stop offset="50%" stopColor="#f9593b" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <path
                  d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
                  stroke="url(#wingoBrandLoaderGrad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="113.5" cy="52.5" r="4.2" fill="#f9593b" />
              </svg>
              <img
                src="/assets/aistudio/1000126938_f5009c4d.png"
                alt="DMX CLUB"
                draggable={false}
                loading="eager"
                decoding="sync"
                className="w-[96px] h-auto object-contain select-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
              />
            </div>
          </div>
        )}
        {/* ===================================================================== */}
        {/* TOP HEADER BAR (Real DMX CLUB Logo Image + Customer Support, Zero Sound) */}
        {/* ===================================================================== */}
        <div className="bg-gradient-to-b from-[#ff7e52] via-[#f9593b] to-[#faf5f2] pb-3">
          <header className="h-[52px] px-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Home"
              className="w-9 h-9 flex items-center justify-center rounded-full text-white active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Real DMX CLUB Logo Image */}
            <div className="flex items-center justify-center select-none">
              <img
                src="/assets/aistudio/1000126938_f5009c4d.png"
                alt="DMX CLUB"
                draggable={false}
                loading="eager"
                decoding="sync"
                className="h-[34px] w-auto object-contain select-none"
              />
            </div>

            {/* Right Action: Countdown Sound Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? 'Mute countdown sound' : 'Unmute countdown sound'}
                className="w-9 h-9 rounded-full bg-white/20 border border-white/35 flex items-center justify-center text-white active:scale-90 transition-transform"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/75" />}
              </button>
            </div>
          </header>

          {/* ===================================================================== */}
          {/* WALLET BALANCE CARD                                                   */}
          {/* ===================================================================== */}
          <div className="px-3 mt-1">
            <div className="rounded-[16px] bg-white border border-[#f2e8e3] px-4 py-3.5 shadow-[0_8px_22px_rgba(30,36,51,0.1)]">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2">
                  <span className="text-[22px] font-extrabold text-[#1f2433] tracking-tight">
                    ₹{walletBalance.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshWallet}
                    disabled={isRefreshingBalance}
                    aria-label="Refresh balance"
                    className="text-[#f9593b] focus:outline-none"
                  >
                    <RectangularRefreshIcon className="w-[20px] h-[15px]" />
                  </button>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-[#4a5163] text-[12.5px] font-medium">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="2.5" y="5.5" width="19" height="14" rx="3" fill="#f9593b" />
                    <path d="M15 11.5H21.5V14.5H15C14.17 14.5 13.5 13.83 13.5 13C13.5 12.17 14.17 11.5 15 11.5Z" fill="#ffffff" />
                    <circle cx="15.4" cy="13" r="1" fill="#ff9472" />
                  </svg>
                  <span>Wallet balance</span>
                </div>

                <div className="mt-3.5 w-full grid grid-cols-2 gap-4 px-1">
                  <button
                    type="button"
                    onClick={onOpenWithdraw}
                    className="h-[36px] rounded-full bg-gradient-to-r from-[#ff5760] to-[#f03c47] text-white text-[14px] font-bold shadow-[0_4px_12px_rgba(240,60,71,0.38)] active:scale-95 transition-transform"
                  >
                    Withdraw
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDeposit}
                    className="h-[36px] rounded-full bg-gradient-to-r from-[#1ec468] to-[#14a354] text-white text-[14px] font-bold shadow-[0_4px_12px_rgba(24,182,96,0.38)] active:scale-95 transition-transform"
                  >
                    Deposit
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* ANNOUNCEMENT MARQUEE BAR                                              */}
          {/* ===================================================================== */}
          <div className="px-3 mt-2.5">
            <div className="h-[36px] rounded-full bg-[#ffffff] border border-[#efe3dc] px-3 flex items-center gap-2 overflow-hidden">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0">
                <path d="M11 5L6 9H3V15H6L11 19V5Z" fill="#f9593b" />
                <path
                  d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5M18.2 6.2C20.6 8.8 20.6 15.2 18.2 17.8"
                  stroke="#f9593b"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <div className="flex-1 overflow-hidden relative">
                <div className="animate-wingo-marquee text-[11.5px] text-[#f9593b]">
                  <span className="pr-10">
                    Welcome to DMX CLUB! If your deposit is not received, please send it directly to DMX CLUB Self-service Center.
                  </span>
                  <span className="pr-10">
                    Welcome to DMX CLUB! If your deposit is not received, please send it directly to DMX CLUB Self-service Center.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenNotification}
                className="shrink-0 h-[24px] px-3 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[11px] font-semibold active:scale-95 transition-transform"
              >
                Detail
              </button>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 4 INTERVAL TABS (Using Exact User-Provided Clock Icon URL)            */}
        {/* ===================================================================== */}
        <div className="px-3 mt-1">
          <div className="rounded-[12px] bg-[#ffffff] border border-[#efe3dc] p-1 grid grid-cols-4 gap-1 shadow-md">
            {WINGO_INTERVALS.map((item) => {
              const active = activeInterval === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === activeInterval) return;
                    setActiveInterval(item.id);
                    setHistoryPage(1);
                    setExpandedOrderNo(null);
                    setBetDraft(null);
                  }}
                  className={`rounded-[10px] py-2 px-1 flex flex-col items-center justify-center gap-1 transition-all focus:outline-none ${
                    active
                      ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_12px_rgba(33,128,243,0.45)]'
                      : 'text-[#6d7485] hover:bg-white/[0.03]'
                  }`}
                >
                  <div
                    className={`w-[36px] h-[36px] rounded-full flex items-center justify-center overflow-hidden ${
                      active ? 'bg-white/15 ring-1 ring-white/40' : 'opacity-90'
                    }`}
                  >
                    <img
                      src={WINGO_CLOCK_ICON_URL}
                      alt={item.label}
                      draggable={false}
                      className="w-[34px] h-[34px] object-contain select-none"
                    />
                  </div>
                  <span className="text-[11px] font-semibold leading-[1.15] text-center">
                    WinGo
                    <br />
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* BLUE TICKET COUNTDOWN & REAL RECENT BALLS CARD                        */}
        {/* ===================================================================== */}
        <div className="px-3 mt-3">
          <div className="relative rounded-[14px] bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#f2492d] px-3.5 py-3 shadow-[0_8px_20px_rgba(249,89,59,0.28)] overflow-hidden">
            <span className="w-[14px] h-[14px] rounded-full bg-[#faf5f2] absolute -top-[7px] left-1/2 -translate-x-1/2" />
            <span className="w-[14px] h-[14px] rounded-full bg-[#faf5f2] absolute -bottom-[7px] left-1/2 -translate-x-1/2" />
            <div className="absolute top-2.5 bottom-2.5 left-1/2 -translate-x-1/2 border-l border-dashed border-white/40 pointer-events-none" />

            <div className="grid grid-cols-2 gap-3 items-center">
              {/* Left Side: How to Play + Interval + Real Recent Winning Balls */}
              <div className="pr-1.5 flex flex-col">
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(true)}
                  className="self-start h-[24px] px-3 rounded-full border border-white/75 bg-white/15 text-white text-[11px] font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6 4H15L19 8V20H6V4Z"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <path d="M9 12H16M9 16H14" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                  <span>How to play</span>
                </button>

                <div className="mt-2 text-white text-[12.5px] font-bold tracking-tight">
                  {activeIntervalConfig.label}
                </div>

                {/* Real Recent Winning Balls (No Fake Placeholders) */}
                <div className="mt-2 flex items-center gap-1 min-h-[26px]">
                  {recentFive.length > 0 ? (
                    recentFive.map((round) => (
                      <img
                        key={round.period}
                        src={WINGO_BALL_IMAGES[round.number] || WINGO_BALL_IMAGES[0]}
                        alt={`Ball ${round.number}`}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-[26px] h-[26px] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)] select-none"
                      />
                    ))
                  ) : (
                    <span className="text-[11px] text-white/90 font-medium">
                      Waiting for live draw...
                    </span>
                  )}
                </div>
              </div>

              {/* Right Side: Time Remaining + 5 Flip Tiles + 17-Digit Period */}
              <div className="pl-1.5 flex flex-col items-end">
                <span className="text-white text-[12px] font-semibold">Time remaining</span>

                <div className="mt-1.5 flex items-center gap-1">
                  {[m1, m2].map((digit, idx) => (
                    <span
                      key={`m-${idx}`}
                      className="w-[23px] h-[30px] rounded-[5px] bg-white text-[#f9593b] text-[18px] font-extrabold flex items-center justify-center shadow-sm"
                    >
                      {digit}
                    </span>
                  ))}
                  <span className="w-[14px] h-[30px] rounded-[4px] bg-white text-[#f9593b] text-[17px] font-extrabold flex items-center justify-center">
                    :
                  </span>
                  {[s1, s2].map((digit, idx) => (
                    <span
                      key={`s-${idx}`}
                      className={`w-[23px] h-[30px] rounded-[5px] text-[18px] font-extrabold flex items-center justify-center shadow-sm ${
                        isLocked ? 'bg-[#ffe066] text-[#c92a2a]' : 'bg-white text-[#f9593b]'
                      }`}
                    >
                      {digit}
                    </span>
                  ))}
                </div>

                <div className="mt-2 text-white text-[13px] font-extrabold tracking-tight">
                  {liveStatus?.activePeriod || '----------------'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* BETTING AREA PANEL (Exact 5-to-1 Countdown Timer Overlay, No Sound)   */}
        {/* ===================================================================== */}
        <div className="px-3 mt-3">
          <div className="relative rounded-[14px] bg-white border border-[#efe3dc] p-3 shadow-[0_6px_18px_rgba(30,36,51,0.08)] overflow-hidden">
            {/* EXACT USER-PROVIDED 5-TO-1 COUNTDOWN OVERLAY (No Start Button, No Sound) */}
            {isLocked && (
              <div
                role="timer"
                aria-live="assertive"
                aria-atomic="true"
                className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 px-4 select-none animate-wingo-fade-in"
              >
                <div className="flex items-center justify-center gap-[26px] animate-wingo-cards-enter">
                  {/* Left Card: Tens Digit (0) */}
                  <div className="wingo-countdown-card w-[124px] h-[182px] flex items-center justify-center">
                    <span className="wingo-countdown-digit text-[122px]">0</span>
                  </div>

                  {/* Right Card: Units Digit (5 down to 1) */}
                  <div className="wingo-countdown-card w-[124px] h-[182px] flex items-center justify-center">
                    <span
                      key={remainingSeconds}
                      className={`wingo-countdown-digit text-[122px] ${
                        remainingSeconds < 5 ? 'animate-wingo-digit-tick' : ''
                      }`}
                    >
                      {remainingSeconds}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Row 1: Green | Violet | Red */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleOpenBetSheet('color', 'Green')}
                className="h-[38px] rounded-tr-[14px] rounded-bl-[14px] rounded-tl-[6px] rounded-br-[6px] bg-gradient-to-r from-[#1ec468] to-[#15a555] text-white text-[14.5px] font-bold shadow-[0_4px_12px_rgba(24,182,96,0.36)] active:scale-95 transition-transform disabled:opacity-70"
              >
                Green
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleOpenBetSheet('color', 'Violet')}
                className="h-[38px] rounded-[8px] bg-gradient-to-r from-[#be62ff] to-[#9b44eb] text-white text-[14.5px] font-bold shadow-[0_4px_12px_rgba(182,88,254,0.36)] active:scale-95 transition-transform disabled:opacity-70"
              >
                Violet
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleOpenBetSheet('color', 'Red')}
                className="h-[38px] rounded-tl-[14px] rounded-br-[14px] rounded-tr-[6px] rounded-bl-[6px] bg-gradient-to-r from-[#ff5962] to-[#ee3a45] text-white text-[14.5px] font-bold shadow-[0_4px_12px_rgba(255,75,85,0.36)] active:scale-95 transition-transform disabled:opacity-70"
              >
                Red
              </button>
            </div>

            {/* Row 2: 0-9 Ball Grid (Exact User-Provided Ball Image URLs) */}
            <div className="mt-3 rounded-[12px] bg-[#faf5f2] border border-white/[0.06] px-2 py-3 grid grid-cols-5 gap-y-2.5 gap-x-2">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const highlighted = randomHighlightBall === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleOpenBetSheet('number', String(num))}
                    className={`flex items-center justify-center rounded-full p-0.5 transition-all active:scale-90 focus:outline-none ${
                      highlighted
                        ? 'scale-110 ring-2 ring-[#ffd43b] shadow-[0_0_16px_rgba(255,212,59,0.8)]'
                        : ''
                    }`}
                  >
                    <img
                      src={WINGO_BALL_IMAGES[num]}
                      alt={`Ball ${num}`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-[54px] h-[54px] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] select-none"
                    />
                  </button>
                );
              })}
            </div>

            {/* Row 3: Random + Quick Multipliers (X1..X100) */}
            <div className="mt-3 flex items-center gap-1.5">
              <button
                type="button"
                disabled={isLocked || isRandomSpinning}
                onClick={handleRandomPick}
                className="shrink-0 h-[30px] px-2.5 rounded-[7px] border border-[#ff5962] bg-[#ff5962]/10 text-[#ff737b] text-[12px] font-semibold active:scale-95 transition-transform disabled:opacity-60"
              >
                Random
              </button>
              <div className="flex-1 grid grid-cols-6 gap-1">
                {MULTIPLIERS.map((mult) => {
                  const active = selectedMultiplier === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      disabled={isLocked}
                      onClick={() => setSelectedMultiplier(mult)}
                      className={`h-[30px] rounded-[7px] text-[11.5px] font-bold transition-colors focus:outline-none ${
                        active
                          ? 'bg-[#18b660] text-white shadow-[0_2px_8px_rgba(24,182,96,0.45)]'
                          : 'bg-[#fff4ef] text-[#f9593b]'
                      }`}
                    >
                      X{mult}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 4: Big / Small Split Pill Bar */}
            <div className="mt-3 h-[40px] rounded-full overflow-hidden grid grid-cols-2 shadow-[0_4px_14px_rgba(30,36,51,0.4)]">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleOpenBetSheet('size', 'Big')}
                className="bg-gradient-to-r from-[#ffab28] to-[#f48f0c] text-white text-[15.5px] font-bold flex items-center justify-center active:brightness-95 transition-all disabled:opacity-70"
              >
                Big
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleOpenBetSheet('size', 'Small')}
                className="bg-gradient-to-r from-[#ff9472] to-[#f2492d] text-white text-[15.5px] font-bold flex items-center justify-center active:brightness-95 transition-all disabled:opacity-70"
              >
                Small
              </button>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 3 BOTTOM TABS: Game history | Chart | My history                      */}
        {/* ===================================================================== */}
        <div className="px-3 mt-3.5">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'game-history', label: 'Game history' },
                { id: 'chart', label: 'Chart' },
                { id: 'my-history', label: 'My history' },
              ] as const
            ).map((tab) => {
              const active = activeBottomTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveBottomTab(tab.id)}
                  className={`h-[38px] rounded-[9px] text-[13px] font-bold transition-all focus:outline-none ${
                    active
                      ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-[0_4px_12px_rgba(33,128,243,0.42)]'
                      : 'bg-[#ffffff] text-[#4a5163] border border-white/[0.08]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* TAB 1: GAME HISTORY TABLE (Strictly Real Stored Rounds, Max 50)       */}
        {/* ===================================================================== */}
        {activeBottomTab === 'game-history' && (
          <div className="px-3 mt-3">
            <div className="rounded-[12px] bg-[#ffffff] border border-white/[0.08] overflow-hidden shadow-lg">
              <div className="grid grid-cols-[1.45fr_0.7fr_0.85fr_0.75fr] bg-[#fff4ef] px-3 py-2.5 text-[12.5px] font-bold text-[#1f2433] text-center">
                <span className="text-left">Period</span>
                <span>Number</span>
                <span>Big Small</span>
                <span>Color</span>
              </div>

              {isLoadingState && historyRows.length === 0 ? (
                <div className="py-10 flex items-center justify-center">
                  <div className="relative flex items-center justify-center w-[76px] h-[76px]">
                    <svg
                      className="absolute inset-0 w-full h-full animate-spin"
                      style={{ animationDuration: '1.1s' }}
                      viewBox="0 0 120 120"
                      fill="none"
                    >
                      <defs>
                        <linearGradient id="wingoTableLoaderGrad" x1="15%" y1="95%" x2="95%" y2="25%">
                          <stop offset="0%" stopColor="#ff9472" stopOpacity="0.85" />
                          <stop offset="50%" stopColor="#f9593b" stopOpacity="0.95" />
                          <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
                        stroke="url(#wingoTableLoaderGrad)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <circle cx="113.5" cy="52.5" r="4.6" fill="#f9593b" />
                    </svg>
                    <img
                      src="/assets/aistudio/1000126938_f5009c4d.png"
                      alt="DMX CLUB"
                      draggable={false}
                      loading="eager"
                      decoding="sync"
                      className="w-[46px] h-auto object-contain select-none"
                    />
                  </div>
                </div>
              ) : historyRows.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#6d7485] text-[12.5px]">
                  Waiting for the first real completed round...
                </div>
              ) : (
                <div>
                  {historyRows.map((row) => {
                    const isZero = row.number === 0;
                    const isFive = row.number === 5;
                    const isOdd = row.number % 2 === 1;
                    return (
                      <div
                        key={row.period}
                        className="grid grid-cols-[1.45fr_0.7fr_0.85fr_0.75fr] items-center px-3 h-[40px] border-b border-white/[0.06] last:border-b-0 text-center"
                      >
                        <span className="text-left text-[#f9593b] text-[12px] font-medium tracking-tight truncate">
                          {row.period}
                        </span>

                        <span
                          className="text-[21px] font-black leading-none"
                          style={
                            isZero
                              ? {
                                  background: 'linear-gradient(180deg, #ff4b55 45%, #b658fe 55%)',
                                  WebkitBackgroundClip: 'text',
                                  WebkitTextFillColor: 'transparent',
                                }
                              : isFive
                              ? {
                                  background: 'linear-gradient(180deg, #18b660 45%, #b658fe 55%)',
                                  WebkitBackgroundClip: 'text',
                                  WebkitTextFillColor: 'transparent',
                                }
                              : { color: isOdd ? '#22d074' : '#ff5964' }
                          }
                        >
                          {row.number}
                        </span>

                        <span
                          className={`text-[12.5px] font-semibold ${
                            row.size === 'Big' ? 'text-[#ffb338]' : 'text-[#f9593b]'
                          }`}
                        >
                          {row.size}
                        </span>

                        <div className="flex items-center justify-center gap-1.5">
                          {row.colors.map((col) => (
                            <span
                              key={col}
                              className="w-[11px] h-[11px] rounded-full shadow-sm"
                              style={{ backgroundColor: getColorDotHex(col) }}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination Footer (Reflects Strictly Real Live Official Draws, Up to 100) */}
              <div className="py-3 px-4 bg-[#faf5f2] border-t border-white/[0.07] flex items-center justify-center gap-6">
                <button
                  type="button"
                  disabled={safeHistoryPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-[#fff4ef] disabled:opacity-40 text-[#1f2433] flex items-center justify-center active:scale-90 transition-transform"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-[13px] font-semibold text-[#f9593b] min-w-[52px] text-center">
                  {safeHistoryPage}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safeHistoryPage >= totalPages}
                  onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-gradient-to-r from-[#ff7e52] to-[#f2492d] disabled:opacity-40 text-white flex items-center justify-center active:scale-90 transition-transform"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: CHART (Real Stored Periods Statistics, Max 50 + SVG Line)      */}
        {/* ===================================================================== */}
        {activeBottomTab === 'chart' && (
          <div className="px-3 mt-3">
            <div className="rounded-[12px] bg-[#ffffff] border border-white/[0.08] overflow-hidden shadow-lg">
              <div className="grid grid-cols-[126px_1fr] bg-[#fff4ef] px-3 py-2.5 text-[12.5px] font-bold text-[#1f2433]">
                <span>Period</span>
                <span className="text-center">Number</span>
              </div>

              <div className="px-2.5 py-2.5 bg-[#faf5f2] border-b border-white/[0.08] space-y-2">
                <div className="text-[12px] font-semibold text-[#f9593b]">
                  Statistic (last {allHistory.length > 0 ? allHistory.length : 100} Periods)
                </div>

                <div className="grid grid-cols-[106px_1fr] items-center">
                  <span className="text-[11px] text-[#4a5163]">Winning number</span>
                  <div className="grid grid-cols-10 justify-items-center">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <span
                        key={d}
                        className="w-[18px] h-[18px] rounded-full border border-[#ff6b74] text-[#ff7d85] text-[10.5px] font-bold flex items-center justify-center"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-[106px_1fr] items-center">
                  <span className="text-[11px] text-[#4a5163]">Missing</span>
                  <div className="grid grid-cols-10 justify-items-center text-[11px] text-[#f9593b] font-medium">
                    {(chartStats?.missing || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).map((val, i) => (
                      <span key={i}>{val}</span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-[106px_1fr] items-center">
                  <span className="text-[11px] text-[#4a5163]">Avg missing</span>
                  <div className="grid grid-cols-10 justify-items-center text-[11px] text-[#f9593b] font-medium">
                    {(chartStats?.avgMissing || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).map((val, i) => (
                      <span key={i}>{val}</span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-[106px_1fr] items-center">
                  <span className="text-[11px] text-[#4a5163]">Frequency</span>
                  <div className="grid grid-cols-10 justify-items-center text-[11px] text-[#f9593b] font-medium">
                    {(chartStats?.frequency || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).map((val, i) => (
                      <span key={i}>{val}</span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-[106px_1fr] items-center">
                  <span className="text-[11px] text-[#4a5163]">Max consecutive</span>
                  <div className="grid grid-cols-10 justify-items-center text-[11px] text-[#f9593b] font-medium">
                    {(chartStats?.maxConsecutive || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).map((val, i) => (
                      <span key={i}>{val}</span>
                    ))}
                  </div>
                </div>
              </div>

              <WinGoChartList rows={historyRows} />

              <div className="py-3 px-4 bg-[#faf5f2] border-t border-white/[0.07] flex items-center justify-center gap-6">
                <button
                  type="button"
                  disabled={safeHistoryPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-[#fff4ef] disabled:opacity-40 text-[#1f2433] flex items-center justify-center active:scale-90 transition-transform"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-[13px] font-semibold text-[#f9593b] min-w-[52px] text-center">
                  {safeHistoryPage}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safeHistoryPage >= totalPages}
                  onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-gradient-to-r from-[#ff7e52] to-[#f2492d] disabled:opacity-40 text-white flex items-center justify-center active:scale-90 transition-transform"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: MY HISTORY (DMX CLUB Dark-Navy UI + Detail > Full Page Trigger)   */}
        {/* ===================================================================== */}
        {activeBottomTab === 'my-history' && (
          <div className="px-3 mt-3">
            <div className="rounded-[12px] bg-[#ffffff] border border-white/[0.08] overflow-hidden shadow-lg">
              <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#4a5163]">
                  {activeIntervalConfig.label} Orders
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDetailInterval(activeInterval);
                    setDetailExpandedOrderNo(null);
                    setShowDetailPage(true);
                  }}
                  className="h-[28px] px-3 rounded-full border border-[#f9593b]/75 bg-[#f9593b]/12 text-[#f9593b] text-[12px] font-semibold flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <span>Detail</span>
                  <span className="w-[16px] h-[16px] rounded-full border border-[#f9593b] flex items-center justify-center">
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </button>
              </div>

              {myBets.length === 0 ? (
                <div className="py-14 flex flex-col items-center justify-center text-[#6d7485] gap-2">
                  <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                    <rect x="9" y="7" width="30" height="34" rx="5" stroke="#6d7485" strokeWidth="2.2" />
                    <path d="M16 17H32M16 24H28M16 31H24" stroke="#6d7485" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <span className="text-[13px]">No betting records yet</span>
                  <span className="text-[11px] text-[#6d7485]">
                    Place a bet on Color, Number, or Big/Small above
                  </span>
                </div>
              ) : (
                <div>
                  {myBets.map((bet) => (
                    <WinGoBetRowCard
                      key={bet.orderNumber}
                      bet={bet}
                      isExpanded={expandedOrderNo === bet.orderNumber}
                      onToggle={() =>
                        setExpandedOrderNo((prev) =>
                          prev === bet.orderNumber ? null : bet.orderNumber
                        )
                      }
                      onCopyOrder={handleCopyOrderNumber}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* BETTING BOTTOM SHEET                                                  */}
        {/* ===================================================================== */}
        {betDraft && activeTheme && (
          <div
            className="fixed inset-0 z-[90] bg-black/65 flex items-end justify-center animate-backdrop-fade"
            onClick={() => !isSubmittingBet && setBetDraft(null)}
          >
            <div
              className="w-full max-w-[430px] rounded-t-[18px] bg-[#ffffff] border-t border-white/15 overflow-hidden shadow-[0_-12px_36px_rgba(0,0,0,0.6)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="relative pt-3.5 pb-6 px-4 text-center overflow-hidden"
                style={{ background: activeTheme.headerBg }}
              >
                <div className="text-white text-[17px] font-bold tracking-tight">
                  {activeIntervalConfig.label}
                </div>
                <div className="mt-2 mx-auto max-w-[270px] h-[30px] rounded-[7px] bg-white text-[#1f2433] text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm">
                  <span>Select</span>
                  <span>{betDraft.selection}</span>
                </div>

                <svg
                  viewBox="0 0 430 22"
                  preserveAspectRatio="none"
                  className="absolute bottom-0 left-0 w-full h-[20px]"
                >
                  <polygon points="0,22 0,0 215,20 430,0 430,22" fill="#ffffff" />
                </svg>
              </div>

              <div className="px-4 pt-3 pb-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#f9593b] text-[14px] font-semibold">Balance</span>
                  <div className="flex items-center gap-1.5">
                    {BALANCE_UNITS.map((unit) => {
                      const active = unitAmount === unit;
                      return (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => setUnitAmount(unit)}
                          className="min-w-[46px] h-[30px] px-2.5 rounded-[6px] text-[13px] font-bold transition-all"
                          style={
                            active
                              ? { backgroundColor: activeTheme.accentBg, color: '#ffffff' }
                              : { backgroundColor: '#2c3880', color: '#cfd9f5' }
                          }
                        >
                          {unit}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#f9593b] text-[14px] font-semibold">Quantity</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-[32px] h-[30px] rounded-[6px] text-[#1f2433] text-[18px] font-bold flex items-center justify-center active:scale-90 transition-transform"
                      style={{ backgroundColor: activeTheme.accentBg }}
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={quantity}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        if (Number.isFinite(parsed) && parsed >= 1) {
                          setQuantity(Math.min(1000, parsed));
                        } else if (e.target.value === '') {
                          setQuantity(1);
                        }
                      }}
                      className="w-[74px] h-[30px] rounded-[6px] bg-[#faf5f2] border border-[#efe3dc] text-center text-[#1f2433] text-[14px] font-bold focus:outline-none focus:border-[#f9593b]"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(1000, q + 1))}
                      className="w-[32px] h-[30px] rounded-[6px] text-[#1f2433] text-[18px] font-bold flex items-center justify-center active:scale-90 transition-transform"
                      style={{ backgroundColor: activeTheme.accentBg }}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {MULTIPLIERS.map((mult) => {
                    const active = quantity === mult;
                    return (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => {
                          setQuantity(mult);
                          setSelectedMultiplier(mult);
                        }}
                        className="h-[30px] rounded-[6px] text-[12px] font-bold transition-all"
                        style={
                          active
                            ? { backgroundColor: activeTheme.accentBg, color: '#ffffff' }
                            : { backgroundColor: '#2c3880', color: '#cfd9f5' }
                        }
                      >
                        X{mult}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAgreePresale((prev) => !prev)}
                    className="w-[20px] h-[20px] rounded-full flex items-center justify-center transition-colors shrink-0"
                    style={
                      agreePresale
                        ? { backgroundColor: activeTheme.accentBg }
                        : { border: '1.5px solid #8e9ec7' }
                    }
                  >
                    {agreePresale && <Check className="w-3.5 h-3.5 text-[#1f2433] stroke-[3]" />}
                  </button>
                  <span className="text-[#f9593b] text-[12.5px]">I agree</span>
                  <button
                    type="button"
                    onClick={() => setShowPresaleRules(true)}
                    className="text-[#ff6a73] text-[12.5px] font-semibold underline-offset-2 hover:underline"
                  >
                    《Pre-sale rules》
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_1.65fr] h-[48px] border-t border-[#efe3dc]">
                <button
                  type="button"
                  disabled={isSubmittingBet}
                  onClick={() => setBetDraft(null)}
                  className="bg-[#fff4ef] text-[#f9593b] text-[14.5px] font-semibold active:brightness-95 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmittingBet || isLocked}
                  onClick={handleConfirmBet}
                  className="text-[#1f2433] text-[14.5px] font-bold active:brightness-95 transition-all disabled:opacity-60"
                  style={{ backgroundColor: activeTheme.accentBg }}
                >
                  {isSubmittingBet
                    ? 'Placing bet...'
                    : `Total amount ₹${totalBetCost.toFixed(2)}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* HOW TO PLAY RULES MODAL (DMX CLUB Branded)                               */}
        {/* ===================================================================== */}
        {showHowToPlay && (
          <div
            className="fixed inset-0 z-[105] bg-black/70 flex items-center justify-center px-5 animate-backdrop-fade"
            onClick={() => setShowHowToPlay(false)}
          >
            <div
              className="w-full max-w-[356px] rounded-[16px] bg-[#ffffff] border border-white/15 overflow-hidden shadow-2xl animate-modal-pop"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-[48px] bg-gradient-to-r from-[#ff7e52] to-[#f2492d] px-4 flex items-center justify-between">
                <span className="text-white text-[15.5px] font-bold">DMX CLUB WinGo Rules</span>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="text-white/90 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 max-h-[68vh] overflow-y-auto space-y-3 text-[12.5px] leading-relaxed text-[#f9593b]">
                <p>
                  <strong className="text-[#1f2433]">Official Live Win-Go Sync:</strong> Every DMX CLUB
                  WinGo round (30sec, 1 Min, 3 Min, 5 Min) syncs in real time with the official live
                  Win-Go draw feed. All players receive the exact official Period ID, countdown timer,
                  winning number (0–9), color, and Big/Small result.
                </p>
                <p>
                  <strong className="text-[#1f2433]">5-Second Lockout:</strong> The final 5 seconds of each
                  period pause betting so results can be finalized fairly without manipulation.
                </p>
                <p>
                  <strong className="text-[#1f2433]">Service Fee (Tax):</strong> A 2% platform service fee
                  applies to every bet. For example, a ₹100 bet deducts ₹2 tax, leaving ₹98 as contract
                  amount after tax.
                </p>
                <div className="rounded-[10px] bg-[#faf5f2] border border-[#efe3dc] p-3 space-y-1.5">
                  <div className="text-[#1f2433] font-bold text-[12.5px] mb-1">Payout Multipliers</div>
                  <div className="flex justify-between">
                    <span className="text-[#4a5163]">Number (0 – 9)</span>
                    <span className="text-[#22d074] font-bold">8.8x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4a5163]">Big (5–9) / Small (0–4)</span>
                    <span className="text-[#ffb338] font-bold">1.92x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4a5163]">Green (1,3,7,9) / Red (2,4,6,8)</span>
                    <span className="text-[#f9593b] font-bold">1.92x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4a5163]">Green on 5 / Red on 0 (Split)</span>
                    <span className="text-[#c57aff] font-bold">1.5x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4a5163]">Violet (0 or 5)</span>
                    <span className="text-[#c57aff] font-bold">3.8x</span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#faf5f2] border-t border-[#efe3dc] flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="w-[160px] h-[38px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[14px] font-bold active:scale-95 transition-transform"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* PRE-SALE RULES MODAL (DMX CLUB Branded)                                  */}
        {/* ===================================================================== */}
        {showPresaleRules && (
          <div
            className="fixed inset-0 z-[110] bg-black/70 flex items-center justify-center px-5 animate-backdrop-fade"
            onClick={() => setShowPresaleRules(false)}
          >
            <div
              className="w-full max-w-[350px] rounded-[16px] bg-[#ffffff] border border-white/15 overflow-hidden shadow-2xl animate-modal-pop"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-[46px] bg-gradient-to-r from-[#ff7e52] to-[#f2492d] px-4 flex items-center justify-between">
                <span className="text-white text-[15px] font-bold">DMX CLUB Pre-sale Rules</span>
                <button
                  type="button"
                  onClick={() => setShowPresaleRules(false)}
                  className="text-white/90 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 text-[12.5px] leading-relaxed text-[#f9593b] space-y-2.5 max-h-[60vh] overflow-y-auto">
                <p>
                  In order to protect the legitimate rights and interests of users participating in
                  DMX CLUB WinGo pre-sale orders and maintain fair 24/7 operation, these rules apply to
                  all submitted rounds.
                </p>
                <p>
                  1. Every order receives a unique DMX CLUB order number beginning with <strong className="text-[#1f2433]">W</strong> and is
                  permanently locked once submitted before the 5-second cutoff.
                </p>
                <p>
                  2. A 2% handling tax is deducted at purchase time; winning returns are calculated
                  strictly on the contract amount after tax using the server-authoritative RNS draw.
                </p>
                <p>
                  3. Opposite-side hedging on the same period is automatically detected by DMX CLUB risk
                  controls and does not count toward wagering turnover.
                </p>
              </div>
              <div className="p-3 bg-[#faf5f2] border-t border-[#efe3dc] flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowPresaleRules(false)}
                  className="w-[150px] h-[36px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[13.5px] font-bold active:scale-95 transition-transform"
                >
                  I know
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* WIN / LOSE RESULT POPUP MODAL                                         */}
        {/* ===================================================================== */}
        {resultModalData && (
          <WinGoResultModal
            data={resultModalData}
            onClose={() => setResultModalData(null)}
          />
        )}
      </div>
    </div>
  );
};
