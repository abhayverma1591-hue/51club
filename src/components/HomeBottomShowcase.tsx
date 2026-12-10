import React, { useEffect, useMemo, useState } from 'react';

interface HomeBottomShowcaseProps {
  onOpenLanguage: () => void;
  onOpenAnnouncement: () => void;
  onOpenCustomerService: () => void;
  onOpenBeginnersGuide: () => void;
  onOpenAboutUs: () => void;
}

interface LiveWinItem {
  id: string;
  maskedName: string;
  gameLabel: string;
  gameSrc: string;
  gameFallbackSrc: string;
  gameAlt: string;
  amount: number;
}

interface EarningsRankEntry {
  rank: number;
  maskedName: string;
  amount: number;
}

const LEADERBOARD_AVATAR_URL = '/assets/aistudio/1-Cz2mt-nl_a6662edb.png';
const WINGO_CARD_IMG_URL = '/assets/aistudio/lotterycategory_202609291944164dsd_a1b1101b.png';

const WINGO_GAME_TILES = [
  {
    label: 'WinGo 30sec',
    src: WINGO_CARD_IMG_URL,
    fallback: WINGO_CARD_IMG_URL,
    alt: 'WinGo 30sec',
  },
  {
    label: 'WinGo 1Min',
    src: WINGO_CARD_IMG_URL,
    fallback: WINGO_CARD_IMG_URL,
    alt: 'WinGo 1Min',
  },
  {
    label: 'WinGo 3Min',
    src: WINGO_CARD_IMG_URL,
    fallback: WINGO_CARD_IMG_URL,
    alt: 'WinGo 3Min',
  },
];

const MASKED_PREFIXES = ['Mem***', 'Mem***', 'Mem***', 'Mem***', 'Shi***', 'Raj***', 'Dev***'];
const MASKED_SUFFIX_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0 || 135792468;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function getCurrentIstDateKey(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function randomMaskedName(rng: () => number): string {
  const prefix = MASKED_PREFIXES[Math.floor(rng() * MASKED_PREFIXES.length)];
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += MASKED_SUFFIX_CHARS[Math.floor(rng() * MASKED_SUFFIX_CHARS.length)];
  }
  return `${prefix}${suffix}`;
}

function formatInrAmount(val: number): string {
  return `₹${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function generateDailyLeaderboard(dateKey: string): EarningsRankEntry[] {
  const rng = createSeededRng(`dmxclub_daily_chart_${dateKey}`);
  const no1 = Math.round((145000000 + rng() * 195000000) * 100) / 100;
  const no2 = Math.round((18500000 + rng() * 19500000) * 100) / 100;
  const no3 = Math.round((6800000 + rng() * 4800000) * 100) / 100;

  const restAmounts: number[] = [];
  let cursor = no3 * (0.68 + rng() * 0.14);
  for (let i = 4; i <= 10; i++) {
    cursor = Math.max(1150000, cursor - (420000 + rng() * 880000));
    restAmounts.push(Math.round(cursor * 100) / 100);
  }

  const allAmounts = [no1, no2, no3, ...restAmounts];
  return allAmounts.map((amount, idx) => ({
    rank: idx + 1,
    maskedName: randomMaskedName(rng),
    amount,
  }));
}

let liveWinSeq = 1;
function createLiveWinItem(): LiveWinItem {
  liveWinSeq += 1;
  const tile = WINGO_GAME_TILES[Math.floor(Math.random() * WINGO_GAME_TILES.length)];
  const tiers = [
    () => 35 + Math.random() * 580,
    () => 620 + Math.random() * 4200,
    () => 4800 + Math.random() * 19500,
  ];
  const picker = tiers[Math.floor(Math.random() * tiers.length)];
  const amount = Math.round(picker() * 100) / 100;

  const prefix = MASKED_PREFIXES[Math.floor(Math.random() * MASKED_PREFIXES.length)];
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += MASKED_SUFFIX_CHARS[Math.floor(Math.random() * MASKED_SUFFIX_CHARS.length)];
  }

  return {
    id: `lw_${Date.now()}_${liveWinSeq}`,
    maskedName: `${prefix}${suffix}`,
    gameLabel: tile.label,
    gameSrc: tile.src,
    gameFallbackSrc: tile.fallback,
    gameAlt: tile.alt,
    amount,
  };
}

const PodiumCrownBadge: React.FC<{
  rank: 1 | 2 | 3;
}> = ({ rank }) => {
  const isFirst = rank === 1;
  const isSecond = rank === 2;
  const crownFill = isFirst ? '#ffd447' : isSecond ? '#b5d6ff' : '#ffbfa0';
  const crownStroke = isFirst ? '#e08e0b' : isSecond ? '#5b8de8' : '#e07a52';
  const wingFill = isFirst ? '#ffdc6b' : isSecond ? '#cde2ff' : '#ffd5b8';
  const ringBorder = isFirst ? 'border-[#ffe27a]' : isSecond ? 'border-[#d6e7ff]' : 'border-[#ffd8bd]';
  const pillBg = isFirst
    ? 'bg-gradient-to-r from-[#ffe699] to-[#ffcf56] text-[#9b4b00]'
    : isSecond
    ? 'bg-gradient-to-r from-[#e6f0ff] to-[#c7ddff] text-[#2c5aa0]'
    : 'bg-gradient-to-r from-[#ffe5d4] to-[#ffc8a8] text-[#9c4221]';

  return (
    <div className="relative flex flex-col items-center">
      {/* Crown */}
      <svg
        width={isFirst ? 28 : 22}
        height={isFirst ? 20 : 16}
        viewBox="0 0 28 20"
        fill="none"
        className="-mb-1.5 z-20 drop-shadow-sm"
        aria-hidden="true"
      >
        <path
          d="M3 16L1.5 5.5L8.5 10.5L14 2.5L19.5 10.5L26.5 5.5L25 16H3Z"
          fill={crownFill}
          stroke={crownStroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="2.5" r="1.7" fill="#ffffff" />
      </svg>

      {/* Winged Avatar Circle */}
      <div className="relative flex items-center justify-center">
        {/* Left & Right Wings */}
        <svg
          width={isFirst ? 86 : 70}
          height={isFirst ? 40 : 32}
          viewBox="0 0 90 40"
          fill="none"
          className="absolute pointer-events-none"
          aria-hidden="true"
        >
          <path d="M26 15C16 12 7 14 3 19C9 21 14 22 22 21L26 15Z" fill={wingFill} opacity="0.92" />
          <path d="M24 22C15 22 8 24 6 29C12 29 17 28 24 26L24 22Z" fill={wingFill} opacity="0.75" />
          <path d="M64 15C74 12 83 14 87 19C81 21 76 22 68 21L64 15Z" fill={wingFill} opacity="0.92" />
          <path d="M66 22C75 22 82 24 84 29C78 29 73 28 66 26L66 22Z" fill={wingFill} opacity="0.75" />
        </svg>

        <div
          className={`relative z-10 rounded-full overflow-hidden border-[2.5px] ${ringBorder} shadow-md bg-white ${
            isFirst ? 'w-[48px] h-[48px]' : 'w-[40px] h-[40px]'
          }`}
        >
          <img
            src={LEADERBOARD_AVATAR_URL}
            alt={`Rank ${rank}`}
            draggable={false}
            className="w-full h-full object-cover block select-none"
          />
        </div>
      </div>

      {/* NO.1 / NO.2 / NO.3 Ribbon Tag */}
      <span
        className={`relative z-20 -mt-2 px-2.5 py-[1.5px] rounded-full text-[9.5px] font-extrabold leading-tight shadow-sm ${pillBg}`}
      >
        NO.{rank}
      </span>
    </div>
  );
};

export const HomeBottomShowcase: React.FC<HomeBottomShowcaseProps> = ({
  onOpenCustomerService,
}) => {
  const [liveWins, setLiveWins] = useState<LiveWinItem[]>(() =>
    Array.from({ length: 6 }, () => createLiveWinItem())
  );
  const [isSliding, setIsSliding] = useState(false);
  const [dailyDateKey, setDailyDateKey] = useState(() => getCurrentIstDateKey());

  // Smooth horizontal live feed for Winning information
  useEffect(() => {
    let resetTimer: number | null = null;
    const interval = window.setInterval(() => {
      setIsSliding(true);
      resetTimer = window.setTimeout(() => {
        setLiveWins((prev) => [...prev.slice(1), createLiveWinItem()]);
        setIsSliding(false);
      }, 480);
    }, 2600);

    return () => {
      window.clearInterval(interval);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, []);

  // Automatically refresh Today's earnings chart when IST day changes
  useEffect(() => {
    const dayCheck = window.setInterval(() => {
      const nextKey = getCurrentIstDateKey();
      setDailyDateKey((prev) => (prev === nextKey ? prev : nextKey));
    }, 30_000);
    return () => window.clearInterval(dayCheck);
  }, []);

  const earningsChart = useMemo(() => generateDailyLeaderboard(dailyDateKey), [dailyDateKey]);
  const rank1 = earningsChart[0];
  const rank2 = earningsChart[1];
  const rank3 = earningsChart[2];
  const restRanks = earningsChart.slice(3);

  return (
    <div className="px-3 pb-24">
      {/* ================================================================= */}
      {/* 1. WINNING INFORMATION (HORIZONTAL LIVE CARDS)                    */}
      {/* ================================================================= */}
      <section className="mt-5">
        <h2 className="text-[#1f2433] text-[16.5px] font-bold tracking-tight leading-none mb-2.5">
          Winning information
        </h2>

        <div className="overflow-hidden relative select-none">
          <div
            className="flex items-center gap-2.5"
            style={{
              transform: isSliding ? 'translateX(-166px)' : 'translateX(0px)',
              transition: isSliding ? 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
            }}
          >
            {liveWins.map((item) => (
              <div
                key={item.id}
                className="w-[156px] shrink-0 rounded-[10px] bg-white px-2.5 py-2 flex items-center gap-2 shadow-[0_2px_8px_rgba(30,36,51,0.06)] border border-[#f2e8e3]"
              >
                <div className="w-[34px] h-[42px] rounded-[7px] overflow-hidden shrink-0 bg-[#ff875c]">
                  <img
                    src={item.gameSrc}
                    alt={item.gameAlt}
                    draggable={false}
                    className="w-full h-full object-cover block select-none"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col">
                  <span className="text-[#232836] text-[11px] font-semibold leading-tight truncate">
                    {item.gameLabel}
                  </span>
                  <span className="text-[#f59e0b] text-[12px] font-bold tabular-nums leading-tight mt-0.5 truncate">
                    {formatInrAmount(item.amount)}
                  </span>
                  <span className="text-[#8e95a5] text-[10.5px] font-normal leading-tight mt-0.5 truncate">
                    {item.maskedName}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. TODAY'S EARNINGS CHART (TOP 3 PODIUM + RANKS 4-10 WHITE LIST)  */}
      {/* ================================================================= */}
      <section className="mt-5">
        <h2 className="text-[#1f2433] text-[16.5px] font-bold tracking-tight leading-none mb-3.5">
          Today&apos;s earnings chart
        </h2>

        {/* Top 3 Ribbon-Shield Podium Cards */}
        <div className="grid grid-cols-3 items-end gap-2 select-none pt-3">
          {/* NO.2 Left */}
          <div
            className="relative rounded-t-[10px] pt-2 pb-5 px-1.5 flex flex-col items-center justify-between text-center bg-gradient-to-b from-[#8db4fa] via-[#a9c5fc] to-[#cadbff] shadow-sm min-h-[156px]"
            style={{ clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)' }}
          >
            <PodiumCrownBadge rank={2} />
            <div className="mt-1.5 w-full">
              <div className="text-white text-[11px] font-semibold truncate">{rank2.maskedName}</div>
              <div className="text-white text-[10.5px] font-bold tabular-nums truncate mt-0.5">
                {formatInrAmount(rank2.amount)}
              </div>
            </div>
            <span className="text-white/85 text-[24px] font-black italic leading-none mt-1">2</span>
          </div>

          {/* NO.1 Center */}
          <div
            className="relative -mt-3 rounded-t-[10px] pt-2.5 pb-6 px-1.5 flex flex-col items-center justify-between text-center bg-gradient-to-b from-[#ff7b52] via-[#fb8054] to-[#f89468] shadow-md min-h-[176px]"
            style={{ clipPath: 'polygon(0 0, 100% 0, 100% 88%, 50% 100%, 0 88%)' }}
          >
            <PodiumCrownBadge rank={1} />
            <div className="mt-1.5 w-full">
              <div className="text-white text-[11.5px] font-bold truncate">{rank1.maskedName}</div>
              <div className="text-white text-[10.5px] font-bold tabular-nums truncate mt-0.5">
                {formatInrAmount(rank1.amount)}
              </div>
            </div>
            <span className="text-white text-[28px] font-black italic leading-none mt-1">1</span>
          </div>

          {/* NO.3 Right */}
          <div
            className="relative rounded-t-[10px] pt-2 pb-5 px-1.5 flex flex-col items-center justify-between text-center bg-gradient-to-b from-[#f9b54c] via-[#fccb68] to-[#fde494] shadow-sm min-h-[156px]"
            style={{ clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)' }}
          >
            <PodiumCrownBadge rank={3} />
            <div className="mt-1.5 w-full">
              <div className="text-white text-[11px] font-semibold truncate">{rank3.maskedName}</div>
              <div className="text-white text-[10.5px] font-bold tabular-nums truncate mt-0.5">
                {formatInrAmount(rank3.amount)}
              </div>
            </div>
            <span className="text-white/85 text-[24px] font-black italic leading-none mt-1">3</span>
          </div>
        </div>

        {/* Ranks 4 to 10 in Clean White Card */}
        <div className="mt-3 rounded-[12px] bg-white px-3.5 py-1 shadow-[0_2px_10px_rgba(30,36,51,0.05)] border border-[#f2e8e3] divide-y divide-[#f4ede9] select-none">
          {restRanks.map((entry) => (
            <div
              key={entry.rank}
              className="py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 text-center text-[#ef4444] text-[14px] font-black italic tabular-nums shrink-0">
                  {entry.rank}
                </span>
                <div className="w-[34px] h-[34px] rounded-full overflow-hidden shrink-0 border border-[#f0e6e1] bg-[#f7f2ef]">
                  <img
                    src={LEADERBOARD_AVATAR_URL}
                    alt={entry.maskedName}
                    draggable={false}
                    className="w-full h-full object-cover block select-none"
                  />
                </div>
                <span className="text-[#232836] text-[12.5px] font-medium truncate">
                  {entry.maskedName}
                </span>
              </div>

              <span className="text-[#e5a01d] text-[12.5px] font-semibold tabular-nums shrink-0">
                {formatInrAmount(entry.amount)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. +18, TELEGRAM, WHATSAPP ICONS & FAIR PLAY NOTICE               */}
      {/* ================================================================= */}
      <section className="mt-4">
        <div className="flex items-center justify-around py-3.5 border-b border-[#efe6e1]">
          {/* +18 Circular Coral Badge */}
          <span className="w-[38px] h-[38px] rounded-full bg-gradient-to-b from-[#ff7a4e] to-[#f44f32] text-white text-[13px] font-bold flex items-center justify-center shadow-sm select-none">
            +18
          </span>

          {/* Telegram Circular Icon */}
          <button
            type="button"
            onClick={onOpenCustomerService}
            aria-label="Telegram Support"
            className="w-[38px] h-[38px] rounded-full bg-[#1fa2e8] text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform focus:outline-none"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M20.6 4.4L3.4 11.1C2.2 11.6 2.2 12.3 3.2 12.6L7.6 14L17.8 7.6C18.3 7.3 18.7 7.5 18.4 7.8L10.1 15.3L9.8 19.7C10.3 19.7 10.5 19.5 10.8 19.2L13 17.1L17.5 20.4C18.3 20.9 18.9 20.6 19.1 19.6L21.9 6.1C22.2 4.9 21.5 4.1 20.6 4.4Z"
                fill="#FFFFFF"
              />
            </svg>
          </button>

          {/* WhatsApp Circular Icon */}
          <button
            type="button"
            onClick={onOpenCustomerService}
            aria-label="WhatsApp Support"
            className="w-[38px] h-[38px] rounded-full bg-[#22c55e] text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform focus:outline-none"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3C7.03 3 3 7.03 3 12C3 13.76 3.51 15.4 4.38 16.79L3.2 20.8L7.33 19.65C8.69 20.45 10.29 20.92 12 20.92C16.97 20.92 21 16.97 21 12C21 7.03 16.97 3 12 3ZM16.45 15.18C16.26 15.72 15.35 16.21 14.9 16.28C14.5 16.34 14 16.37 13.45 16.19C13.11 16.08 12.67 15.93 12.11 15.69C9.76 14.67 8.23 12.28 8.11 12.12C7.99 11.96 7.15 10.85 7.15 9.7C7.15 8.55 7.75 7.98 7.96 7.75C8.17 7.52 8.42 7.46 8.58 7.46C8.74 7.46 8.89 7.47 9.03 7.47C9.17 7.48 9.36 7.42 9.55 7.87C9.74 8.33 10.2 9.48 10.26 9.6C10.32 9.72 10.36 9.86 10.28 10.02C10.2 10.18 10.16 10.28 10.04 10.42C9.92 10.56 9.79 10.73 9.68 10.84C9.56 10.96 9.44 11.09 9.58 11.33C9.72 11.57 10.2 12.35 10.91 12.98C11.82 13.79 12.59 14.04 12.83 14.16C13.07 14.28 13.21 14.26 13.35 14.1C13.49 13.94 13.95 13.4 14.11 13.16C14.27 12.92 14.43 12.96 14.65 13.04C14.87 13.12 16.03 13.69 16.27 13.81C16.51 13.93 16.67 13.99 16.73 14.09C16.79 14.19 16.79 14.64 16.45 15.18Z"
                fill="#FFFFFF"
              />
            </svg>
          </button>
        </div>

        {/* Fair-play Notes */}
        <div className="mt-3.5 space-y-2 text-[11.5px] text-[#7c7370] leading-[1.5]">
          <p className="flex items-start gap-1.5">
            <span className="text-[#ef4d39] text-[10px] mt-0.5 shrink-0">◆</span>
            <span>
              The DMX CLUB platform advocates fairness, justice, and openness. We mainly operate
              fair lottery, blockchain games, live casinos, and slot machine games.
            </span>
          </p>
          <p className="flex items-start gap-1.5">
            <span className="text-[#ef4d39] text-[10px] mt-0.5 shrink-0">◆</span>
            <span>
              DMX CLUB works with more than 10,000 online live game dealers and slot games, all of
              which are verified fair games.
            </span>
          </p>
          <p className="flex items-start gap-1.5">
            <span className="text-[#ef4d39] text-[10px] mt-0.5 shrink-0">◆</span>
            <span>
              DMX CLUB supports fast deposit and withdrawal, and looks forward to your visit.
            </span>
          </p>
        </div>

        <div className="mt-3 text-[#e84a3c] text-[11.5px] leading-[1.5]">
          <p>Gambling can be addictive, please play rationally.</p>
          <p>DMX CLUB only accepts customers above the age of 18.</p>
        </div>
      </section>
    </div>
  );
};
