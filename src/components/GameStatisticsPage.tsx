import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { GAME_STATS_CATEGORIES } from '../shared/financeTypes';
import type {
  GameCategoryStats,
  GameStatsCategoryKey,
  GameStatsRange,
} from '../shared/financeTypes';
import { api } from '../services/api';

interface GameStatisticsPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const RANGE_TABS: { id: GameStatsRange; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
];

const CategoryBlueSvgIcon: React.FC<{ category: GameStatsCategoryKey }> = ({ category }) => {
  switch (category) {
    case 'lottery':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="#f9593b" />
          <circle cx="12" cy="12" r="5" fill="#f9593b" />
          <text
            x="12"
            y="14.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8"
            fontWeight="700"
          >
            8
          </text>
        </svg>
      );
    case 'video':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="6.5" width="18" height="13" rx="3" fill="#f9593b" />
          <path d="M8.5 3.5L12 6.5l3.5-3" stroke="#f9593b" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="10,10.2 15.5,13 10,15.8" fill="#f9593b" />
        </svg>
      );
    case 'Slot':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2.5" y="6.5" width="19" height="11" rx="2.5" fill="#f9593b" />
          <rect x="5" y="9" width="4" height="6" rx="1" fill="#f9593b" />
          <rect x="10" y="9" width="4" height="6" rx="1" fill="#f9593b" />
          <rect x="15" y="9" width="4" height="6" rx="1" fill="#f9593b" />
          <text x="7" y="14" textAnchor="middle" fill="#ffffff" fontSize="5.5" fontWeight="700">
            7
          </text>
          <text x="12" y="14" textAnchor="middle" fill="#ffffff" fontSize="5.5" fontWeight="700">
            7
          </text>
          <text x="17" y="14" textAnchor="middle" fill="#ffffff" fontSize="5.5" fontWeight="700">
            7
          </text>
        </svg>
      );
    case 'Fish':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="11" cy="12" rx="7.5" ry="4.8" fill="#f9593b" />
          <polygon points="17.5,12 22.5,8 22.5,16" fill="#f9593b" />
          <circle cx="8" cy="11" r="1.2" fill="#f9593b" />
          <path d="M10.5 7.2L13 4.5l1 3" fill="#f9593b" />
        </svg>
      );
    case 'sport':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="#f9593b" />
          <polygon points="12,7.2 15.8,10 14.3,14.5 9.7,14.5 8.2,10" fill="#f9593b" />
          <path
            d="M12 7.2V3.5M15.8 10l3.5-1.2M14.3 14.5l2.2 3.2M9.7 14.5l-2.2 3.2M8.2 10L4.7 8.8"
            stroke="#f9593b"
            strokeWidth="1.2"
          />
        </svg>
      );
    default:
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="#f9593b" />
          <circle cx="12" cy="12" r="5" fill="#f9593b" />
          <circle cx="12" cy="5.5" r="1.3" fill="#ffffff" />
          <circle cx="12" cy="18.5" r="1.3" fill="#ffffff" />
          <circle cx="5.5" cy="12" r="1.3" fill="#ffffff" />
          <circle cx="18.5" cy="12" r="1.3" fill="#ffffff" />
        </svg>
      );
  }
};

export const GameStatisticsPage: React.FC<GameStatisticsPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [range, setRange] = useState<GameStatsRange>('today');
  const [totalBet, setTotalBet] = useState<number>(0);
  const [categories, setCategories] = useState<GameCategoryStats[]>(
    GAME_STATS_CATEGORIES.map((c) => ({
      category: c.key,
      totalBet: 0,
      betCount: 0,
      winningAmount: 0,
    }))
  );

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      setGlobalLoading(true);
      try {
        const res = await api.getGameStatistics(range);
        if (active) {
          setTotalBet(res.totalBet || 0);
          setCategories(
            res.categories && res.categories.length > 0
              ? res.categories
              : GAME_STATS_CATEGORIES.map((c) => ({
                  category: c.key,
                  totalBet: 0,
                  betCount: 0,
                  winningAmount: 0,
                }))
          );
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Failed to load game statistics');
        }
      } finally {
        if (active) {
          setGlobalLoading(false);
        }
      }
    };
    loadStats();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Game statistics (Exact match to Screenshot 7) */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Game statistics</h1>
        </header>

        <div className="px-3 pt-3.5 flex flex-col gap-3">
          {/* 4 Range Filter Pills: Today | Yesterday | This week | This month */}
          <div className="grid grid-cols-4 gap-2">
            {RANGE_TABS.map((tab) => {
              const active = range === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRange(tab.id)}
                  className={`h-[32px] rounded-full text-[12px] font-medium transition-all focus:outline-none ${
                    active
                      ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md'
                      : 'bg-[#ffffff] text-[#6d7485]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Big Orange Total Bet Card */}
          <div className="rounded-[10px] bg-[#ffffff] py-7 px-4 text-center shadow-md">
            <div className="text-[#f59f2a] text-[24px] font-bold tracking-tight leading-none">
              ₹{totalBet.toFixed(2)}
            </div>
            <div className="mt-2.5 text-[#6d7485] text-[13.5px] font-normal">Total bet</div>
          </div>

          {/* Exact 6-Category Breakdown Card with Blue SVG Icons & Left Dot Rail */}
          <div className="rounded-[10px] bg-[#ffffff] px-4 py-4 shadow-md flex flex-col gap-5">
            {categories.map((cat) => (
              <div key={cat.category}>
                {/* Category Header Row */}
                <div className="flex items-center gap-2.5 mb-2.5">
                  <CategoryBlueSvgIcon category={cat.category} />
                  <span className="text-[#1f2433] text-[15px] font-semibold tracking-tight">
                    {cat.category}
                  </span>
                </div>

                {/* Timeline Rail + 3 Metric Rows */}
                <div className="relative pl-6 flex flex-col gap-2.5 text-[13px]">
                  {/* Vertical connecting line */}
                  <span
                    className="absolute left-[11px] top-[9px] bottom-[9px] w-[1.5px] bg-[#fff4ef]/70"
                    aria-hidden="true"
                  />

                  {/* Row 1: Total bet */}
                  <div className="relative flex items-center justify-between">
                    <span
                      className="absolute -left-[18px] w-[10px] h-[10px] rounded-full border-2 border-[#f9593b] bg-[#faf5f2]"
                      aria-hidden="true"
                    />
                    <span className="text-[#6d7485]">Total bet</span>
                    <span className="text-[#1f2433] font-medium">₹{cat.totalBet.toFixed(2)}</span>
                  </div>

                  {/* Row 2: Number of bets */}
                  <div className="relative flex items-center justify-between">
                    <span
                      className="absolute -left-[18px] w-[10px] h-[10px] rounded-full border-2 border-[#f9593b] bg-[#faf5f2]"
                      aria-hidden="true"
                    />
                    <span className="text-[#6d7485]">Number of bets</span>
                    <span className="text-[#1f2433] font-medium">{cat.betCount}</span>
                  </div>

                  {/* Row 3: Winning amount */}
                  <div className="relative flex items-center justify-between">
                    <span
                      className="absolute -left-[18px] w-[10px] h-[10px] rounded-full border-2 border-[#f9593b] bg-[#faf5f2]"
                      aria-hidden="true"
                    />
                    <span className="text-[#6d7485]">Winning amount</span>
                    <span className="text-[#f9593b] font-medium">
                      ₹{cat.winningAmount.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
