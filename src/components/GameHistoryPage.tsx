import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import { BET_HISTORY_TABS, WINGO_BALL_IMAGES } from '../shared/financeTypes';
import type { BetHistoryTabKey, GameBetRecord, WinGoBetRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration } from './SharedIcons';

interface GameHistoryPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const BetTabSvgIcon: React.FC<{ tab: BetHistoryTabKey; active: boolean }> = ({ tab, active }) => {
  const fill = active ? '#ffffff' : '#8ea2d6';
  const accent = active ? '#1b8cff' : '#1b2256';
  switch (tab) {
    case 'Lottery':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill={fill} />
          <circle cx="12" cy="12" r="4.2" fill={accent} />
          <circle cx="12" cy="10.8" r="1.1" fill={fill} />
          <circle cx="12" cy="13.4" r="1.2" fill={fill} />
        </svg>
      );
    case 'Casino':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="6" width="18" height="13" rx="3" fill={fill} />
          <path d="M8 3.5l4 2.5 4-2.5" stroke={fill} strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12.5" r="2.8" fill={accent} />
        </svg>
      );
    case 'Fishing':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="11" cy="12" rx="7" ry="4.5" fill={fill} />
          <polygon points="17,12 22,8.5 22,15.5" fill={fill} />
          <circle cx="8" cy="11.2" r="1.1" fill={accent} />
        </svg>
      );
    case 'Rummy':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="5" y="3.5" width="12" height="17" rx="2.5" fill={fill} />
          <path d="M11 8.5l2.5 3.5L11 15.5 8.5 12 11 8.5z" fill={accent} />
        </svg>
      );
    case 'Original':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="12,3 14.8,9 21,9.7 16.4,14 17.6,20.5 12,17.2 6.4,20.5 7.6,14 3,9.7 9.2,9" fill={fill} />
        </svg>
      );
    case 'Slots':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="6" width="18" height="12" rx="2.5" fill={fill} />
          <path d="M9 6v12M15 6v12" stroke={accent} strokeWidth="1.6" />
        </svg>
      );
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill={fill} />
          <polygon points="12,7 15.5,10 14,14.5 10,14.5 8.5,10" fill={accent} />
        </svg>
      );
  }
};

const TimelineDotSvg: React.FC = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true" className="shrink-0">
    <circle cx="7" cy="7" r="5.5" stroke="#f9593b" strokeWidth="1.3" fill="#ffffff" />
    <circle cx="7" cy="7" r="2.7" fill="#f9593b" />
  </svg>
);

function getWinGoColorBadge(resultColors: WinGoBetRecord['resultColors']) {
  const hasViolet = resultColors.includes('Violet');
  const hasGreen = resultColors.includes('Green');
  const hasRed = resultColors.includes('Red');

  if (hasViolet && hasGreen) {
    return {
      label: 'Violet Green',
      style: { background: 'linear-gradient(115deg, #18b660 47%, #c026d3 53%)' },
    };
  }
  if (hasViolet && hasRed) {
    return {
      label: 'Violet Red',
      style: { background: 'linear-gradient(115deg, #ef4444 47%, #c026d3 53%)' },
    };
  }
  if (hasGreen) {
    return {
      label: 'Green',
      style: { backgroundColor: '#18b660' },
    };
  }
  if (hasRed) {
    return {
      label: 'Red',
      style: { backgroundColor: '#ef4444' },
    };
  }
  return {
    label: 'Violet',
    style: { backgroundColor: '#a855f7' },
  };
}

function formatWinGoIntervalShort(bet: WinGoBetRecord): string {
  if (bet.intervalLabel) return bet.intervalLabel;
  if (bet.interval === '30s') return 'WinGo 30s';
  if (bet.interval === '1m') return 'WinGo 1Min';
  if (bet.interval === '3m') return 'WinGo 3Min';
  if (bet.interval === '5m') return 'WinGo 5Min';
  return 'WinGo';
}

export const GameHistoryPage: React.FC<GameHistoryPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<BetHistoryTabKey>('Lottery');
  const [selectedGame, setSelectedGame] = useState<string>('Win Go');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [bets, setBets] = useState<GameBetRecord[]>([]);
  const [winGoBets, setWinGoBets] = useState<WinGoBetRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  const currentTabConfig =
    BET_HISTORY_TABS.find((t) => t.id === activeTab) || BET_HISTORY_TABS[0];

  const isWinGoLotteryView = activeTab === 'Lottery' && selectedGame === 'Win Go';

  useEffect(() => {
    setSelectedGame(currentTabConfig.games[0]);
  }, [activeTab, currentTabConfig]);

  useEffect(() => {
    let active = true;
    const loadBets = async () => {
      setGlobalLoading(true);
      try {
        if (isWinGoLotteryView) {
          const res = await api.getWinGoMyBets();
          if (active) {
            let list = res.bets || [];
            if (selectedDate) {
              list = list.filter((b) => (b.orderTime || '').startsWith(selectedDate));
            }
            setWinGoBets(list);
          }
        } else {
          const res = await api.listBets({
            tab: activeTab,
            game: selectedGame,
            date: selectedDate || undefined,
          });
          if (active) {
            setBets(res.bets || []);
          }
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Failed to load bet history');
        }
      } finally {
        if (active) {
          setLoaded(true);
          setGlobalLoading(false);
        }
      }
    };
    loadBets();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedGame, selectedDate, isWinGoLotteryView]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Bet history */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Bet history</h1>
        </header>

        {/* Horizontal Category Tabs */}
        <div className="px-3 pt-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {BET_HISTORY_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 min-w-[86px] h-[52px] px-3 rounded-[8px] flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98] focus:outline-none ${
                    active
                      ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                      : 'bg-[#ffffff] text-[#6d7485]'
                  }`}
                >
                  <BetTabSvgIcon tab={tab.id} active={active} />
                  <span className="text-[11.5px] font-medium leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2 Filter Dropdowns: Game Select | Date Picker */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="relative">
              <select
                value={selectedGame}
                onChange={(e) => setSelectedGame(e.target.value)}
                aria-label="Filter by game"
                className="w-full h-[40px] rounded-[7px] bg-[#ffffff] pl-3.5 pr-8 text-[13px] text-[#4a5163] appearance-none focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
              >
                {currentTabConfig.games.map((g) => (
                  <option key={g} value={g} className="bg-[#faf5f2] text-[#1f2433]">
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#6d7485] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Choose a date"
                className="w-full h-[40px] rounded-[7px] bg-[#ffffff] pl-3.5 pr-8 text-[13px] text-[#4a5163] focus:outline-none focus:ring-1 focus:ring-[#f9593b] [color-scheme:dark]"
              />
              {!selectedDate && (
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-[#6d7485] bg-[#ffffff] pr-4">
                  Choose a date
                </span>
              )}
              <ChevronDown className="w-4 h-4 text-[#6d7485] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Bet History Cards */}
        <div className="px-3 pt-3.5 flex-1 flex flex-col gap-3">
          {isWinGoLotteryView ? (
            winGoBets.length > 0 ? (
              <>
                {winGoBets.map((bet) => {
                  const isWin = bet.status === 'Success';
                  const isPending = bet.status === 'Pending';
                  const statusLabel = isPending ? 'Pending' : isWin ? 'Win' : 'Lose';
                  const statusColorClass = isPending
                    ? 'text-[#f9593b]'
                    : isWin
                    ? 'text-[#22c55e]'
                    : 'text-[#f59f2a]';

                  const actualAmount = Number(bet.amountAfterTax ?? bet.purchaseAmount * 0.98);
                  const handlingFee = Number(bet.tax ?? bet.purchaseAmount * 0.02);
                  const winnings = Number(bet.payoutAmount ?? 0);
                  const profitLoss = isPending
                    ? 0
                    : isWin
                    ? Number((winnings - bet.purchaseAmount).toFixed(2))
                    : Number((-bet.purchaseAmount).toFixed(2));
                  const profitLossText = isPending
                    ? '₹0.00'
                    : profitLoss >= 0
                    ? `+₹${profitLoss.toFixed(2)}`
                    : `-₹${Math.abs(profitLoss).toFixed(2)}`;

                  const colorBadge =
                    bet.resultColors && bet.resultColors.length > 0
                      ? getWinGoColorBadge(bet.resultColors)
                      : null;

                  const detailRows: Array<{ label: string; value: string; accent?: boolean }> = [
                    { label: 'Type', value: formatWinGoIntervalShort(bet) },
                    { label: 'Period', value: bet.period },
                    { label: 'Order number', value: bet.orderNumber },
                    { label: 'Select', value: bet.selection, accent: true },
                    { label: 'Total bet', value: `₹${bet.purchaseAmount.toFixed(2)}` },
                  ];

                  return (
                    <div
                      key={bet.orderNumber}
                      className="rounded-[12px] bg-[#ffffff] border border-[#efe3dc]/80 p-3.5 shadow-[0_6px_18px_rgba(8,14,44,0.38)]"
                    >
                      {/* Top Header: Win Go + Timestamp | Win / Lose */}
                      <div className="flex items-start justify-between gap-2 pb-3">
                        <div>
                          <h3 className="text-[#1f2433] text-[15.5px] font-bold leading-tight tracking-tight">
                            Win Go
                          </h3>
                          <p className="text-[#6d7485] text-[11.5px] mt-1 tabular-nums">
                            {bet.orderTime}
                          </p>
                        </div>
                        <span className={`text-[14px] font-semibold ${statusColorClass}`}>
                          {statusLabel}
                        </span>
                      </div>

                      {/* Vertical Timeline Details List */}
                      <div className="relative flex flex-col gap-2">
                        <div
                          className="absolute left-[6px] top-[8px] bottom-[8px] border-l border-dashed border-[#f9593b]/45 pointer-events-none"
                          aria-hidden="true"
                        />
                        {detailRows.map((row) => (
                          <div
                            key={row.label}
                            className="relative flex items-center justify-between gap-3 text-[12.5px] leading-snug"
                          >
                            <div className="flex items-center gap-2 shrink-0">
                              <TimelineDotSvg />
                              <span className="text-[#4a5163] font-normal">{row.label}</span>
                            </div>
                            <span
                              className={`text-right truncate tabular-nums ${
                                row.accent
                                  ? 'text-[#f9593b] font-medium'
                                  : 'text-[#1f2433] font-medium'
                              }`}
                            >
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Dashed Separator */}
                      <div className="my-3.5 border-t border-dashed border-[#efe3dc]" />

                      {/* Lottery Results Section */}
                      <div className="relative flex flex-col gap-2.5">
                        <div
                          className="absolute left-[6px] top-[9px] bottom-[10px] border-l border-dashed border-[#f9593b]/45 pointer-events-none"
                          aria-hidden="true"
                        />
                        <div className="relative flex items-center gap-2">
                          <TimelineDotSvg />
                          <span className="text-[#1f2433] text-[13.5px] font-semibold">
                            Lottery results
                          </span>
                        </div>

                        <div className="relative flex items-center gap-2">
                          <TimelineDotSvg />
                          {bet.resultNumber !== null && bet.resultNumber !== undefined ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              <img
                                src={WINGO_BALL_IMAGES[bet.resultNumber] || WINGO_BALL_IMAGES[0]}
                                alt={`Ball ${bet.resultNumber}`}
                                draggable={false}
                                referrerPolicy="no-referrer"
                                className="w-[26px] h-[26px] object-contain shrink-0 select-none"
                              />
                              {bet.resultSize && (
                                <span
                                  className={`h-[24px] min-w-[54px] px-2.5 rounded-[5px] inline-flex items-center justify-center text-white text-[12px] font-semibold ${
                                    bet.resultSize === 'Big' ? 'bg-[#f59f2a]' : 'bg-[#f9593b]'
                                  }`}
                                >
                                  {bet.resultSize}
                                </span>
                              )}
                              {colorBadge && (
                                <span
                                  style={colorBadge.style}
                                  className="h-[24px] px-2.5 rounded-[5px] inline-flex items-center justify-center text-[#1f2433] text-[12px] font-semibold shadow-sm"
                                >
                                  {colorBadge.label}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-[5px] bg-[#faf5f2] border border-[#efe3dc] text-[#6d7485] text-[11.5px]">
                              Waiting for draw
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 2x2 Summary Metric Tiles (Actual amount / Winnings / Handling fee / Profit/loss) */}
                      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                        <div className="rounded-[8px] bg-[#faf5f2] border border-[#efe3dc]/70 py-2.5 px-2 text-center">
                          <div className="text-[#1f2433] text-[13.5px] font-semibold tabular-nums">
                            ₹{actualAmount.toFixed(2)}
                          </div>
                          <div className="text-[#6d7485] text-[11px] mt-0.5">Actual amount</div>
                        </div>

                        <div className="rounded-[8px] bg-[#faf5f2] border border-[#efe3dc]/70 py-2.5 px-2 text-center">
                          <div className="text-[#1f2433] text-[13.5px] font-semibold tabular-nums">
                            ₹{winnings.toFixed(2)}
                          </div>
                          <div className="text-[#6d7485] text-[11px] mt-0.5">Winnings</div>
                        </div>

                        <div className="rounded-[8px] bg-[#faf5f2] border border-[#efe3dc]/70 py-2.5 px-2 text-center">
                          <div className="text-[#1f2433] text-[13.5px] font-semibold tabular-nums">
                            ₹{handlingFee.toFixed(2)}
                          </div>
                          <div className="text-[#6d7485] text-[11px] mt-0.5">Handling fee</div>
                        </div>

                        <div className="rounded-[8px] bg-[#faf5f2] border border-[#efe3dc]/70 py-2.5 px-2 text-center">
                          <div
                            className={`text-[13.5px] font-bold tabular-nums ${
                              isPending
                                ? 'text-[#f5b942]'
                                : profitLoss >= 0
                                ? 'text-[#22c55e]'
                                : 'text-[#ff5c6c]'
                            }`}
                          >
                            {profitLossText}
                          </div>
                          <div className="text-[#6d7485] text-[11px] mt-0.5">Profit/loss</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="py-2 text-center text-[#6d7485] text-[13px]">No more</div>
              </>
            ) : (
              loaded && (
                <div className="pt-4">
                  <EmptyScrollIllustration label="No data" />
                </div>
              )
            )
          ) : bets.length > 0 ? (
            <>
              {bets.map((bet) => {
                const isGain = bet.netProfit > 0 || bet.status === 'Win';
                const displayDelta =
                  bet.status === 'Pending'
                    ? 'Pending'
                    : isGain
                    ? `+₹${Math.abs(bet.netProfit > 0 ? bet.netProfit : bet.payoutAmount).toFixed(2)}`
                    : `-₹${Math.abs(bet.netProfit < 0 ? bet.netProfit : bet.betAmount).toFixed(2)}`;

                return (
                  <div
                    key={bet.id}
                    className="rounded-[10px] bg-[#ffffff] overflow-hidden shadow-md border border-[#efe3dc]/60"
                  >
                    <div className="bg-[#fff4ef] px-3.5 py-2.5 flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-[5px] bg-[#18b660] text-white text-[12px] font-semibold tracking-wide">
                        {bet.gameName}
                      </span>
                      <span
                        className={`text-[12.5px] font-semibold ${
                          bet.status === 'Pending'
                            ? 'text-[#f5b942]'
                            : isGain
                            ? 'text-[#31d675]'
                            : 'text-[#ff6b72]'
                        }`}
                      >
                        {bet.status === 'Win' ? 'Gained' : bet.status === 'Loss' ? 'Loss' : 'Pending'}
                      </span>
                    </div>

                    <div className="p-3 flex flex-col gap-2 text-[12.5px]">
                      <div className="rounded-[6px] bg-[#faf5f2] px-3 py-2 flex items-center justify-between">
                        <span className="text-[#6d7485]">Bet amount</span>
                        <span className="text-[#1f2433] font-semibold">₹{bet.betAmount.toFixed(2)}</span>
                      </div>

                      <div className="rounded-[6px] bg-[#faf5f2] px-3 py-2 flex items-center justify-between">
                        <span className="text-[#6d7485]">Profit / Loss</span>
                        <span
                          className={`font-bold text-[13.5px] ${
                            bet.status === 'Pending'
                              ? 'text-[#f5b942]'
                              : isGain
                              ? 'text-[#22c55e]'
                              : 'text-[#ff5c6c]'
                          }`}
                        >
                          {displayDelta}
                        </span>
                      </div>

                      {bet.period && (
                        <div className="rounded-[6px] bg-[#faf5f2] px-3 py-2 flex items-center justify-between">
                          <span className="text-[#6d7485]">Period</span>
                          <span className="text-[#4a5163]">{bet.period}</span>
                        </div>
                      )}

                      <div className="rounded-[6px] bg-[#faf5f2] px-3 py-2 flex items-center justify-between">
                        <span className="text-[#6d7485]">Time</span>
                        <span className="text-[#4a5163]">{bet.createdAt}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="py-2 text-center text-[#6d7485] text-[13px]">No more</div>
            </>
          ) : (
            loaded && (
              <div className="pt-4">
                <EmptyScrollIllustration label="No data" />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
