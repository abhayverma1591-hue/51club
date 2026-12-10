import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, RotateCw } from 'lucide-react';
import { api } from '../services/api';
import {
  formatCurrency,
  type AccountSummary,
  type InOutGameCatalogItem,
  type InOutGameLaunchResponse,
} from '../shared/financeTypes';
import { GAME_COIN_LOGO_URL } from './SharedIcons';

interface InOutGamePageProps {
  game: InOutGameCatalogItem;
  initialLaunch: InOutGameLaunchResponse | null;
  pendingLaunchPromise?: Promise<InOutGameLaunchResponse> | null;
  account: AccountSummary | null;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenCustomerService?: () => void;
  onRefreshAccount: () => Promise<void> | void;
  showToast: (msg: string) => void;
}

function isSafeExternalIframeUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof window === 'undefined') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (
      parsed.origin === window.location.origin ||
      parsed.hostname.toLowerCase() === window.location.hostname.toLowerCase()
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const InOutGamePage: React.FC<InOutGamePageProps> = ({
  game,
  initialLaunch,
  pendingLaunchPromise,
  account,
  onBack,
  onOpenDeposit,
  onOpenCustomerService,
  onRefreshAccount,
  showToast,
}) => {
  const validInitialLaunch =
    initialLaunch &&
    initialLaunch.gameMode === game.gameMode &&
    isSafeExternalIframeUrl(initialLaunch.url)
      ? initialLaunch
      : null;

  const [launchData, setLaunchData] = useState<InOutGameLaunchResponse | null>(
    validInitialLaunch
  );
  const [fetchingUrl, setFetchingUrl] = useState<boolean>(!validInitialLaunch);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [refreshingBal, setRefreshingBal] = useState(false);

  // Keep volatile props in refs so parent balance polls or toasts NEVER re-trigger iframe launch
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const languageRef = useRef(account?.language);
  languageRef.current = account?.language;
  const pendingPromiseRef = useRef(pendingLaunchPromise);
  pendingPromiseRef.current = pendingLaunchPromise;
  const initializedModeRef = useRef<string | null>(
    validInitialLaunch ? game.gameMode : null
  );

  const loadGameUrl = useCallback(
    async (demo = false, usePrefetch = false) => {
      setFetchingUrl(true);
      setErrorMsg(null);
      try {
        const prefetched = usePrefetch ? pendingPromiseRef.current : null;
        if (prefetched) {
          pendingPromiseRef.current = null;
        }
        const res = prefetched
          ? await prefetched
          : await api.getInOutGameUrl(game.gameMode, languageRef.current, demo);
        if (!isSafeExternalIframeUrl(res.url)) {
          throw new Error('Invalid external game URL received from server');
        }
        initializedModeRef.current = game.gameMode;
        setLaunchData(res);
        setIframeKey((k) => k + 1);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to launch game';
        setLaunchData(null);
        setErrorMsg(msg);
        showToastRef.current(msg);
      } finally {
        setFetchingUrl(false);
      }
    },
    [game.gameMode]
  );

  useEffect(() => {
    // Only fetch once per gameMode (never reload iframe on background balance updates)
    if (initializedModeRef.current === game.gameMode) {
      return;
    }
    if (
      initialLaunch &&
      initialLaunch.gameMode === game.gameMode &&
      isSafeExternalIframeUrl(initialLaunch.url)
    ) {
      initializedModeRef.current = game.gameMode;
      setLaunchData(initialLaunch);
      setFetchingUrl(false);
      setErrorMsg(null);
      return;
    }
    void loadGameUrl(false, true);
  }, [game.gameMode, initialLaunch, loadGameUrl]);

  const handleRefreshBalance = async () => {
    if (refreshingBal) return;
    setRefreshingBal(true);
    try {
      await onRefreshAccount();
    } finally {
      setRefreshingBal(false);
    }
  };

  const handleReloadGame = () => {
    if (fetchingUrl) return;
    void loadGameUrl(Boolean(launchData?.isDemo), false);
  };

  const safeIframeSrc =
    launchData?.url && isSafeExternalIframeUrl(launchData.url) ? launchData.url : null;

  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-[#090a0d]">
      <div className="w-full max-w-[430px] h-full flex flex-col bg-[#0e0f11] text-white shadow-2xl overflow-hidden">
        <header className="h-[46px] bg-[#090a0d] border-b border-[#1c1e24] px-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Home"
              className="p-1 text-white/90 hover:text-white active:scale-95 transition-transform focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2]" />
            </button>
            <button
              type="button"
              onClick={handleReloadGame}
              disabled={fetchingUrl}
              title="Reload game"
              aria-label="Reload game"
              className="w-[30px] h-[30px] rounded-[9px] bg-[#141720] border border-white/10 text-white/80 hover:text-white flex items-center justify-center active:scale-95 transition-transform focus:outline-none disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${fetchingUrl ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshBalance}
              disabled={refreshingBal}
              title="Tap to refresh balance"
              aria-label="Balance"
              className="h-[30px] pl-0.5 pr-3 rounded-full bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#e6472b] border border-[#ff9a76]/75 flex items-center gap-1.5 shadow-inner active:scale-95 transition-transform focus:outline-none"
            >
              <span className="w-[26px] h-[26px] shrink-0 overflow-hidden rounded-full flex items-center justify-center">
                <img
                  src={GAME_COIN_LOGO_URL}
                  alt="Balance Coin"
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-[50%_53%] scale-[1.08] drop-shadow-[0_1px_3px_rgba(255,180,20,0.45)] select-none ${
                    refreshingBal ? 'opacity-70' : ''
                  }`}
                />
              </span>
              <span className="text-white text-[13px] font-semibold tabular-nums leading-none">
                {formatCurrency(account?.balance ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenDeposit}
              aria-label="Deposit"
              className="w-[30px] h-[30px] rounded-[9px] bg-[#fff0ea] border border-[#ffd4c4] text-[#f9593b] flex items-center justify-center active:scale-95 transition-transform focus:outline-none"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M7 2.5V11.5M2.5 7H11.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </header>

        <div className="relative flex-1 w-full bg-[#faf5f2] text-[#1f2433] overflow-hidden">
          {/* Clean circular loader behind transparent iframe until the game launches and paints */}
          {!errorMsg && (
            <div className="absolute inset-0 z-0 bg-[#faf5f2] text-[#1f2433] flex flex-col items-center justify-center gap-4 px-6 text-center pointer-events-none select-none">
              <div className="relative flex items-center justify-center w-[144px] h-[144px] rounded-full">
                <svg
                  className="absolute inset-0 w-full h-full animate-spin"
                  style={{ animationDuration: '1.05s' }}
                  viewBox="0 0 120 120"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="inoutCoralLoaderGradBg" x1="15%" y1="95%" x2="95%" y2="25%">
                      <stop offset="0%" stopColor="#ffc1ab" stopOpacity="0.85" />
                      <stop offset="50%" stopColor="#ff7e52" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
                    </linearGradient>
                    <linearGradient id="inoutCoralLoaderGradBg2" x1="85%" y1="5%" x2="15%" y2="85%">
                      <stop offset="0%" stopColor="#ff9a76" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#f9593b" stopOpacity="0.18" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
                    stroke="url(#inoutCoralLoaderGradBg)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 24 22 A 54 54 0 0 1 88 14"
                    stroke="url(#inoutCoralLoaderGradBg2)"
                    strokeWidth="2.2"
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
                  className="w-[92px] h-auto object-contain select-none drop-shadow-[0_2px_8px_rgba(249,89,59,0.28)] animate-loader-logo-motion"
                />
              </div>
              <div className="text-[13px] font-medium text-[#4a5060]">
                Launching the game please wait...
              </div>
            </div>
          )}

          {safeIframeSrc && !fetchingUrl && !errorMsg && (
            <iframe
              key={`${game.gameMode}-${iframeKey}`}
              src={safeIframeSrc}
              title={game.title}
              scrolling="yes"
              referrerPolicy="no-referrer"
              allow="autoplay; fullscreen; clipboard-write; encrypted-media"
              allowFullScreen
              className="relative z-10 w-full h-full border-0 block bg-transparent"
            />
          )}

          {errorMsg && !fetchingUrl && (
            <div className="absolute inset-0 z-20 bg-[#faf5f2] text-[#1f2433] flex flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[#f0e4dd] shadow-lg mb-1">
                <img
                  src={game.imageUrl}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    if (game.fallbackUrl) {
                      e.currentTarget.src = game.fallbackUrl;
                    }
                  }}
                />
              </div>
              <div className="text-[15px] font-semibold text-[#e53935]">
                Unable to load {game.title}
              </div>
              <div className="text-[12px] text-[#5c6273] max-w-[300px] leading-relaxed">
                {errorMsg}
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={() => void loadGameUrl(false)}
                  className="px-4 py-2 rounded-lg bg-[#f9593b] text-white text-[13px] font-semibold active:scale-95 transition"
                >
                  Retry Launch
                </button>
                <button
                  type="button"
                  onClick={() => void loadGameUrl(true)}
                  className="px-4 py-2 rounded-lg bg-white border border-[#f0e4dd] text-[#1f2433] text-[13px] font-semibold active:scale-95 transition"
                >
                  Play Demo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
