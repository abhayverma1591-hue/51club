/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Check,
  Volume2,
  Copy,
  Power,
} from 'lucide-react';
import { api, ApiError, setStoredSessionToken } from './services/api';
import { preloadAviatorImages } from './utils/aviatorAssets';
import { VIP_LEVELS } from './shared/financeTypes';
import type {
  AccountSummary,
  ActivityBonusSummaryResponse,
  AppLanguage,
  FirstDepositBonusStateResponse,
  PromotionSummaryResponse,
} from './shared/financeTypes';
import { TransactionHistoryPage } from './components/TransactionHistoryPage';
import { DepositPage } from './components/DepositPage';
import { DepositHistoryPage } from './components/DepositHistoryPage';
import { WithdrawPage } from './components/WithdrawPage';
import { WithdrawalHistoryPage } from './components/WithdrawalHistoryPage';
import { RectangularRefreshIcon } from './components/SharedIcons';
import { BindBankCardPage } from './components/BindBankCardPage';
import { BindUpiPage } from './components/BindUpiPage';
import { VipPage } from './components/VipPage';
import {
  AvatarPickerModal,
  SettingsCenterPage,
  UserAvatarCircle,
} from './components/SettingsCenterPage';
import { ChangePasswordPage } from './components/ChangePasswordPage';
import { FeedbackPage } from './components/FeedbackPage';
import { NotificationPage } from './components/NotificationPage';
import { LanguagePage } from './components/LanguagePage';
import { GameHistoryPage } from './components/GameHistoryPage';
import { GameStatisticsPage } from './components/GameStatisticsPage';
import { TopUpCouponsPage } from './components/TopUpCouponsPage';
import { BeginnersGuidePage } from './components/BeginnersGuidePage';
import { AboutUsPage } from './components/AboutUsPage';
import { CustomerServicePage } from './components/CustomerServicePage';
import {
  NewSubordinatesPage,
  SubordinateDataPage,
  CommissionDetailsPage,
  InvitationRulesPage,
  RebateRatioPage,
} from './components/PromotionPages';
import {
  ActivityAwardIconSvg,
  SuperJackpotIconSvg,
  FirstGiftIconSvg,
  InviteWheelIconSvg,
  AttendancePage,
  BonusDetailsPage,
} from './components/ActivityPages';
import { InviteWheelPage } from './components/InviteWheelPage';
import { DepositWheelPage } from './components/DepositWheelPage';
import { WinGoPage } from './components/WinGoPage';
import { BettingRebatePage } from './components/BettingRebatePage';
import { AviatorPage } from './components/AviatorPage';
import { InOutGamePage } from './components/InOutGamePage';
import {
  INOUT_ALL_GAMES,
  INOUT_CHICKEN_SERIES_GAMES,
  INOUT_CRASH_AVIATION_GAMES,
  INOUT_INSTANT_GAMES,
  INOUT_SLOTS_GAMES,
  type InOutGameCatalogItem,
  type InOutGameLaunchResponse,
} from './shared/financeTypes';
import {
  FirstDepositBonusModal,
  FirstDepositBonusPage,
  isFirstDepositPopupSuppressedToday,
} from './components/FirstDepositBonusModalAndPage';
import { HomeBottomShowcase } from './components/HomeBottomShowcase';

type ScreenState = 'splash' | 'login' | 'register' | 'home';
type BottomTab = 'home' | 'activity' | 'get500' | 'promotion' | 'account';
type SubPage =
  | null
  | 'gift'
  | 'deposit'
  | 'deposit-history'
  | 'withdraw'
  | 'withdrawal-history'
  | 'bind-bank'
  | 'bind-upi'
  | 'transaction-history'
  | 'vip'
  | 'settings'
  | 'change-password'
  | 'feedback'
  | 'notification'
  | 'language'
  | 'game-history'
  | 'game-statistics'
  | 'top-up-coupons'
  | 'beginners-guide'
  | 'about-us'
  | 'customer-service'
  | 'promo-new-subordinates'
  | 'promo-subordinate-data'
  | 'promo-commission-detail'
  | 'promo-rules'
  | 'promo-rebate-ratio'
  | 'attendance'
  | 'bonus-details'
  | 'invite-wheel'
  | 'wheel-spin'
  | 'wingo'
  | 'aviator'
  | 'aviator-spribe'
  | 'inout-game'
  | 'all-games'
  | 'platform-recommendations'
  | 'chicken-games'
  | 'lottery-games'
  | 'casino-games'
  | 'slots-games'
  | 'original-games'
  | 'mini-games'
  | 'crash-aviation-games'
  | 'instant-games'
  | 'betting-rebate'
  | 'first-deposit-bonus';

const NAV_STATE_STORAGE_KEY = 'slwin_nav_state_v1';
const INOUT_GAME_STORAGE_KEY = 'slwin_selected_inout_game_v1';
const LOGOUT_SYNC_STORAGE_KEY = 'slwin_logout_sync_v1';
const ACCOUNT_CACHE_STORAGE_KEY = 'slwin_cached_account_v1';
const SPLASH_IMAGE_URL = 'https://i.ibb.co/SDC18kjV/file-00000000ff688211a38a947e93f36552.png';
const VALID_BOTTOM_TABS = new Set<BottomTab>(['home', 'activity', 'get500', 'promotion', 'account']);
const VALID_SUB_PAGES = new Set<Exclude<SubPage, null>>([
  'gift',
  'deposit',
  'deposit-history',
  'withdraw',
  'withdrawal-history',
  'bind-bank',
  'bind-upi',
  'transaction-history',
  'vip',
  'settings',
  'change-password',
  'feedback',
  'notification',
  'language',
  'game-history',
  'game-statistics',
  'top-up-coupons',
  'beginners-guide',
  'about-us',
  'customer-service',
  'promo-new-subordinates',
  'promo-subordinate-data',
  'promo-commission-detail',
  'promo-rules',
  'promo-rebate-ratio',
  'attendance',
  'bonus-details',
  'invite-wheel',
  'wheel-spin',
  'wingo',
  'aviator',
  'aviator-spribe',
  'inout-game',
  'all-games',
  'platform-recommendations',
  'chicken-games',
  'lottery-games',
  'casino-games',
  'slots-games',
  'original-games',
  'mini-games',
  'crash-aviation-games',
  'instant-games',
  'betting-rebate',
  'first-deposit-bonus',
]);

interface HomeGameCardItem {
  id: string;
  title: string;
  localSrc: string;
  fallbackSrc: string;
  rtp: string;
  rtpValue: number;
  target: 'wingo' | 'aviator' | 'aviator-spribe' | 'inout-game';
  inoutGame?: InOutGameCatalogItem;
}

function toInOutCard(g: InOutGameCatalogItem): HomeGameCardItem {
  return {
    id: g.id,
    title: g.title,
    localSrc: g.imageUrl,
    fallbackSrc: g.fallbackUrl || g.imageUrl,
    rtp: g.gameMode === 'chicken-road-two' ? '97.36%' : g.rtp,
    rtpValue: g.gameMode === 'chicken-road-two' ? 97.36 : g.rtpValue,
    target: 'inout-game',
    inoutGame: g,
  };
}

const WINGO_CARD: HomeGameCardItem = {
  id: 'wingo',
  title: 'WINGO',
  localSrc: '/assets/aistudio/lotterycategory_202609291944164dsd_a1b1101b.png',
  fallbackSrc: '/assets/aistudio/lotterycategory_202609291944164dsd_a1b1101b.png',
  rtp: '97.46%',
  rtpValue: 97.46,
  target: 'wingo',
};

const AVIATOR_1_CARD: HomeGameCardItem = {
  id: 'aviator-1',
  title: 'AVIATOR',
  localSrc: '/assets/recommendations/rec1.jpg',
  fallbackSrc: 'https://i.ibb.co/C381TDxf/IMG-20261115-182430.jpg',
  rtp: '96.45%',
  rtpValue: 96.45,
  target: 'aviator',
};

const AVIATOR_2_CARD: HomeGameCardItem = {
  id: 'aviator-2',
  title: 'AVIATOR',
  localSrc: '/assets/recommendations/rec4.jpg',
  fallbackSrc: 'https://i.ibb.co/VcXNH5X7/IMG-20261115-182637.jpg',
  rtp: '97.7%',
  rtpValue: 97.7,
  target: 'aviator-spribe',
};

function findInOutCardByMode(gameMode: string): HomeGameCardItem | null {
  const found = INOUT_ALL_GAMES.find((g) => g.gameMode === gameMode);
  return found ? toInOutCard(found) : null;
}

function dedupeCards(list: Array<HomeGameCardItem | null | undefined>): HomeGameCardItem[] {
  const seen = new Set<string>();
  const out: HomeGameCardItem[] = [];
  for (const item of list) {
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

const CHICKEN_SERIES_CARDS: HomeGameCardItem[] = INOUT_CHICKEN_SERIES_GAMES.map(toInOutCard);
const SLOTS_SERIES_CARDS: HomeGameCardItem[] = INOUT_SLOTS_GAMES.map(toInOutCard);
const CRASH_AVIATION_CARDS: HomeGameCardItem[] = INOUT_CRASH_AVIATION_GAMES.map(toInOutCard);
const INSTANT_SERIES_CARDS: HomeGameCardItem[] = INOUT_INSTANT_GAMES.map(toInOutCard);

const CRASH_CARD = findInOutCardByMode('crash');
const AVIAFLY_CARD = findInOutCardByMode('aviafly');
const CHICKEN_ROAD_2_CARD = findInOutCardByMode('chicken-road-two');
const CHICKEN_ROAD_GOLD_CARD = findInOutCardByMode('chicken-road-gold');
const MINES_CARD = findInOutCardByMode('platform-mines');

// Platform recommendation: Chicken Banana replaced with flagship Slots game
const PLATFORM_RECOMMENDATION_GAMES: HomeGameCardItem[] = dedupeCards([
  WINGO_CARD,
  AVIATOR_1_CARD,
  AVIATOR_2_CARD,
  INOUT_CHICKEN_SERIES_GAMES[0] ? toInOutCard(INOUT_CHICKEN_SERIES_GAMES[0]) : null,
  CHICKEN_ROAD_2_CARD,
  SLOTS_SERIES_CARDS[0],
]);

// Original section: Crash replaces Chicken Road and Aviafly replaces Chicken Road Vegas
const ORIGINAL_GAMES_CARDS: HomeGameCardItem[] = dedupeCards([
  AVIATOR_1_CARD,
  AVIATOR_2_CARD,
  CRASH_CARD,
  CHICKEN_ROAD_2_CARD,
  CHICKEN_ROAD_GOLD_CARD,
  AVIAFLY_CARD,
  ...CHICKEN_SERIES_CARDS.filter(
    (c) => c.inoutGame?.gameMode !== 'chicken-road' && c.inoutGame?.gameMode !== 'chicken-road-vegas'
  ),
  ...CRASH_AVIATION_CARDS,
  ...INSTANT_SERIES_CARDS,
]);

// Mini games: Aviafly, WinGo, Chicken Road, Chicken Road 2, Aviator 1, Mines
const MINI_GAMES_CARDS: HomeGameCardItem[] = dedupeCards([
  AVIAFLY_CARD,
  WINGO_CARD,
  findInOutCardByMode('chicken-road'),
  CHICKEN_ROAD_2_CARD,
  AVIATOR_1_CARD,
  MINES_CARD,
]);

// Crash games: SPRIBE 1 (Aviator 1), Aviafly, SPRIBE 2 (Aviator 2), + remaining crash games (Crash, AVIAFLY 2, Limbo, etc.)
const CRASH_GAMES_CARDS: HomeGameCardItem[] = dedupeCards([
  AVIATOR_1_CARD,
  AVIAFLY_CARD,
  AVIATOR_2_CARD,
  CRASH_CARD,
  findInOutCardByMode('aviafly-two'),
  findInOutCardByMode('limbo'),
  ...CRASH_AVIATION_CARDS,
]);

// All games on platform
const ALL_PLATFORM_GAMES: HomeGameCardItem[] = dedupeCards([
  WINGO_CARD,
  AVIATOR_1_CARD,
  AVIATOR_2_CARD,
  ...CHICKEN_SERIES_CARDS,
  ...CRASH_AVIATION_CARDS,
  ...SLOTS_SERIES_CARDS,
  ...INSTANT_SERIES_CARDS,
]);

const LOTTERY_ONLY_GAMES: HomeGameCardItem[] = [WINGO_CARD];

const CASINO_SERIES_CARDS: HomeGameCardItem[] = [
  'roulette',
  'joker-poker',
  'new-hilo',
  'new-double',
  'robo-dice',
  'coinflip',
  'wheel',
]
  .map((mode) => INOUT_INSTANT_GAMES.find((g) => g.gameMode === mode))
  .filter((g): g is InOutGameCatalogItem => Boolean(g))
  .map(toInOutCard);

type GameCollectionSubPage =
  | 'all-games'
  | 'platform-recommendations'
  | 'chicken-games'
  | 'lottery-games'
  | 'casino-games'
  | 'slots-games'
  | 'original-games'
  | 'mini-games'
  | 'crash-aviation-games'
  | 'instant-games';

const GAME_COLLECTION_META: Record<
  GameCollectionSubPage,
  { title: string; cards: HomeGameCardItem[] }
> = {
  'all-games': {
    title: 'All Games',
    cards: ALL_PLATFORM_GAMES,
  },
  'platform-recommendations': {
    title: 'Platform recommendation',
    cards: PLATFORM_RECOMMENDATION_GAMES,
  },
  'chicken-games': {
    title: 'Chicken Games',
    cards: CHICKEN_SERIES_CARDS,
  },
  'lottery-games': {
    title: 'Lottery',
    cards: LOTTERY_ONLY_GAMES,
  },
  'casino-games': {
    title: 'Casino',
    cards: CASINO_SERIES_CARDS,
  },
  'slots-games': {
    title: 'Slots',
    cards: SLOTS_SERIES_CARDS,
  },
  'original-games': {
    title: 'Original',
    cards: ORIGINAL_GAMES_CARDS,
  },
  'mini-games': {
    title: 'Mini games',
    cards: MINI_GAMES_CARDS,
  },
  'crash-aviation-games': {
    title: 'Crash Games',
    cards: CRASH_GAMES_CARDS,
  },
  'instant-games': {
    title: 'Mines, Plinko, Tower & Popular Instant Games',
    cards: INSTANT_SERIES_CARDS,
  },
};

function isGameCollectionSubPage(page: SubPage): page is GameCollectionSubPage {
  return page !== null && page in GAME_COLLECTION_META;
}

interface PersistedNavState {
  tab: BottomTab;
  subPage: SubPage;
  returnTo: SubPage;
}

function parseStoredNavJson(
  raw: string | null,
  isSameOriginNestedFrame: boolean
): PersistedNavState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedNavState>;
    const tab: BottomTab =
      parsed.tab && VALID_BOTTOM_TABS.has(parsed.tab) ? parsed.tab : 'home';
    const rawSub: SubPage =
      parsed.subPage && VALID_SUB_PAGES.has(parsed.subPage) ? parsed.subPage : null;
    const subPage: SubPage =
      isSameOriginNestedFrame && rawSub === 'inout-game' ? null : rawSub;
    const returnTo: SubPage =
      parsed.returnTo && VALID_SUB_PAGES.has(parsed.returnTo) ? parsed.returnTo : null;
    return { tab, subPage, returnTo };
  } catch {
    return null;
  }
}

function readPersistedNavState(): PersistedNavState | null {
  let isSameOriginNestedFrame = false;
  try {
    if (window.self !== window.top && window.parent.location.origin === window.location.origin) {
      isSameOriginNestedFrame = true;
    }
  } catch {
    // Cross-origin parent (e.g., AI Studio preview iframe) — completely normal
  }

  // 1. Current-tab sessionStorage (highest priority on refresh)
  try {
    const fromSession = parseStoredNavJson(
      window.sessionStorage.getItem(NAV_STATE_STORAGE_KEY),
      isSameOriginNestedFrame
    );
    if (fromSession) return fromSession;
  } catch {
    // ignore storage errors
  }

  // 2. URL hash (#/view/...)
  try {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/view/')) {
      const parts = hash.slice('#/view/'.length).split('/').filter(Boolean);
      const tabCandidate = parts[0] as BottomTab | undefined;
      const subCandidate = parts[1] as Exclude<SubPage, null> | undefined;
      const returnCandidate = parts[2] as Exclude<SubPage, null> | undefined;
      const tab: BottomTab =
        tabCandidate && VALID_BOTTOM_TABS.has(tabCandidate) ? tabCandidate : 'home';
      const rawSub: SubPage =
        subCandidate && VALID_SUB_PAGES.has(subCandidate) ? subCandidate : null;
      const subPage: SubPage =
        isSameOriginNestedFrame && rawSub === 'inout-game' ? null : rawSub;
      const returnTo: SubPage =
        returnCandidate && VALID_SUB_PAGES.has(returnCandidate) ? returnCandidate : null;
      return { tab, subPage, returnTo };
    }
  } catch {
    // ignore hash parse errors
  }

  // 3. Cross-tab localStorage (new tab or returning from another website)
  try {
    const fromLocal = parseStoredNavJson(
      window.localStorage.getItem(NAV_STATE_STORAGE_KEY),
      isSameOriginNestedFrame
    );
    if (fromLocal) return fromLocal;
  } catch {
    // ignore storage errors
  }

  return null;
}

function writePersistedNavState(state: PersistedNavState): void {
  const serialized = JSON.stringify(state);
  try {
    window.sessionStorage.setItem(NAV_STATE_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  try {
    window.localStorage.setItem(NAV_STATE_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    const hasSpecialParams =
      sp.has('invitationCode') ||
      sp.has('inviteCode') ||
      sp.has('r_code') ||
      sp.has('ref') ||
      sp.has('wheelInviteCode') ||
      sp.has('wheelCode') ||
      sp.has('depositOrder') ||
      sp.has('orderNo');
    if (!hasSpecialParams) {
      const segments: string[] = [state.tab];
      if (state.subPage) {
        segments.push(state.subPage);
        if (state.returnTo) segments.push(state.returnTo);
      }
      const nextHash = `#/view/${segments.join('/')}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
      }
    }
  } catch {
    // ignore history errors
  }
}

function clearPersistedNavState(): void {
  try {
    window.sessionStorage.removeItem(NAV_STATE_STORAGE_KEY);
    window.sessionStorage.removeItem(INOUT_GAME_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    window.localStorage.removeItem(NAV_STATE_STORAGE_KEY);
    window.localStorage.removeItem(INOUT_GAME_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    if (window.location.hash.startsWith('#/view/')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  } catch {
    // ignore history errors
  }
}

function readCachedAccountSummary(): AccountSummary | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountSummary>;
    if (!parsed || typeof parsed.phone !== 'string' || !/^[0-9]{5,20}$/.test(parsed.phone)) {
      return null;
    }
    return parsed as AccountSummary;
  } catch {
    return null;
  }
}

function writeCachedAccountSummary(account: AccountSummary | null): void {
  try {
    if (!account || !account.phone) {
      window.localStorage.removeItem(ACCOUNT_CACHE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(ACCOUNT_CACHE_STORAGE_KEY, JSON.stringify(account));
  } catch {
    // ignore storage errors
  }
}

function clearCachedAccountSummary(): void {
  try {
    window.localStorage.removeItem(ACCOUNT_CACHE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}


function clearReferralParamsFromUrl(): void {
  try {
    const referralKeys = [
      'invitationCode',
      'inviteCode',
      'r_code',
      'ref',
      'wheelInviteCode',
      'wheelCode',
    ];
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of referralKeys) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    let nextHash = url.hash;
    const qIdx = nextHash.indexOf('?');
    if (qIdx >= 0) {
      const hp = new URLSearchParams(nextHash.slice(qIdx + 1));
      let hashChanged = false;
      for (const key of referralKeys) {
        if (hp.has(key)) {
          hp.delete(key);
          hashChanged = true;
        }
      }
      if (hashChanged) {
        const prefix = nextHash.slice(0, qIdx);
        const remaining = hp.toString();
        nextHash = remaining ? `${prefix}?${remaining}` : prefix === '#' ? '' : prefix;
        changed = true;
      }
    }
    if (changed) {
      const nextSearch = url.searchParams.toString();
      const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // ignore history API errors
  }
}

interface UserAccount {
  phone: string;
  countryCode: string;
  passwordHash: string;
  inviteCode: string;
  uid?: string;
  memberName?: string;
  balance?: number;
  agencyInviteCode?: string;
  createdAt?: string | number | Date | { toDate?: () => Date } | null;
  updatedAt?: string | number | Date | { toDate?: () => Date } | null;
}

// Generate deterministic or unique 8-digit UID per user phone
function derivePlayerUid(phone: string): string {
  let hash = 2166136261;
  for (let i = 0; i < phone.length; i++) {
    hash ^= phone.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (Math.abs(hash) % 90000000) + 10000000;
  return String(num);
}

// Generate random 8-digit UID for newly registered player
function createRandomUid(): string {
  const randomPart = Math.floor(10000000 + Math.random() * 90000000);
  return String(randomPart);
}

// Generate unique MEMBER + 8 uppercase letters per player
function deriveMemberName(phone: string): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let seed = 5381;
  for (let i = 0; i < phone.length; i++) {
    seed = (seed * 33) ^ phone.charCodeAt(i);
  }
  let suffix = '';
  let current = Math.abs(seed);
  for (let i = 0; i < 8; i++) {
    suffix += letters[(current + i * 7) % 26];
    current = Math.floor(current / 3) + (phone.charCodeAt(i % phone.length) || 11) * 17;
  }
  return `MEMBER${suffix}`;
}

// Generate 13-digit agency invitation code from player UID (matching reference 6464326151543)
function deriveAgencyInviteCode(uid: string): string {
  const cleanUid = uid.replace(/\D/g, '').slice(0, 8).padStart(8, '2');
  return `64643${cleanUid}`;
}

function formatTimestamp(
  ts?: string | number | Date | { toDate?: () => Date } | null
): string {
  let date = new Date();
  if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (ts && typeof ts === 'object' && typeof ts.toDate === 'function') {
    date = ts.toDate();
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

const COUNTRY_CODES = ['+91', '+1', '+44', '+65', '+971', '+60'];

const BANNERS = [
  {
    id: 1,
    src: 'https://iili.io/ooePloJ.md.png',
    fallback: 'https://iili.io/ooePloJ.md.png',
    hasTransparentBg: false,
  },
  {
    id: 2,
    src: 'https://iili.io/ooePata.md.png',
    fallback: 'https://iili.io/ooePata.md.png',
    hasTransparentBg: false,
  },
  {
    id: 3,
    src: 'https://iili.io/ooePYwg.md.png',
    fallback: 'https://iili.io/ooePYwg.md.png',
    hasTransparentBg: false,
  },
  {
    id: 4,
    src: 'https://iili.io/ooeP7AF.md.png',
    fallback: 'https://iili.io/ooeP7AF.md.png',
    hasTransparentBg: false,
  },
];

// Grammatical notices that animate upward one by one inside the speaker bar
const SPEAKER_ANNOUNCEMENTS = [
  'If your withdrawal has not arrived within 1 to 3 hours, please contact customer support.',
  'If you experience any deposit problem, please contact our customer support immediately.',
  'The DMX CLUB platform will never ask for an OTP for withdrawal. Never share your OTP with anyone.',
  'Instant 24/7 UPI withdrawals and generous deposit bonuses are active for all DMX CLUB members.',
  'Invite your friends to DMX CLUB and earn daily agent commission and salary rewards effortlessly.',
  'Always use the official DMX CLUB app or website link to keep your account and funds 100% secure.',
];

// Exact SVG Icons matching the warm coral-orange reference UI
const PhoneIcon = () => (
  <svg width="20" height="22" viewBox="0 0 24 24" fill="none" className="shrink-0">
    <rect x="5" y="2" width="14" height="20" rx="2.5" fill="#f9593b" />
    <rect x="7" y="15.5" width="10" height="4.5" rx="1" fill="#ffffff" fillOpacity="0.92" />
  </svg>
);

const LockIcon = () => (
  <svg width="20" height="22" viewBox="0 0 24 24" fill="none" className="shrink-0">
    <path
      d="M7 10V7a5 5 0 0 1 10 0v3"
      stroke="#f9593b"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <rect x="4" y="10" width="16" height="11" rx="2.5" fill="#f9593b" />
    <circle cx="12" cy="15.5" r="2" fill="#ffffff" />
  </svg>
);

const InviteBoxIcon = () => (
  <svg width="20" height="22" viewBox="0 0 24 24" fill="none" className="shrink-0">
    <path d="M5 4h14a2 2 0 0 1 2 2v6H3V6a2 2 0 0 1 2-2z" fill="#ff8466" />
    <rect x="3" y="10" width="18" height="10" rx="2" fill="#f9593b" />
    <rect x="9" y="7" width="6" height="2" rx="1" fill="#ffffff" />
    <path d="M3 13h6a3 3 0 0 0 6 0h6" stroke="#ffffff" strokeWidth="1.5" />
  </svg>
);

export default function App() {
  const initialBootRef = useRef<{
    instantResume: boolean;
    cachedAccount: AccountSummary | null;
    savedNav: PersistedNavState | null;
  } | null>(null);
  if (initialBootRef.current === null) {
    const cachedAccount = readCachedAccountSummary();
    const savedNav = readPersistedNavState();
    initialBootRef.current = {
      instantResume: Boolean(cachedAccount),
      cachedAccount,
      savedNav,
    };
  }
  const initialBoot = initialBootRef.current;

  const [screen, setScreen] = useState<ScreenState>(() =>
    initialBoot.instantResume ? 'home' : 'splash'
  );
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [activeSubPage, setActiveSubPage] = useState<SubPage>(() =>
    initialBoot.instantResume && initialBoot.savedNav ? initialBoot.savedNav.subPage : null
  );
  const [subPageReturnTo, setSubPageReturnTo] = useState<SubPage>(() =>
    initialBoot.instantResume && initialBoot.savedNav ? initialBoot.savedNav.returnTo : null
  );
  const [resumedFromRefresh, setResumedFromRefresh] = useState<boolean>(() =>
    Boolean(initialBoot.instantResume && initialBoot.savedNav)
  );
  const [depositInitialAmount, setDepositInitialAmount] = useState<number | null>(null);
  const [showFirstDepositModal, setShowFirstDepositModal] = useState(false);
  const [firstDepositBonusState, setFirstDepositBonusState] =
    useState<FirstDepositBonusStateResponse | null>(null);
  const firstDepositShownForSessionRef = useRef<string | null>(
    initialBoot.instantResume && initialBoot.cachedAccount ? initialBoot.cachedAccount.phone : null
  );
  const [selectedInOutGame, setSelectedInOutGame] = useState<InOutGameCatalogItem>(() => {
    try {
      const savedMode =
        window.sessionStorage.getItem(INOUT_GAME_STORAGE_KEY) ||
        window.localStorage.getItem(INOUT_GAME_STORAGE_KEY);
      if (savedMode) {
        const matched = INOUT_ALL_GAMES.find((g) => g.gameMode === savedMode);
        if (matched) return matched;
      }
    } catch {
      // ignore storage errors
    }
    return INOUT_CHICKEN_SERIES_GAMES[0];
  });
  const [inOutLaunchCache, setInOutLaunchCache] = useState<InOutGameLaunchResponse | null>(null);
  const [inOutPendingPromise, setInOutPendingPromise] =
    useState<Promise<InOutGameLaunchResponse> | null>(null);
  const inOutPrefetchRef = useRef<{
    gameMode: string;
    promise: Promise<InOutGameLaunchResponse>;
    resolved: InOutGameLaunchResponse | null;
    createdAtMs: number;
  } | null>(null);
  const [pendingGameLaunch, setPendingGameLaunch] = useState<{
    target: 'wingo' | 'aviator' | 'aviator-spribe' | 'inout-game' | 'unavailable';
    title: string;
    inoutGame?: InOutGameCatalogItem;
  } | null>(null);
  const [isJoiningGame, setIsJoiningGame] = useState(false);
  const [notificationInitialTab, setNotificationInitialTab] = useState<'notification' | 'information'>('notification');
  const [appLanguage, setAppLanguage] = useState<AppLanguage>(() =>
    initialBoot.cachedAccount?.language === 'hi' ? 'hi' : 'en'
  );
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [giftRedeemHistory, setGiftRedeemHistory] = useState<
    Array<{ id: string; code?: string; status: string; date: string; amount: string }>
  >([]);
  const [giftDailyClaimsUsed, setGiftDailyClaimsUsed] = useState(0);
  const [giftDailyClaimsLimit, setGiftDailyClaimsLimit] = useState(3);

  // Server-verified account state (authenticated via in-memory Bearer token + HttpOnly cookie)
  const [activePhoneId, setActivePhoneId] = useState<string | null>(() =>
    initialBoot.instantResume && initialBoot.cachedAccount ? initialBoot.cachedAccount.phone : null
  );
  const [accountSummary, setAccountSummary] = useState<AccountSummary | null>(() =>
    initialBoot.instantResume ? initialBoot.cachedAccount : null
  );
  const [promotionData, setPromotionData] = useState<PromotionSummaryResponse | null>(null);
  const [activityBonusSummary, setActivityBonusSummary] =
    useState<ActivityBonusSummaryResponse | null>(null);

  // Banner carousel, speaker vertical ticker & bottom nav states
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [currentNoticeIndex, setCurrentNoticeIndex] = useState(0);
  const [isNoticeAnimating, setIsNoticeAnimating] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>(() =>
    initialBoot.instantResume && initialBoot.savedNav ? initialBoot.savedNav.tab : 'home'
  );

  // Login form state (NO pre-filled phone number or password)
  const [loginCountry, setLoginCountry] = useState('+91');
  const [showLoginCountryDropdown, setShowLoginCountryDropdown] = useState(false);
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberPassword, setRememberPassword] = useState(true);

  // Register form state (NO pre-filled phone number or invitation code)
  const [regCountry, setRegCountry] = useState('+91');
  const [showRegCountryDropdown, setShowRegCountryDropdown] = useState(false);
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [isInviteCodeLocked, setIsInviteCodeLocked] = useState(false);
  const [wheelInviteCode, setWheelInviteCode] = useState('');
  const [agreePrivacy, setAgreePrivacy] = useState(true);
  const [showRiskDisclosureModal, setShowRiskDisclosureModal] = useState(false);

  // Sticky 4-category top bar state when scrolling down on Home tab (Popular, Mini games, Slots, Casino)
  const homeCategoryRowRef = useRef<HTMLDivElement>(null);
  const homePopularSectionRef = useRef<HTMLDivElement>(null);
  const homeMiniGamesSectionRef = useRef<HTMLDivElement>(null);
  const homeCrashSectionRef = useRef<HTMLDivElement>(null);
  const homeLotterySectionRef = useRef<HTMLDivElement>(null);
  const homeSlotsSectionRef = useRef<HTMLDivElement>(null);
  const homeCasinoSectionRef = useRef<HTMLDivElement>(null);
  const homeOriginalSectionRef = useRef<HTMLDivElement>(null);
  const [showStickyHomeCategories, setShowStickyHomeCategories] = useState(false);
  const [activeStickyCategory, setActiveStickyCategory] = useState<
    'popular' | 'mini-games' | 'slots' | 'casino'
  >('popular');

  // Step-by-step hardware/browser Back button navigation history stack
  type AppNavSnapshot = {
    screen: ScreenState;
    tab: BottomTab;
    subPage: SubPage;
    returnTo: SubPage;
  };
  const navHistoryReadyRef = useRef(false);
  const navStackRef = useRef<AppNavSnapshot[]>([]);
  const skipNextNavSyncRef = useRef(false);
  const pendingBackSyncRef = useRef(false);
  const currentNavRef = useRef<AppNavSnapshot>({
    screen,
    tab: activeBottomTab,
    subPage: activeSubPage,
    returnTo: subPageReturnTo,
  });
  const modalGuardRef = useRef({
    pendingGameLaunch: false,
    showLogoutModal: false,
    showFirstDepositModal: false,
    showAvatarPickerModal: false,
  });

  // Draggable Customer Service Icon state (Used on Login & Register screens)
  const containerRef = useRef<HTMLDivElement>(null);
  const [csPos, setCsPos] = useState<{ x: number; y: number } | null>(null);
  const dragInfoRef = useRef<{
    isDragging: boolean;
    offsetX: number;
    offsetY: number;
    startX: number;
    startY: number;
    moved: boolean;
  }>({
    isDragging: false,
    offsetX: 0,
    offsetY: 0,
    startX: 0,
    startY: 0,
    moved: false,
  });

  // Banner swipe touch state
  const bannerTouchStartX = useRef<number | null>(null);

  const handleCsPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const iconRect = e.currentTarget.getBoundingClientRect();

    const currentX = iconRect.left - containerRect.left;
    const currentY = iconRect.top - containerRect.top;

    if (!csPos) {
      setCsPos({ x: currentX, y: currentY });
    }

    dragInfoRef.current = {
      isDragging: true,
      offsetX: e.clientX - iconRect.left,
      offsetY: e.clientY - iconRect.top,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCsPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragInfoRef.current.isDragging) return;
    const container = containerRef.current;
    if (!container) return;

    const dx = Math.abs(e.clientX - dragInfoRef.current.startX);
    const dy = Math.abs(e.clientY - dragInfoRef.current.startY);
    if (dx > 6 || dy > 6) {
      dragInfoRef.current.moved = true;
    }

    const containerRect = container.getBoundingClientRect();
    const iconSize = 56;

    let newX = e.clientX - containerRect.left - dragInfoRef.current.offsetX;
    let newY = e.clientY - containerRect.top - dragInfoRef.current.offsetY;

    newX = Math.max(4, Math.min(newX, containerRect.width - iconSize - 4));
    newY = Math.max(4, Math.min(newY, containerRect.height - iconSize - 4));

    setCsPos({ x: newX, y: newY });
  };

  const handleCsPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragInfoRef.current.isDragging) return;
    const wasTap = !dragInfoRef.current.moved;
    dragInfoRef.current.isDragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
    if (wasTap) {
      setActiveSubPage('customer-service');
    }
  };

  // Read referral invitation code from URL (?invitationCode=... or ?inviteCode=... or ?r_code=...)
  const readReferralCodeFromUrl = (): string => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const raw =
        searchParams.get('invitationCode') ||
        searchParams.get('inviteCode') ||
        searchParams.get('r_code') ||
        searchParams.get('ref') ||
        '';
      if (raw) {
        return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      }
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      if (qIdx >= 0) {
        const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
        const hRaw =
          hashParams.get('invitationCode') ||
          hashParams.get('inviteCode') ||
          hashParams.get('r_code') ||
          hashParams.get('ref') ||
          '';
        return hRaw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      }
    } catch {
      // ignore URL parse errors
    }
    return '';
  };

  // Read dedicated Invite Wheel referral code from URL (?wheelInviteCode=W...) — strictly separate from Promotion
  const readWheelReferralCodeFromUrl = (): string => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const raw = searchParams.get('wheelInviteCode') || searchParams.get('wheelCode') || '';
      if (raw) {
        return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      }
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      if (qIdx >= 0) {
        const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
        const hRaw = hashParams.get('wheelInviteCode') || hashParams.get('wheelCode') || '';
        return hRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      }
    } catch {
      // ignore URL parse errors
    }
    return '';
  };

  // Dynamic page title: 'Lottery' while splash screen is showing, automatically changes to 'DMX CLUB' once opened
  const [showAvatarPickerModal, setShowAvatarPickerModal] = useState(false);

  useEffect(() => {
    document.title = 'DMX CLUB';
  }, [screen]);

  // 2-second splash screen on initial load:
  // If user arrives via an invitation URL or Invite Wheel URL, land directly on Register with code auto-filled.
  useEffect(() => {
    const urlWheelCode = readWheelReferralCodeFromUrl();
    const urlInviteCode = readReferralCodeFromUrl();
    if (urlWheelCode) {
      setWheelInviteCode(urlWheelCode);
    }
    if (urlInviteCode || urlWheelCode) {
      setInviteCode(urlInviteCode || urlWheelCode);
      setIsInviteCodeLocked(true);
    }

    const savedNav = readPersistedNavState();
    const didInstantResume = Boolean(initialBootRef.current?.instantResume);

    let cancelled = false;
    const splashDelayMs = didInstantResume
      ? 0
      : savedNav && !urlWheelCode && !urlInviteCode
        ? 0
        : 1710;
    const fetchInitialSession = async (): Promise<{
      account: AccountSummary | null;
      unauthorized: boolean;
    }> => {
      const retryDelays = [600, 1200, 1800, 2400];
      let consecutive401 = 0;
      for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
        try {
          const data = await api.getAccountSummary();
          return { account: data.account || null, unauthorized: false };
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            consecutive401 += 1;
            // Confirm 401 twice when resuming a logged-in session to avoid false logouts on browser refresh
            if (!didInstantResume || consecutive401 >= 2) {
              return { account: null, unauthorized: true };
            }
          }
          if (attempt < retryDelays.length) {
            await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
          }
        }
      }
      return { account: null, unauthorized: false };
    };

    const sessionPromise = fetchInitialSession();

    const timer = setTimeout(() => {
      if (cancelled) return;
      // Restore session via server-verified HttpOnly cookie first — even if opened from a wheel/referral link
      Promise.resolve(sessionPromise).then(async (res) => {
        if (cancelled) return;
        if (!res || !res.account) {
          if (urlWheelCode || urlInviteCode) {
            if (res?.unauthorized || !didInstantResume) {
              setStoredSessionToken(null);
              clearPersistedNavState();
              clearCachedAccountSummary();
              setActivePhoneId(null);
              setAccountSummary(null);
              setActiveSubPage(null);
              setScreen('register');
            }
            return;
          }
          if (res?.unauthorized) {
            setStoredSessionToken(null);
            clearPersistedNavState();
            clearCachedAccountSummary();
            setActivePhoneId(null);
            setAccountSummary(null);
            setActiveSubPage(null);
            setActiveBottomTab('home');
            setScreen('home');
          } else if (!didInstantResume) {
            setActiveBottomTab('home');
            setActiveSubPage(null);
            setScreen('home');
          }
          return;
        }
        // User is already logged in — strip any referral query params so new tabs/refreshes never jump to Register
        if (urlWheelCode || urlInviteCode) {
          clearReferralParamsFromUrl();
          setIsInviteCodeLocked(false);
        }
        writeCachedAccountSummary(res.account);
        setAccountSummary(res.account);
        setActivePhoneId(res.account.phone);
        if (res.account.language === 'hi' || res.account.language === 'en') {
          setAppLanguage(res.account.language);
        }

        if (didInstantResume) {
          return;
        }

        if (savedNav) {
          // Resume directly to the exact tab/game/subpage where the user refreshed!
          setResumedFromRefresh(true);
          setActiveBottomTab(savedNav.tab);
          setSubPageReturnTo(savedNav.returnTo);
          setActiveSubPage(savedNav.subPage);
          setScreen('home');
        } else {
          setScreen('home');
        }
      });
    }, splashDelayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // Persist current tab/game/subpage whenever user navigates inside authenticated app
  useEffect(() => {
    if (screen !== 'home' || !activePhoneId) return;
    writePersistedNavState({
      tab: activeBottomTab,
      subPage: activeSubPage,
      returnTo: subPageReturnTo,
    });
  }, [screen, activePhoneId, activeBottomTab, activeSubPage, subPageReturnTo]);

  // Keep modal flags up to date for hardware Back button dismissal
  useEffect(() => {
    modalGuardRef.current = {
      pendingGameLaunch: Boolean(pendingGameLaunch),
      showLogoutModal,
      showFirstDepositModal,
      showAvatarPickerModal,
    };
  }, [pendingGameLaunch, showLogoutModal, showFirstDepositModal, showAvatarPickerModal]);

  // Sync in-app navigation states with browser History API so hardware Back steps back page-by-page
  useEffect(() => {
    if (screen === 'splash') return;
    const snap: AppNavSnapshot = {
      screen,
      tab: activeBottomTab,
      subPage: activeSubPage,
      returnTo: subPageReturnTo,
    };
    currentNavRef.current = snap;

    const sameSnap = (a?: AppNavSnapshot, b?: AppNavSnapshot) =>
      Boolean(
        a &&
          b &&
          a.screen === b.screen &&
          a.tab === b.tab &&
          a.subPage === b.subPage
      );

    if (!navHistoryReadyRef.current) {
      navHistoryReadyRef.current = true;
      navStackRef.current = [snap];
      try {
        window.history.replaceState({ slwinAppNav: true, idx: 0, snap }, '');
      } catch {
        // ignore history API errors
      }
      return;
    }

    if (skipNextNavSyncRef.current) {
      skipNextNavSyncRef.current = false;
      return;
    }

    const stack = navStackRef.current;
    const top = stack[stack.length - 1];
    if (sameSnap(top, snap)) {
      return;
    }

    const prev = stack.length >= 2 ? stack[stack.length - 2] : undefined;
    if (sameSnap(prev, snap)) {
      // User tapped an in-app Back arrow back to the immediate previous entry — align browser history
      navStackRef.current = stack.slice(0, -1);
      pendingBackSyncRef.current = true;
      try {
        window.history.back();
      } catch {
        pendingBackSyncRef.current = false;
      }
      return;
    }

    const nextIdx = stack.length;
    navStackRef.current = [...stack, snap];
    try {
      window.history.pushState({ slwinAppNav: true, idx: nextIdx, snap }, '');
    } catch {
      // ignore history API errors
    }
  }, [screen, activeBottomTab, activeSubPage, subPageReturnTo]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (pendingBackSyncRef.current) {
        pendingBackSyncRef.current = false;
        return;
      }

      // If an overlay modal is open, close it first and stay on the current page
      const modals = modalGuardRef.current;
      if (
        modals.pendingGameLaunch ||
        modals.showLogoutModal ||
        modals.showFirstDepositModal ||
        modals.showAvatarPickerModal
      ) {
        if (modals.pendingGameLaunch) {
          inOutPrefetchRef.current = null;
          setPendingGameLaunch(null);
        }
        if (modals.showLogoutModal) setShowLogoutModal(false);
        if (modals.showFirstDepositModal) setShowFirstDepositModal(false);
        if (modals.showAvatarPickerModal) setShowAvatarPickerModal(false);
        try {
          window.history.pushState(
            {
              slwinAppNav: true,
              idx: Math.max(0, navStackRef.current.length - 1),
              snap: currentNavRef.current,
            },
            ''
          );
        } catch {
          // ignore
        }
        return;
      }

      const state = event.state as { slwinAppNav?: boolean; idx?: number; snap?: AppNavSnapshot } | null;
      if (state?.slwinAppNav && state.snap) {
        const targetSnap = state.snap;
        const targetIdx = typeof state.idx === 'number' && state.idx >= 0 ? state.idx : 0;
        navStackRef.current =
          targetIdx < navStackRef.current.length
            ? navStackRef.current.slice(0, targetIdx + 1)
            : [targetSnap];
        skipNextNavSyncRef.current = true;
        setScreen(targetSnap.screen);
        setActiveBottomTab(targetSnap.tab);
        setSubPageReturnTo(targetSnap.returnTo);
        setActiveSubPage(targetSnap.subPage);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return;
      }

      // Fallback if user landed on a deeper subPage/tab without a prior history entry
      const curr = currentNavRef.current;
      if (curr.subPage) {
        const fallbackSnap: AppNavSnapshot = {
          screen: curr.screen,
          tab: curr.tab,
          subPage: curr.returnTo || null,
          returnTo: null,
        };
        navStackRef.current = [fallbackSnap];
        skipNextNavSyncRef.current = true;
        setSubPageReturnTo(null);
        setActiveSubPage(fallbackSnap.subPage);
        try {
          window.history.pushState({ slwinAppNav: true, idx: 0, snap: fallbackSnap }, '');
        } catch {
          // ignore
        }
      } else if (curr.screen === 'home' && curr.tab !== 'home') {
        const homeSnap: AppNavSnapshot = {
          screen: 'home',
          tab: 'home',
          subPage: null,
          returnTo: null,
        };
        navStackRef.current = [homeSnap];
        skipNextNavSyncRef.current = true;
        setActiveBottomTab('home');
        try {
          window.history.pushState({ slwinAppNav: true, idx: 0, snap: homeSnap }, '');
        } catch {
          // ignore
        }
      } else if (curr.screen === 'login' || curr.screen === 'register') {
        const homeSnap: AppNavSnapshot = {
          screen: 'home',
          tab: 'home',
          subPage: null,
          returnTo: null,
        };
        navStackRef.current = [homeSnap];
        skipNextNavSyncRef.current = true;
        setActiveBottomTab('home');
        setActiveSubPage(null);
        setScreen('home');
        try {
          window.history.pushState({ slwinAppNav: true, idx: 0, snap: homeSnap }, '');
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Show sticky 4-category bar at the top when scrolling down past Home category cards
  useEffect(() => {
    if (screen !== 'home' || activeBottomTab !== 'home' || activeSubPage !== null) {
      setShowStickyHomeCategories(false);
      return;
    }

    const handleScroll = () => {
      const catEl = homeCategoryRowRef.current;
      if (catEl) {
        const rect = catEl.getBoundingClientRect();
        setShowStickyHomeCategories(rect.bottom <= 8);
      } else {
        setShowStickyHomeCategories(window.scrollY > 300);
      }

      const casinoTop = homeCasinoSectionRef.current?.getBoundingClientRect().top ?? Infinity;
      const slotsTop = homeSlotsSectionRef.current?.getBoundingClientRect().top ?? Infinity;
      const miniGamesTop = homeMiniGamesSectionRef.current?.getBoundingClientRect().top ?? Infinity;
      if (casinoTop <= 130) {
        setActiveStickyCategory('casino');
      } else if (slotsTop <= 130) {
        setActiveStickyCategory('slots');
      } else if (miniGamesTop <= 130) {
        setActiveStickyCategory('mini-games');
      } else {
        setActiveStickyCategory('popular');
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [screen, activeBottomTab, activeSubPage]);

  // Fetch live Promotion (Agency) summary whenever Promotion tab or any Promotion subpage is active
  const fetchPromotionSummaryFromServer = async () => {
    if (!activePhoneId) return;
    try {
      const data = await api.getPromotionSummary();
      setPromotionData(data);
    } catch {
      // keep previous promotionData on transient error
    }
  };

  useEffect(() => {
    if (screen !== 'home' || !activePhoneId) return;
    const isPromoSubpage =
      activeSubPage === 'promo-new-subordinates' ||
      activeSubPage === 'promo-subordinate-data' ||
      activeSubPage === 'promo-commission-detail' ||
      activeSubPage === 'promo-rules' ||
      activeSubPage === 'promo-rebate-ratio';
    if (activeBottomTab === 'promotion' || isPromoSubpage) {
      fetchPromotionSummaryFromServer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activePhoneId, activeBottomTab, activeSubPage]);

  // Show Extra First Deposit Bonus popup once automatically on login or app entry
  useEffect(() => {
    if (screen !== 'home' || !activePhoneId) return;
    if (firstDepositShownForSessionRef.current === activePhoneId) return;
    firstDepositShownForSessionRef.current = activePhoneId;

    if (isFirstDepositPopupSuppressedToday(activePhoneId)) return;

    let cancelled = false;
    api
      .getFirstDepositBonusState()
      .then((res) => {
        if (cancelled) return;
        setFirstDepositBonusState(res);
        if (!res.claimed) {
          setShowFirstDepositModal(true);
        }
      })
      .catch(() => {
        // Fallback: still show once on fresh login if server check transiently fails
        if (!cancelled) {
          setShowFirstDepositModal(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [screen, activePhoneId]);

  // Fetch live Activity bonus totals and claimable bonuses (synced with Commission Details & VIP)
  const fetchActivityBonusSummaryFromServer = async () => {
    if (!activePhoneId) return;
    try {
      const data = await api.getActivityBonusSummary();
      setActivityBonusSummary(data);
    } catch {
      // keep previous summary on transient error
    }
  };

  useEffect(() => {
    if (screen !== 'home' || !activePhoneId) return;
    if (
      activeBottomTab === 'activity' ||
      activeSubPage === 'attendance' ||
      activeSubPage === 'bonus-details'
    ) {
      fetchActivityBonusSummaryFromServer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activePhoneId, activeBottomTab, activeSubPage]);

  // Auto-slide banner carousel every 3.5 seconds when on home screen
  useEffect(() => {
    if (screen !== 'home' || activeBottomTab !== 'home' || activeSubPage !== null) return;
    const interval = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % BANNERS.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [screen, activeBottomTab, activeSubPage]);

  // Speaker announcement upward slide transition ("animation up gone and come next")
  useEffect(() => {
    if (screen !== 'home' || activeBottomTab !== 'home' || activeSubPage !== null) return;
    const interval = setInterval(() => {
      setIsNoticeAnimating(true);
      setTimeout(() => {
        setCurrentNoticeIndex((prev) => (prev + 1) % SPEAKER_ANNOUNCEMENTS.length);
        setIsNoticeAnimating(false);
      }, 450);
    }, 3600);
    return () => clearInterval(interval);
  }, [screen, activeBottomTab, activeSubPage]);

  // Fetch authoritative account summary from Express server
  const fetchAccountSummaryFromServer = async (showSpinner = true) => {
    if (!activePhoneId) return;
    if (showSpinner) setIsLoading(true);
    try {
      const res = await api.getAccountSummary();
      writeCachedAccountSummary(res.account);
      setAccountSummary(res.account);
      if (res.account.language === 'hi' || res.account.language === 'en') {
        setAppLanguage(res.account.language);
      }
    } catch (err) {
      // Never auto-logout on transient network/5xx errors or a single race 401.
      // Only clear session if two consecutive server checks explicitly return HTTP 401.
      if (err instanceof ApiError && err.status === 401) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        try {
          const retryRes = await api.getAccountSummary();
          writeCachedAccountSummary(retryRes.account);
          setAccountSummary(retryRes.account);
          if (retryRes.account.language === 'hi' || retryRes.account.language === 'en') {
            setAppLanguage(retryRes.account.language);
          }
          return;
        } catch (retryErr) {
          if (retryErr instanceof ApiError && retryErr.status === 401) {
            setStoredSessionToken(null);
            clearPersistedNavState();
            clearCachedAccountSummary();
            setActivePhoneId(null);
            setAccountSummary(null);
            setActiveSubPage(null);
            setScreen('login');
          }
        }
      }
    } finally {
      if (showSpinner) setIsLoading(false);
    }
  };

  // Sync intentional logout across open tabs without ever auto-logging out on tab switch
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_SYNC_STORAGE_KEY && e.newValue) {
        setStoredSessionToken(null);
        clearCachedAccountSummary();
        setActivePhoneId(null);
        setAccountSummary(null);
        setActiveSubPage(null);
        setSubPageReturnTo(null);
        setActiveBottomTab('home');
        setScreen('login');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Keep UI synced with Cloud SQL server-side account state via REST polling
  useEffect(() => {
    if (!activePhoneId) {
      setAccountSummary(null);
      return;
    }

    fetchAccountSummaryFromServer(false);

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAccountSummaryFromServer(false);
      }
    }, 15000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchAccountSummaryFromServer(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePhoneId]);

  const showToast = useCallback((msg: string) => {
    const cleaned = msg.replace(/[\u2705\u2714\ufe0f]/g, '').trim();
    if (!cleaned) return;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(cleaned);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const isPublicGuestSubPage = (page: SubPage): boolean =>
    page === null ||
    isGameCollectionSubPage(page) ||
    page === 'customer-service' ||
    page === 'beginners-guide' ||
    page === 'about-us';

  const openSubPage = (page: SubPage, returnTo: SubPage = null) => {
    if (!activePhoneId && !isPublicGuestSubPage(page)) {
      showToast('Please log in to continue');
      setScreen('login');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    setResumedFromRefresh(false);
    if (page !== 'deposit') {
      setDepositInitialAmount(null);
    }
    setSubPageReturnTo(returnTo);
    setActiveSubPage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const openDepositWithAmount = (amount: number | null, returnTo: SubPage = null) => {
    if (!activePhoneId) {
      showToast('Please log in to deposit');
      setScreen('login');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    setResumedFromRefresh(false);
    setDepositInitialAmount(amount);
    setSubPageReturnTo(returnTo);
    setActiveSubPage('deposit');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Switch bottom navigation tab with data loading spinner so UI never feels frozen
  const handleSelectBottomTab = (tab: BottomTab) => {
    if (!activePhoneId && tab !== 'home') {
      showToast('Please log in to continue');
      setScreen('login');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    setResumedFromRefresh(false);
    if (tab === 'get500') {
      openSubPage('invite-wheel', null);
      return;
    }
    setActiveSubPage(null);
    setSubPageReturnTo(null);
    if (tab === activeBottomTab) return;
    setIsLoading(true);
    setActiveBottomTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setTimeout(() => {
      setIsLoading(false);
    }, 240);
  };

  const scrollToHomeSection = (refObj: React.RefObject<HTMLDivElement | null>) => {
    const el = refObj.current;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const handleSelectStickyHomeCategory = (
    cat: 'popular' | 'mini-games' | 'slots' | 'casino'
  ) => {
    setActiveStickyCategory(cat);
    const targetRef =
      cat === 'mini-games'
        ? homeMiniGamesSectionRef
        : cat === 'slots'
        ? homeSlotsSectionRef
        : cat === 'casino'
        ? homeCasinoSectionRef
        : homePopularSectionRef;
    scrollToHomeSection(targetRef);
  };

  const loadGiftRedeemHistory = useCallback(async () => {
    if (!activePhoneId) return;
    try {
      const res = await api.getGiftRedeemHistory();
      setGiftRedeemHistory(res.history || []);
      if (typeof res.dailyClaimsUsed === 'number') setGiftDailyClaimsUsed(res.dailyClaimsUsed);
      if (typeof res.dailyClaimsLimit === 'number') setGiftDailyClaimsLimit(res.dailyClaimsLimit);
    } catch {
      // keep current list on transient fetch error
    }
  }, [activePhoneId]);

  useEffect(() => {
    if (activeSubPage === 'gift' && activePhoneId) {
      loadGiftRedeemHistory();
    }
  }, [activeSubPage, activePhoneId, loadGiftRedeemHistory]);

  const handleOpenGiftPage = () => {
    openSubPage('gift', null);
    loadGiftRedeemHistory();
  };

  const handleCloseGiftPage = () => {
    setActiveSubPage(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleReceiveGiftCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = giftCodeInput.trim();
    if (!cleaned) {
      showToast('Please enter gift code');
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.redeemGiftCode(cleaned);
      setAccountSummary(res.account);
      setGiftRedeemHistory((prev) => [res.claim, ...prev.filter((item) => item.id !== res.claim.id)]);
      if (typeof res.dailyClaimsUsed === 'number') setGiftDailyClaimsUsed(res.dailyClaimsUsed);
      if (typeof res.dailyClaimsLimit === 'number') setGiftDailyClaimsLimit(res.dailyClaimsLimit);
      setGiftCodeInput('');
      setIsLoading(false);
      showToast(res.message || `Gift code redeemed! +₹${res.amount.toFixed(2)}`);
    } catch (error) {
      setIsLoading(false);
      showToast(error instanceof Error ? error.message : 'Invalid gift code');
    }
  };

  // Refresh account data & real balance from server with loader
  const handleRefreshBalance = async () => {
    await fetchAccountSummaryFromServer(true);
    showToast('Refresh successfully');
  };


  const handleCopyText = async (text: string, toastLabel = 'Copy successfully') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback errors
    }
    showToast(toastLabel);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedPhone = loginPhone.replace(/\D/g, '');
    if (sanitizedPhone.length < 5 || sanitizedPhone.length > 20) {
      showToast('Please enter a valid phone number');
      return;
    }
    if (!loginPassword.trim()) {
      showToast('Please enter your password');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.login(sanitizedPhone, loginPassword, loginCountry);
      setStoredSessionToken(res.token);
      writeCachedAccountSummary(res.account);
      setAccountSummary(res.account);
      setActivePhoneId(res.account.phone || sanitizedPhone);
      clearReferralParamsFromUrl();
      setIsInviteCodeLocked(false);
      setIsLoading(false);
      showToast('Login successfully');
      const rootHomeSnap: AppNavSnapshot = {
        screen: 'home',
        tab: 'home',
        subPage: null,
        returnTo: null,
      };
      navStackRef.current = [rootHomeSnap];
      skipNextNavSyncRef.current = true;
      try {
        window.history.replaceState({ slwinAppNav: true, idx: 0, snap: rootHomeSnap }, '');
      } catch {
        // ignore
      }
      setActiveBottomTab('home');
      setActiveSubPage(null);
      setSubPageReturnTo(null);
      setScreen('home');
    } catch (error) {
      setIsLoading(false);
      showToast(error instanceof Error ? error.message : 'Login failed');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedPhone = regPhone.replace(/\D/g, '');
    if (sanitizedPhone.length < 5 || sanitizedPhone.length > 20) {
      showToast('Please enter a valid phone number');
      return;
    }
    if (!regPassword.trim()) {
      showToast('Please set a password');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      showToast('Passwords do not match');
      return;
    }
    if (!agreePrivacy) {
      showToast('Please agree to the Privacy Agreement');
      return;
    }

    const sanitizedBoxCode = inviteCode.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const boxIsWheelCode = /^W[0-9]{6,12}$/i.test(sanitizedBoxCode);
    const sanitizedInvite = boxIsWheelCode ? '' : sanitizedBoxCode;
    const sanitizedWheelInvite = (boxIsWheelCode ? sanitizedBoxCode : wheelInviteCode)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 16);

    setIsLoading(true);
    try {
      const res = await api.register({
        phone: sanitizedPhone,
        countryCode: regCountry,
        password: regPassword,
        inviteCode: sanitizedInvite,
        ...(sanitizedWheelInvite ? { wheelInviteCode: sanitizedWheelInvite } : {}),
      });
      setStoredSessionToken(res.token);
      writeCachedAccountSummary(res.account);
      setAccountSummary(res.account);
      setActivePhoneId(res.account.phone || sanitizedPhone);
      clearReferralParamsFromUrl();

      setRegPhone('');
      setRegPassword('');
      setRegConfirmPassword('');
      setInviteCode('');
      setIsInviteCodeLocked(false);
      setWheelInviteCode('');

      setIsLoading(false);
      showToast('Register successfully');
      const rootHomeSnap: AppNavSnapshot = {
        screen: 'home',
        tab: 'home',
        subPage: null,
        returnTo: null,
      };
      navStackRef.current = [rootHomeSnap];
      skipNextNavSyncRef.current = true;
      try {
        window.history.replaceState({ slwinAppNav: true, idx: 0, snap: rootHomeSnap }, '');
      } catch {
        // ignore
      }
      setActiveBottomTab('home');
      setActiveSubPage(null);
      setSubPageReturnTo(null);
      setScreen('home');
    } catch (error) {
      setIsLoading(false);
      showToast(error instanceof Error ? error.message : 'Registration failed');
    }
  };

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    setIsLoading(true);
    await api.logout();
    setTimeout(() => {
      setActivePhoneId(null);
      setAccountSummary(null);
      setPromotionData(null);
      setActivityBonusSummary(null);
      setFirstDepositBonusState(null);
      setShowFirstDepositModal(false);
      setPendingGameLaunch(null);
      setIsJoiningGame(false);
      setDepositInitialAmount(null);
      firstDepositShownForSessionRef.current = null;
      clearPersistedNavState();
      clearCachedAccountSummary();
      try {
        window.localStorage.setItem(LOGOUT_SYNC_STORAGE_KEY, String(Date.now()));
      } catch {
        // ignore storage errors
      }
      setResumedFromRefresh(false);
      setActiveSubPage(null);
      setSubPageReturnTo(null);
      setActiveBottomTab('home');
      setIsLoading(false);
      setScreen('login');
    }, 260);
  };

  const handleSwitchScreen = (target: 'login' | 'register') => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setScreen(target);
    }, 250);
  };

  // Eagerly warm-preload & decode Aviator splash and stage images once on Home so they render with 0ms delay
  useEffect(() => {
    if (screen !== 'home') return;
    const t = window.setTimeout(() => {
      preloadAviatorImages();
    }, 450);
    return () => window.clearTimeout(t);
  }, [screen]);

  const handleRequestJoinGame = (
    target: 'wingo' | 'aviator' | 'aviator-spribe' | 'inout-game' | 'unavailable',
    title: string,
    inoutGame?: InOutGameCatalogItem
  ) => {
    if (isJoiningGame) return;
    if (!activePhoneId) {
      showToast('Please log in to play');
      setActiveSubPage(null);
      setScreen('login');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (target === 'aviator' || target === 'aviator-spribe') {
      preloadAviatorImages(target === 'aviator-spribe' ? 'spribe' : 'main');
    } else if (target === 'inout-game' && inoutGame) {
      // Pre-resolve InOut launch URL while the user taps Confirm so game opens immediately
      const mode = inoutGame.gameMode;
      const entry: {
        gameMode: string;
        promise: Promise<InOutGameLaunchResponse>;
        resolved: InOutGameLaunchResponse | null;
        createdAtMs: number;
      } = {
        gameMode: mode,
        promise: api.getInOutGameUrl(mode, accountSummary?.language),
        resolved: null,
        createdAtMs: Date.now(),
      };
      entry.promise
        .then((res) => {
          entry.resolved = res;
        })
        .catch(() => {});
      inOutPrefetchRef.current = entry;
    }
    setPendingGameLaunch({ target, title, inoutGame });
  };

  const handleConfirmJoinGame = async () => {
    if (!pendingGameLaunch || isJoiningGame) return;
    const { target, title, inoutGame } = pendingGameLaunch;
    setIsJoiningGame(true);
    setPendingGameLaunch(null);

    const returnOrigin: SubPage = isGameCollectionSubPage(activeSubPage) ? activeSubPage : null;

    if (target === 'inout-game' && inoutGame) {
      setSelectedInOutGame(inoutGame);
      try {
        window.sessionStorage.setItem(INOUT_GAME_STORAGE_KEY, inoutGame.gameMode);
        window.localStorage.setItem(INOUT_GAME_STORAGE_KEY, inoutGame.gameMode);
      } catch {
        // ignore storage errors
      }
      void fetchAccountSummaryFromServer(false);
      const rawPrefetched =
        inOutPrefetchRef.current && inOutPrefetchRef.current.gameMode === inoutGame.gameMode
          ? inOutPrefetchRef.current
          : null;
      const prefetched =
        rawPrefetched && Date.now() - rawPrefetched.createdAtMs < 60_000
          ? rawPrefetched
          : null;
      inOutPrefetchRef.current = null;

      if (prefetched?.resolved) {
        setInOutLaunchCache(prefetched.resolved);
        setInOutPendingPromise(null);
      } else {
        setInOutLaunchCache(null);
        setInOutPendingPromise(
          prefetched ? prefetched.promise : api.getInOutGameUrl(inoutGame.gameMode, accountSummary?.language)
        );
      }
      openSubPage('inout-game', returnOrigin);
      setIsJoiningGame(false);
      return;
    }

    setIsLoading(true);
    try {
      if (target === 'aviator' || target === 'aviator-spribe') {
        const aviChannel = target === 'aviator-spribe' ? 'spribe' : 'main';
        void fetchAccountSummaryFromServer(false);
        await Promise.allSettled([
          preloadAviatorImages(aviChannel, 1800),
          api.getAviatorState(false, aviChannel),
        ]);
        openSubPage(target, returnOrigin);
      } else if (target === 'wingo') {
        void fetchAccountSummaryFromServer(false);
        await Promise.allSettled([api.getWinGoState('30s', 1)]);
        openSubPage('wingo', returnOrigin);
      } else {
        showToast(`${title} is currently under maintenance`);
      }
    } finally {
      setIsLoading(false);
      setIsJoiningGame(false);
    }
  };

  const nextNoticeIndex = (currentNoticeIndex + 1) % SPEAKER_ANNOUNCEMENTS.length;

  // Resolved profile values for current user from authoritative server summary
  const displayUid =
    accountSummary?.uid || (activePhoneId ? derivePlayerUid(activePhoneId) : '26151543');
  const displayMemberName =
    accountSummary?.memberName ||
    (activePhoneId ? deriveMemberName(activePhoneId) : 'MEMBERNNGEZTTQ');
  const displayAgencyInviteCode =
    accountSummary?.agencyInviteCode || deriveAgencyInviteCode(displayUid);
  const displayLastLogin = accountSummary?.lastLogin || formatTimestamp(null);
  const displayBalance = accountSummary?.balance ?? 0;
  const displayVipLevel = accountSummary?.vipLevel ?? 0;
  const currentSafeRate =
    displayVipLevel > 0
      ? VIP_LEVELS[Math.min(9, displayVipLevel - 1)]?.safeRate || '0.1%'
      : '0.1%';

  return (
    <div className="min-h-dvh w-full bg-[#faf5f2] sm:bg-[#efe6e1] flex justify-center items-stretch select-none overflow-x-hidden font-sans">
      {/* Mobile App Container */}
      <div
        ref={containerRef}
        className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] relative flex flex-col shadow-2xl overflow-hidden"
      >
        {/* 2-Second Full-Screen 9:16 Splash Screen */}
        {screen === 'splash' && (
          <div className="fixed inset-0 z-50 bg-[#faf5f2] flex items-center justify-center">
            <div className="w-full max-w-[430px] h-dvh relative overflow-hidden bg-[#faf5f2]">
              <img
                src={SPLASH_IMAGE_URL}
                alt="Welcome to DMX CLUB"
                loading="eager"
                decoding="sync"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block select-none"
              />
            </div>
          </div>
        )}

        {/* Data Loading Overlay: Pure circular rotating coral ring + animated DMX CLUB logo (no square box) */}
        {isLoading && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#faf5f2]/75 backdrop-blur-[2px] pointer-events-auto">
            <div className="relative flex items-center justify-center w-[144px] h-[144px] rounded-full">
              <svg
                className="absolute inset-0 w-full h-full animate-spin"
                style={{ animationDuration: '1.05s' }}
                viewBox="0 0 120 120"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="appCoralLoaderGrad" x1="15%" y1="95%" x2="95%" y2="25%">
                    <stop offset="0%" stopColor="#ffc1ab" stopOpacity="0.85" />
                    <stop offset="50%" stopColor="#ff7e52" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#f9593b" stopOpacity="1" />
                  </linearGradient>
                  <linearGradient id="appCoralLoaderGrad2" x1="85%" y1="5%" x2="15%" y2="85%">
                    <stop offset="0%" stopColor="#ff9a76" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#f9593b" stopOpacity="0.18" />
                  </linearGradient>
                </defs>
                <path
                  d="M 65.5 113.7 A 54 54 0 1 1 113.5 52.5"
                  stroke="url(#appCoralLoaderGrad)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M 24 22 A 54 54 0 0 1 88 14"
                  stroke="url(#appCoralLoaderGrad2)"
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
          </div>
        )}

        {/* Toast Notification */}
        {toastMessage && (() => {
          const normalized = toastMessage.trim().toLowerCase();
          const showDoneSymbol =
            normalized === 'login successfully' ||
            normalized === 'register successfully' ||
            normalized === 'refresh successfully' ||
            normalized === 'copied';

          return (
            <div className="fixed inset-0 z-[9999] pointer-events-none flex items-center justify-center px-6">
              {showDoneSymbol ? (
                <div className="w-[134px] min-h-[112px] px-4 py-4 rounded-[10px] bg-[#1f2433]/92 text-white shadow-[0_10px_28px_rgba(0,0,0,0.3)] flex flex-col items-center justify-center gap-2.5 text-center">
                  <svg
                    width="34"
                    height="34"
                    viewBox="0 0 36 36"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <path
                      d="M8.5 18.8L15.2 25.2L27.8 11.5"
                      stroke="#ffffff"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="text-[13.5px] font-normal leading-[1.35] text-white/95 max-w-[112px]">
                    {toastMessage}
                  </span>
                </div>
              ) : (
                <div className="max-w-[272px] px-5 py-3 rounded-[10px] bg-[#1f2433]/92 text-white shadow-[0_10px_28px_rgba(0,0,0,0.3)] text-center">
                  <span className="text-[13.5px] font-normal leading-[1.45] text-white/95 whitespace-pre-line block">
                    {toastMessage}
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Animated Logout Confirmation Modal Popup (Warm Light Theme) */}
        {showLogoutModal && (
          <div
            onClick={() => setShowLogoutModal(false)}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-7 animate-backdrop-fade"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[332px] rounded-[18px] bg-white px-6 pt-7 pb-6 flex flex-col items-center shadow-[0_14px_38px_rgba(30,36,51,0.22)] animate-modal-pop"
            >
              {/* Circular Coral Exclamation Badge */}
              <div className="w-[70px] h-[70px] rounded-full bg-gradient-to-b from-[#ff7e52] to-[#f9593b] flex items-center justify-center shadow-[0_4px_14px_rgba(249,89,59,0.38)]">
                <div className="flex flex-col items-center justify-center gap-[5px]">
                  <span className="w-[6.5px] h-[25px] rounded-full bg-white block" />
                  <span className="w-[7.5px] h-[7.5px] rounded-full bg-white block" />
                </div>
              </div>

              {/* Prompt Heading */}
              <h3 className="text-[#1f2433] text-[18px] font-bold tracking-tight mt-5 mb-6 text-center">
                Do you want to log out?
              </h3>

              {/* Confirm Solid Coral Gradient Pill Button */}
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="w-full h-[44px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f9593b] text-white text-[16px] font-medium tracking-wide shadow-[0_4px_12px_rgba(249,89,59,0.28)] active:scale-[0.98] transition-transform focus:outline-none"
              >
                Confirm
              </button>

              {/* Cancel Outlined Coral Pill Button */}
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="w-full h-[44px] mt-3 rounded-full border border-[#f9593b]/70 bg-white text-[#f9593b] text-[16px] font-medium tracking-wide active:scale-[0.98] transition-transform focus:outline-none"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* LOGIN SCREEN (Warm Coral-Orange Light Theme) */}
        {screen === 'login' && (
          <div className="flex-1 flex flex-col bg-[#fbf6f4] pb-16">
            {/* Top Coral-Orange Header */}
            <div className="bg-gradient-to-b from-[#ff7a52] to-[#f85636] px-4 pt-3 pb-5 text-white">
              <div className="relative flex items-center justify-center h-11 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('home');
                    setActiveSubPage(null);
                    setScreen('home');
                  }}
                  aria-label="Back to Home"
                  className="absolute left-0 p-1 text-white/95 hover:text-white active:scale-95 transition-transform"
                >
                  <ChevronLeft className="w-6 h-6 stroke-[2]" />
                </button>

                <img
                  src="/assets/aistudio/1000126938_f5009c4d.png"
                  alt="DMX CLUB"
                  draggable={false}
                  loading="eager"
                  decoding="sync"
                  className="h-9 w-auto object-contain select-none"
                />
              </div>

              <h1 className="text-[19px] font-bold text-white mb-1.5 tracking-wide">
                Log in
              </h1>
              <p className="text-[11.5px] leading-[1.45] text-white/90 font-normal">
                Please log in with your phone number
                <br />
                If you forget your password, please contact customer service
              </p>
            </div>

            {/* Single Phone Number Tab */}
            <div className="px-5 pt-3 bg-white">
              <div className="flex flex-col items-center justify-center pb-2.5 border-b-[2px] border-[#f9593b]">
                <PhoneIcon />
                <span className="text-[14px] font-semibold text-[#f9593b] mt-1 tracking-wide">
                  Phone Number
                </span>
              </div>
            </div>

            {/* Login Form */}
            <form onSubmit={handleLoginSubmit} className="px-5 pt-6 flex flex-col gap-5">
              <div>
                <div className="flex items-center gap-2.5 mb-2.5">
                  <PhoneIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Phone number
                  </label>
                </div>

                <div className="flex items-center gap-2.5 relative">
                  <button
                    type="button"
                    onClick={() => setShowLoginCountryDropdown(!showLoginCountryDropdown)}
                    className="h-[46px] px-3.5 w-[95px] rounded-[10px] bg-white border border-[#efe6e1] text-[#3a3f4d] text-[14px] flex items-center justify-between shrink-0 shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  >
                    <span>{loginCountry}</span>
                    <ChevronDown className="w-4 h-4 text-[#8c92a4]" />
                  </button>

                  {showLoginCountryDropdown && (
                    <div className="absolute top-[50px] left-0 w-[95px] bg-white border border-[#efe6e1] rounded-lg shadow-xl z-30 py-1">
                      {COUNTRY_CODES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setLoginCountry(code);
                            setShowLoginCountryDropdown(false);
                          }}
                          className="w-full px-3 py-1.5 text-left text-sm text-[#1f2433] hover:bg-[#fff1ec]"
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="tel"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, '').slice(0, 20))}
                    placeholder="Please enter the phone number"
                    className="h-[46px] flex-1 rounded-[10px] bg-white border border-[#efe6e1] px-4 text-[14px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5 mb-2.5">
                  <LockIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Password
                  </label>
                </div>

                <div className="relative flex items-center">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full h-[46px] rounded-[10px] bg-white border border-[#efe6e1] pl-4 pr-11 text-[14px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3.5 text-[#a0a5b1] hover:text-[#4b5263] transition-colors"
                  >
                    {showLoginPassword ? (
                      <Eye className="w-5 h-5" />
                    ) : (
                      <EyeOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => setRememberPassword(!rememberPassword)}
                  className="flex items-center gap-2 text-[12.5px] text-[#7c8291] hover:text-[#1f2433]"
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors ${
                      rememberPassword
                        ? 'bg-[#f9593b] border-[#f9593b]'
                        : 'border-[#c8cdd8] bg-white'
                    }`}
                  >
                    {rememberPassword && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </span>
                  <span>Remember password</span>
                </button>
              </div>

              <div className="pt-2 flex flex-col gap-3.5 items-center">
                <button
                  type="submit"
                  className="w-[92%] h-[44px] rounded-full bg-gradient-to-r from-[#ff7b52] to-[#f85636] text-white font-bold text-[16px] tracking-wider shadow-md active:scale-[0.99] transition-transform"
                >
                  Log in
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchScreen('register')}
                  className="w-[92%] h-[44px] rounded-full border border-[#f85636] bg-white text-[#f85636] font-bold text-[15.5px] tracking-wider active:scale-[0.99] transition-transform"
                >
                  Register
                </button>
              </div>
            </form>
          </div>
        )}

        {/* REGISTER SCREEN (100% Exact Match to Reference Screenshot) */}
        {screen === 'register' && (
          <div className="flex-1 flex flex-col bg-[#fbf6f4] pb-16">
            <div className="bg-gradient-to-b from-[#ff7a52] to-[#f85636] px-4 pt-3 pb-5 text-white">
              <div className="relative flex items-center justify-center h-11 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    if (navStackRef.current.length > 1) {
                      window.history.back();
                    } else {
                      setActiveBottomTab('home');
                      setActiveSubPage(null);
                      setScreen('home');
                    }
                  }}
                  aria-label="Back"
                  className="absolute left-0 p-1 text-white/95 hover:text-white active:scale-95 transition-transform"
                >
                  <ChevronLeft className="w-6 h-6 stroke-[2]" />
                </button>

                <img
                  src="/assets/aistudio/1000126938_f5009c4d.png"
                  alt="DMX CLUB"
                  draggable={false}
                  loading="eager"
                  decoding="sync"
                  className="h-9 w-auto object-contain select-none"
                />
              </div>

              <h1 className="text-[19px] font-bold text-white mb-1.5 tracking-wide">
                Register
              </h1>
              <p className="text-[11.5px] leading-[1.45] text-white/90 font-normal">
                Please register by phone number
              </p>
            </div>

            <div className="px-5 pt-3 bg-white">
              <div className="flex flex-col items-center justify-center pb-2.5 border-b-[2px] border-[#f9593b]">
                <PhoneIcon />
                <span className="text-[14px] font-semibold text-[#f9593b] mt-1 tracking-wide">
                  Register your phone
                </span>
              </div>
            </div>

            <form onSubmit={handleRegisterSubmit} className="px-5 pt-5 flex flex-col gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <PhoneIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Phone number
                  </label>
                </div>

                <div className="flex items-center gap-2.5 relative">
                  <button
                    type="button"
                    onClick={() => setShowRegCountryDropdown(!showRegCountryDropdown)}
                    className="h-[46px] px-3.5 w-[95px] rounded-[10px] bg-white border border-[#efe6e1] text-[#3a3f4d] text-[14px] flex items-center justify-between shrink-0 shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  >
                    <span>{regCountry}</span>
                    <ChevronDown className="w-4 h-4 text-[#8c92a4]" />
                  </button>

                  {showRegCountryDropdown && (
                    <div className="absolute top-[50px] left-0 w-[95px] bg-white border border-[#efe6e1] rounded-lg shadow-xl z-30 py-1">
                      {COUNTRY_CODES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setRegCountry(code);
                            setShowRegCountryDropdown(false);
                          }}
                          className="w-full px-3 py-1.5 text-left text-sm text-[#1f2433] hover:bg-[#fff1ec]"
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, '').slice(0, 20))}
                    placeholder="Please enter the phone number"
                    className="h-[46px] flex-1 rounded-[10px] bg-white border border-[#efe6e1] px-4 text-[13.5px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <LockIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Set password
                  </label>
                </div>

                <div className="relative flex items-center">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Set password"
                    className="w-full h-[46px] rounded-[10px] bg-white border border-[#efe6e1] pl-4 pr-11 text-[13.5px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    aria-label="Toggle set password visibility"
                    className="absolute right-3.5 text-[#a0a5b1] hover:text-[#4b5263] transition-colors"
                  >
                    {showRegPassword ? (
                      <Eye className="w-5 h-5" />
                    ) : (
                      <EyeOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <LockIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Confirm password
                  </label>
                </div>

                <div className="relative flex items-center">
                  <input
                    type={showRegConfirmPassword ? 'text' : 'password'}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full h-[46px] rounded-[10px] bg-white border border-[#efe6e1] pl-4 pr-11 text-[13.5px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                    aria-label="Toggle confirm password visibility"
                    className="absolute right-3.5 text-[#a0a5b1] hover:text-[#4b5263] transition-colors"
                  >
                    {showRegConfirmPassword ? (
                      <Eye className="w-5 h-5" />
                    ) : (
                      <EyeOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <InviteBoxIcon />
                  <label className="text-[14.5px] font-medium text-[#1f2433] tracking-wide">
                    Invite code
                  </label>
                </div>

                <input
                  type="text"
                  value={inviteCode}
                  readOnly={isInviteCodeLocked}
                  aria-readonly={isInviteCodeLocked}
                  onChange={(e) => {
                    if (isInviteCodeLocked) return;
                    setInviteCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32));
                  }}
                  placeholder="Please enter the invitation code"
                  className="w-full h-[46px] rounded-[10px] bg-white border border-[#efe6e1] px-4 text-[14px] text-[#1f2433] placeholder-[#a0a5b1] focus:outline-none focus:border-[#f9593b] shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                />
              </div>

              <div className="flex items-center pt-1 gap-2 text-[12.5px] text-[#7c8291]">
                <button
                  type="button"
                  onClick={() => setAgreePrivacy(!agreePrivacy)}
                  aria-label="Agree to Privacy Agreement"
                  className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                    agreePrivacy
                      ? 'bg-[#f9593b] border-[#f9593b]'
                      : 'border-[#c8cdd8] bg-white'
                  }`}
                >
                  {agreePrivacy && <Check className="w-3 h-3 text-white stroke-[3]" />}
                </button>
                <span>
                  I have read and agree{' '}
                  <button
                    type="button"
                    onClick={() => setShowRiskDisclosureModal(true)}
                    className="text-[#ef4444] font-medium hover:underline focus:outline-none"
                  >
                    【Privacy Agreement】
                  </button>
                </span>
              </div>

              <div className="pt-3 flex flex-col gap-3.5 items-center">
                <button
                  type="submit"
                  className="w-[92%] h-[44px] rounded-full bg-gradient-to-r from-[#ff7b52] to-[#f85636] text-white font-bold text-[16px] tracking-wider shadow-md active:scale-[0.99] transition-transform"
                >
                  Register
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchScreen('login')}
                  className="w-[92%] h-[44px] rounded-full border border-[#f85636] bg-white text-[#7c8291] text-[13.5px] tracking-wide flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
                >
                  <span>I have an account</span>
                  <span className="text-[#f85636] font-bold text-[15px]">Login</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Risk Disclosure Agreement Overlay triggered from Register Privacy Agreement */}
        {showRiskDisclosureModal && (
          <AboutUsPage
            initialDoc="risk"
            onBack={() => setShowRiskDisclosureModal(false)}
            onOpenCustomerService={() => {
              setShowRiskDisclosureModal(false);
              openSubPage('customer-service');
            }}
          />
        )}

        {/* Free-Floating & Moveable Robot Customer Service Icon on Login and Register screens */}
        {(screen === 'login' || screen === 'register') && !showRiskDisclosureModal && (
          <div
            onPointerDown={handleCsPointerDown}
            onPointerMove={handleCsPointerMove}
            onPointerUp={handleCsPointerUp}
            onPointerCancel={handleCsPointerUp}
            style={
              csPos
                ? { left: `${csPos.x}px`, top: `${csPos.y}px` }
                : { right: '16px', top: '445px' }
            }
            className="absolute z-40 w-[56px] h-[56px] rounded-full bg-white p-1 shadow-[0_6px_18px_rgba(30,80,180,0.22)] cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center"
          >
            <img
              src="/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png"
              alt="Customer Service"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none select-none"
            />
          </div>
        )}

        {/* MAIN AUTHENTICATED APP SHELL (Home / Promotion / Account / Activity / Get ₹500) */}
        {screen === 'home' && (
          <div className="flex-1 flex flex-col relative bg-[#faf5f2] text-[#1f2433]">
            {/* ===================================================================== */}
            {/* TAB 1: HOME SCREEN (100% Match to Light Warm Coral Reference)         */}
            {/* ===================================================================== */}
            {activeBottomTab === 'home' && (
              <>
                {/* Floating Sticky 4-Category Bar when scrolling down on Home (Popular, Mini games, Slots, Casino) */}
                {showStickyHomeCategories && !activeSubPage && (
                  <div className="fixed top-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[430px] bg-white/96 backdrop-blur-md border-b border-[#efe6e1] shadow-[0_6px_18px_rgba(30,36,51,0.08)] animate-sticky-bar-in">
                    <div className="grid grid-cols-4 gap-1.5 px-2.5 py-1.5">
                      {(
                        [
                          {
                            id: 'popular',
                            label: 'Popular',
                            img: '/assets/aistudio/image_6b83972c.png',
                            textColor: '#e67817',
                          },
                          {
                            id: 'mini-games',
                            label: 'Mini games',
                            img: 'https://iili.io/ook9ooN.md.png',
                            textColor: '#0ea5e9',
                          },
                          {
                            id: 'slots',
                            label: 'Slots',
                            img: '/assets/aistudio/image_b0b86569.png',
                            textColor: '#7e3af2',
                          },
                          {
                            id: 'casino',
                            label: 'Casino',
                            img: '/assets/aistudio/image_34d16a18.png',
                            textColor: '#e04736',
                          },
                        ] as const
                      ).map((cat) => {
                        const isActive = activeStickyCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleSelectStickyHomeCategory(cat.id)}
                            className={`h-[56px] rounded-[10px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.97] focus:outline-none ${
                              isActive
                                ? 'bg-[#fff5f2] border-[1.5px] border-[#f95c3c] shadow-sm'
                                : 'bg-white border border-transparent hover:bg-[#faf5f2]'
                            }`}
                          >
                            <span className="w-[30px] h-[30px] rounded-full overflow-hidden shrink-0 flex items-center justify-center">
                              <img
                                src={cat.img}
                                alt={cat.label}
                                referrerPolicy="no-referrer"
                                draggable={false}
                                className="w-full h-full object-cover scale-[1.04] select-none"
                              />
                            </span>
                            <span
                              className="text-[11px] font-semibold leading-none tracking-tight"
                              style={{ color: cat.textColor }}
                            >
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Top White App Header matching reference screenshot */}
                <header className="bg-white px-3.5 py-2.5 flex items-center justify-between shadow-[0_1px_6px_rgba(30,36,51,0.05)]">
                  <img
                    src="/assets/aistudio/1000126938_f5009c4d.png"
                    alt="DMX CLUB"
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    className="h-9 w-auto object-contain select-none"
                  />

                  {!activePhoneId ? (
                    /* Guest Header Actions: Coral-Outlined Log in & Coral-Filled Register */
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubPage(null);
                          setScreen('login');
                        }}
                        className="h-[32px] px-4 rounded-[8px] border border-[#f56c50] bg-white text-[#f05a3c] text-[13px] font-medium tracking-tight active:scale-95 transition-transform focus:outline-none"
                      >
                        Log in
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubPage(null);
                          setScreen('register');
                        }}
                        className="h-[32px] px-4 rounded-[8px] bg-gradient-to-r from-[#ff7b52] to-[#f85636] text-white text-[13px] font-medium tracking-tight shadow-[0_3px_10px_rgba(248,86,54,0.28)] active:scale-95 transition-transform focus:outline-none"
                      >
                        Register
                      </button>
                    </div>
                  ) : (
                    /* Logged-in Right Notification Icon */
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationInitialTab('notification');
                        openSubPage('notification');
                      }}
                      aria-label="Notifications"
                      className="w-8 h-8 rounded-lg bg-[#fff1ec] flex items-center justify-center border border-[#ffd0c2] active:scale-95 transition-transform"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M6 9l6 5 6-5"
                          stroke="#f9593b"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  )}
                </header>

                {/* Banner Carousel Section */}
                <div className="px-3 pt-2.5">
                  <div
                    className="relative w-full aspect-[16/9] rounded-[14px] overflow-hidden shadow-md bg-white"
                    onTouchStart={(e) => {
                      bannerTouchStartX.current = e.touches[0].clientX;
                    }}
                    onTouchEnd={(e) => {
                      if (bannerTouchStartX.current === null) return;
                      const diff = bannerTouchStartX.current - e.changedTouches[0].clientX;
                      if (Math.abs(diff) > 35) {
                        if (diff > 0) {
                          setCurrentBannerIndex((prev) => (prev + 1) % BANNERS.length);
                        } else {
                          setCurrentBannerIndex(
                            (prev) => (prev - 1 + BANNERS.length) % BANNERS.length
                          );
                        }
                      }
                      bannerTouchStartX.current = null;
                    }}
                  >
                    <div
                      className="flex w-full h-full transition-transform duration-500 ease-out"
                      style={{ transform: `translateX(-${currentBannerIndex * 100}%)` }}
                    >
                      {BANNERS.map((banner) => (
                        <div
                          key={banner.id}
                          className={`w-full h-full shrink-0 relative flex items-center justify-center overflow-hidden ${
                            banner.hasTransparentBg
                              ? 'bg-gradient-to-br from-[#ff7a4e] via-[#f44f32] to-[#c92a2a]'
                              : 'bg-[#1a1010]'
                          }`}
                        >
                          <img
                            src={banner.src}
                            alt={`Promotion Banner ${banner.id}`}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full ${
                              banner.hasTransparentBg
                                ? 'object-contain p-1 relative z-10'
                                : 'object-cover'
                            }`}
                            onError={(e) => {
                              e.currentTarget.src = banner.fallback;
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Subtle Carousel Dots */}
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                      {BANNERS.map((banner, idx) => (
                        <span
                          key={banner.id}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === currentBannerIndex
                              ? 'w-3.5 bg-white shadow-sm'
                              : 'w-1.5 bg-white/55'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* White Announcement Bar with Coral Speaker & Clean Coral Detail Pill */}
                <div className="px-3 pt-2.5">
                  <div className="h-[44px] w-full rounded-[12px] bg-white px-3 flex items-center justify-between gap-2.5 shadow-[0_2px_10px_rgba(248,90,56,0.07)] border border-[#f2e8e3]">
                    <Volume2 className="w-[19px] h-[19px] text-[#f9593b] shrink-0" />

                    <div className="flex-1 h-[34px] overflow-hidden relative">
                      <div
                        className={`flex flex-col ${
                          isNoticeAnimating
                            ? 'transition-transform duration-[450ms] ease-in-out -translate-y-[34px]'
                            : 'translate-y-0'
                        }`}
                      >
                        <div className="h-[34px] flex items-center">
                          <p className="text-[11.5px] leading-[1.3] text-[#2f3545] font-normal line-clamp-2">
                            {SPEAKER_ANNOUNCEMENTS[currentNoticeIndex]}
                          </p>
                        </div>
                        <div className="h-[34px] flex items-center">
                          <p className="text-[11.5px] leading-[1.3] text-[#2f3545] font-normal line-clamp-2">
                            {SPEAKER_ANNOUNCEMENTS[nextNoticeIndex]}
                          </p>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setNotificationInitialTab('information');
                        openSubPage('notification');
                      }}
                      className="h-[28px] px-4 rounded-full bg-gradient-to-r from-[#ff7a52] to-[#f85232] text-white text-[12px] font-medium flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition-transform"
                    >
                      Detail
                    </button>
                  </div>
                </div>

                {/* Top 4 Game Categories Row (Popular, Lottery, Slots, Original) + Row 2 Below (All games, Support, Mini games, Crash) */}
                <div ref={homeCategoryRowRef} className="px-3 pt-3 space-y-2">
                  {/* Row 1: Popular, Lottery, Slots, Original */}
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        {
                          id: 'popular',
                          label: 'Popular',
                          img: '/assets/aistudio/image_6b83972c.png',
                          textColor: '#e67817',
                          onTap: () => handleSelectStickyHomeCategory('popular'),
                          isActive: activeStickyCategory === 'popular',
                        },
                        {
                          id: 'lottery',
                          label: 'Lottery',
                          img: '/assets/aistudio/image_34d16a18.png',
                          textColor: '#e04736',
                          onTap: () => scrollToHomeSection(homeLotterySectionRef),
                          isActive: false,
                        },
                        {
                          id: 'slots',
                          label: 'Slots',
                          img: '/assets/aistudio/image_b0b86569.png',
                          textColor: '#7e3af2',
                          onTap: () => handleSelectStickyHomeCategory('slots'),
                          isActive: activeStickyCategory === 'slots',
                        },
                        {
                          id: 'original',
                          label: 'Original',
                          img: '/assets/aistudio/image_3eea3140.png',
                          textColor: '#0ea5e9',
                          onTap: () => scrollToHomeSection(homeOriginalSectionRef),
                          isActive: false,
                        },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={cat.onTap}
                        className={`rounded-[12px] bg-white py-2.5 px-1.5 flex flex-col items-center justify-center shadow-[0_2px_10px_rgba(30,36,51,0.06)] active:scale-[0.97] transition-all focus:outline-none ${
                          cat.isActive
                            ? 'border-[1.5px] border-[#f95c3c]'
                            : 'border border-[#f2e8e3]'
                        }`}
                      >
                        <span className="w-[48px] h-[48px] rounded-full overflow-hidden shrink-0 flex items-center justify-center">
                          <img
                            src={cat.img}
                            alt={cat.label}
                            draggable={false}
                            className="w-full h-full object-cover scale-[1.04] block select-none"
                          />
                        </span>
                        <span
                          className="mt-1.5 text-[12.5px] font-medium leading-tight tracking-tight"
                          style={{ color: cat.textColor }}
                        >
                          {cat.label}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Row 2: All games, Customer Service Robot, Mini games, Crash */}
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        {
                          id: 'all-games',
                          label: 'All games',
                          img: 'https://iili.io/ook9xVI.md.png',
                          textColor: '#f9593b',
                          onTap: () => openSubPage('all-games'),
                          isActive: false,
                        },
                        {
                          id: 'customer-service',
                          label: 'Support',
                          img: '/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png',
                          textColor: '#e04736',
                          onTap: () => openSubPage('customer-service'),
                          isActive: false,
                        },
                        {
                          id: 'mini-games',
                          label: 'Mini games',
                          img: 'https://iili.io/ook9ooN.md.png',
                          textColor: '#0ea5e9',
                          onTap: () => handleSelectStickyHomeCategory('mini-games'),
                          isActive: activeStickyCategory === 'mini-games',
                        },
                        {
                          id: 'crash-games',
                          label: 'Crash',
                          img: 'https://iili.io/ook9Ctp.md.png',
                          textColor: '#d97706',
                          onTap: () => scrollToHomeSection(homeCrashSectionRef),
                          isActive: false,
                        },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={cat.onTap}
                        className={`rounded-[12px] bg-white py-2.5 px-1.5 flex flex-col items-center justify-center shadow-[0_2px_10px_rgba(30,36,51,0.06)] active:scale-[0.97] transition-all focus:outline-none ${
                          cat.isActive
                            ? 'border-[1.5px] border-[#f95c3c]'
                            : 'border border-[#f2e8e3]'
                        }`}
                      >
                        <span className="w-[48px] h-[48px] rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-[#fff8f5]">
                          <img
                            src={cat.img}
                            alt={cat.label}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="w-full h-full object-contain p-0.5 block select-none"
                          />
                        </span>
                        <span
                          className="mt-1.5 text-[12px] font-medium leading-tight tracking-tight truncate max-w-full"
                          style={{ color: cat.textColor }}
                        >
                          {cat.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Home Game Sections (NO Fire SVG Icons, NO RTP Percent Bars) */}
                <div ref={homePopularSectionRef} className="mt-4 px-3">
                  {/* 1. Platform recommendation */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h2 className="text-[#1f2433] text-[17.5px] font-bold tracking-tight leading-none">
                        Platform recommendation
                      </h2>

                      <button
                        type="button"
                        onClick={() => openSubPage('platform-recommendations')}
                        className="h-[26px] px-2.5 rounded-[7px] border border-[#e8ddd8] bg-white flex items-center gap-1 active:scale-95 transition-transform focus:outline-none shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                      >
                        <span className="text-[#6d7382] text-[12px] font-medium leading-none">
                          All
                        </span>
                        <span className="text-[#f9593b] text-[12px] font-semibold leading-none">
                          {PLATFORM_RECOMMENDATION_GAMES.length}
                        </span>
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#8e95a5"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {PLATFORM_RECOMMENDATION_GAMES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            handleRequestJoinGame(item.target, item.title, item.inoutGame)
                          }
                          className="w-full aspect-[316/430] rounded-[12px] overflow-hidden relative active:scale-[0.98] transition-transform focus:outline-none bg-white shadow-[0_2px_8px_rgba(30,36,51,0.08)]"
                        >
                          <img
                            src={item.localSrc}
                            alt={item.title}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover scale-[1.01] block select-none"
                            onError={(e) => {
                              if (item.fallbackSrc && e.currentTarget.src !== item.fallbackSrc) {
                                e.currentTarget.src = item.fallbackSrc;
                              }
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mini games, Crash, Lottery, Slots, Casino, Original */}
                  {(
                    [
                      {
                        key: 'mini-games',
                        title: 'Mini games',
                        cards: MINI_GAMES_CARDS,
                        refObj: homeMiniGamesSectionRef,
                      },
                      {
                        key: 'crash-aviation-games',
                        title: 'Crash',
                        cards: CRASH_GAMES_CARDS,
                        refObj: homeCrashSectionRef,
                      },
                      {
                        key: 'lottery-games',
                        title: 'Lottery',
                        cards: LOTTERY_ONLY_GAMES,
                        refObj: homeLotterySectionRef,
                      },
                      {
                        key: 'slots-games',
                        title: 'Slots',
                        cards: SLOTS_SERIES_CARDS,
                        refObj: homeSlotsSectionRef,
                      },
                      {
                        key: 'casino-games',
                        title: 'Casino',
                        cards: CASINO_SERIES_CARDS,
                        refObj: homeCasinoSectionRef,
                      },
                      {
                        key: 'original-games',
                        title: 'Original',
                        cards: ORIGINAL_GAMES_CARDS,
                        refObj: homeOriginalSectionRef,
                      },
                    ] as Array<{
                      key: GameCollectionSubPage;
                      title: string;
                      cards: HomeGameCardItem[];
                      refObj: React.RefObject<HTMLDivElement | null>;
                    }>
                  ).map((section) => (
                    <div key={section.key} ref={section.refObj} className="mt-5">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <h2 className="text-[#1f2433] text-[17.5px] font-bold tracking-tight leading-snug">
                          {section.title}
                        </h2>

                        <button
                          type="button"
                          onClick={() => openSubPage(section.key)}
                          className="h-[26px] px-2.5 rounded-[7px] border border-[#e8ddd8] bg-white flex items-center gap-1 shrink-0 active:scale-95 transition-transform focus:outline-none shadow-[0_1px_4px_rgba(30,36,51,0.04)]"
                        >
                          <span className="text-[#6d7382] text-[12px] font-medium leading-none">
                            All
                          </span>
                          <span className="text-[#f9593b] text-[12px] font-semibold leading-none">
                            {section.cards.length}
                          </span>
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#8e95a5"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {section.cards.slice(0, 6).map((item) => (
                          <button
                            key={`home-${section.key}-${item.id}`}
                            type="button"
                            onClick={() =>
                              handleRequestJoinGame(item.target, item.title, item.inoutGame)
                            }
                            className="w-full aspect-[316/430] rounded-[12px] overflow-hidden relative active:scale-[0.98] transition-transform focus:outline-none bg-white shadow-[0_2px_8px_rgba(30,36,51,0.08)]"
                          >
                            <img
                              src={item.localSrc}
                              alt={item.title}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover scale-[1.01] block select-none"
                              onError={(e) => {
                                if (item.fallbackSrc && e.currentTarget.src !== item.fallbackSrc) {
                                  e.currentTarget.src = item.fallbackSrc;
                                }
                              }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <HomeBottomShowcase
                  onOpenLanguage={() => openSubPage('language')}
                  onOpenAnnouncement={() => {
                    setNotificationInitialTab('notification');
                    openSubPage('notification');
                  }}
                  onOpenCustomerService={() => openSubPage('customer-service')}
                  onOpenBeginnersGuide={() => openSubPage('beginners-guide')}
                  onOpenAboutUs={() => openSubPage('about-us')}
                />
              </>
            )}

            {/* ===================================================================== */}
            {/* TAB 2: PROMOTION (AGENCY) SCREEN - Warm Coral-Orange Light Theme      */}
            {/* ===================================================================== */}
            {activeBottomTab === 'promotion' && (
              <div className="flex-1 flex flex-col bg-[#faf5f2] pb-28">
                {/* Top Header Bar: "Agency" + Right Filter/Record Icon */}
                <header className="bg-white h-[48px] px-4 flex items-center justify-center relative shrink-0 border-b border-[#efe6e1]">
                  <h1 className="text-[#1f2433] text-[18px] font-semibold tracking-wide">Agency</h1>
                  <button
                    type="button"
                    onClick={() => openSubPage('promo-new-subordinates')}
                    aria-label="New subordinates"
                    className="absolute right-4 text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                      <rect
                        x="3"
                        y="3"
                        width="18"
                        height="18"
                        rx="4"
                        fill="#f9593b"
                        fillOpacity="0.14"
                      />
                      <path
                        d="M7 8h6l-2.2 3v3.5l-1.6-1V11L7 8z"
                        fill="#f9593b"
                      />
                      <path
                        d="M14 9h3M14 12.5h3M12 16h5"
                        stroke="#f9593b"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </header>

                {/* Warm Coral-Orange Commission Banner */}
                <div className="relative bg-gradient-to-b from-[#ff7e52] via-[#f9593b] to-[#f2492d] pt-4 pb-16 px-3 flex flex-col items-center overflow-hidden">
                  <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
                  <div className="absolute top-2 -right-14 w-64 h-64 rounded-full bg-white/10 pointer-events-none" />

                  <span className="relative z-10 text-white text-[26px] font-semibold leading-none">
                    {promotionData ? promotionData.yesterdayCommission : 0}
                  </span>

                  <div className="relative z-10 mt-2.5 px-4 py-1 rounded-full bg-white/20 text-white text-[12px] font-medium tracking-tight">
                    Yesterday&apos;s total commission
                  </div>

                  <p className="relative z-10 mt-1.5 text-white/95 text-[11.5px] font-normal tracking-tight">
                    Upgrade the level to increase commission income
                  </p>
                </div>

                {/* Direct Subordinates & Team Subordinates Two-Column Card */}
                <div className="mx-3 -mt-12 relative z-20 rounded-[12px] bg-white border border-[#f2e8e3] overflow-hidden shadow-[0_6px_18px_rgba(30,36,51,0.08)]">
                  {/* Card Header */}
                  <div className="grid grid-cols-2 bg-[#fff4ef] h-[42px] border-b border-[#f2e4dc]">
                    <div className="flex items-center justify-center gap-1.5 border-r border-[#f2e4dc] px-2">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <circle cx="9" cy="8" r="3.5" fill="#f9593b" />
                        <path
                          d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"
                          fill="#f9593b"
                        />
                        <circle cx="16.5" cy="9.5" r="2.5" fill="#ff8f6b" />
                      </svg>
                      <span className="text-[#1f2433] text-[12.5px] font-semibold whitespace-nowrap">
                        Direct subordinates
                      </span>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 px-2">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="7.5" r="3.2" fill="#f9593b" />
                        <circle cx="6.5" cy="9.5" r="2.4" fill="#ff8f6b" />
                        <circle cx="17.5" cy="9.5" r="2.4" fill="#ff8f6b" />
                        <path
                          d="M6.5 19c0-2.8 2.5-4.8 5.5-4.8s5.5 2 5.5 4.8"
                          fill="#f9593b"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[12.5px] font-semibold whitespace-nowrap">
                        Team subordinates
                      </span>
                    </div>
                  </div>

                  {/* Card Body: 4 Live Metrics per Column */}
                  <div className="grid grid-cols-2 py-3.5 relative">
                    <div className="absolute top-3 bottom-3 left-1/2 w-[1px] bg-[#f2e8e3]" />

                    {/* Left Column: Direct subordinates */}
                    <div className="flex flex-col items-center gap-2.5 px-2 text-center">
                      <div>
                        <div className="text-[#1f2433] text-[14px] font-semibold leading-tight">
                          {promotionData?.direct.registerCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Number of register
                        </div>
                      </div>

                      <div>
                        <div className="text-[#16a34a] text-[14px] font-semibold leading-tight">
                          {promotionData?.direct.depositCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Deposit number
                        </div>
                      </div>

                      <div>
                        <div className="text-[#f97316] text-[14px] font-semibold leading-tight">
                          {promotionData?.direct.depositAmount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Deposit amount
                        </div>
                      </div>

                      <div>
                        <div className="text-[#1f2433] text-[14px] font-semibold leading-tight">
                          {promotionData?.direct.firstDepositCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-[1.25] mt-0.5">
                          Number of people making first deposit
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Team subordinates */}
                    <div className="flex flex-col items-center gap-2.5 px-2 text-center">
                      <div>
                        <div className="text-[#1f2433] text-[14px] font-semibold leading-tight">
                          {promotionData?.team.registerCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Number of register
                        </div>
                      </div>

                      <div>
                        <div className="text-[#16a34a] text-[14px] font-semibold leading-tight">
                          {promotionData?.team.depositCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Deposit number
                        </div>
                      </div>

                      <div>
                        <div className="text-[#f97316] text-[14px] font-semibold leading-tight">
                          {promotionData?.team.depositAmount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                          Deposit amount
                        </div>
                      </div>

                      <div>
                        <div className="text-[#1f2433] text-[14px] font-semibold leading-tight">
                          {promotionData?.team.firstDepositCount ?? 0}
                        </div>
                        <div className="text-[#7c8496] text-[11px] leading-[1.25] mt-0.5">
                          Number of people making first deposit
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* INVITATION LINK Pill Button */}
                <div className="px-5 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      const inviteUrl = `${window.location.origin}/?invitationCode=${displayAgencyInviteCode}`;
                      handleCopyText(inviteUrl);
                    }}
                    className="w-full h-[40px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f9593b] text-white font-bold text-[14.5px] tracking-wide shadow-[0_4px_14px_rgba(249,89,59,0.28)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    INVITATION LINK
                  </button>
                </div>

                {/* 6 Action List Cards */}
                <div className="px-3 mt-3.5 flex flex-col gap-2.5">
                  {/* 1. Copy invitation code */}
                  <button
                    type="button"
                    onClick={() => handleCopyText(displayAgencyInviteCode)}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect
                          x="3"
                          y="4"
                          width="18"
                          height="16"
                          rx="4"
                          fill="#f9593b"
                          fillOpacity="0.16"
                        />
                        <path
                          d="M6 12h3.5a2.5 2.5 0 0 0 5 0H18v5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 17v-5z"
                          fill="#f9593b"
                        />
                        <path
                          d="M9 8.5h6M10 6.5h4"
                          stroke="#f9593b"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        Copy invitation code
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#7c8496] text-[12.5px]">
                      <span>{displayAgencyInviteCode}</span>
                      <Copy className="w-4 h-4 text-[#f9593b]" />
                    </div>
                  </button>

                  {/* 2. Subordinate data */}
                  <button
                    type="button"
                    onClick={() => openSubPage('promo-subordinate-data')}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect
                          x="4"
                          y="5"
                          width="16"
                          height="15"
                          rx="3"
                          fill="#f9593b"
                        />
                        <path
                          d="M8 3.5v3M16 3.5v3M7.5 11h9M7.5 14.5h6"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        Subordinate data
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#a0a5b1]" />
                  </button>

                  {/* 3. Commission detail */}
                  <button
                    type="button"
                    onClick={() => openSubPage('promo-commission-detail')}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect
                          x="3"
                          y="4"
                          width="18"
                          height="16"
                          rx="4"
                          fill="#f9593b"
                          fillOpacity="0.18"
                        />
                        <circle cx="12" cy="12" r="6.5" fill="#f9593b" />
                        <text
                          x="12"
                          y="15.2"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="bold"
                        >
                          $
                        </text>
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        Commission detail
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#a0a5b1]" />
                  </button>

                  {/* 4. Invitation rules */}
                  <button
                    type="button"
                    onClick={() => openSubPage('promo-rules')}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="5" y="3.5" width="14" height="17" rx="2.5" fill="#f9593b" />
                        <path
                          d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        Invitation rules
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#a0a5b1]" />
                  </button>

                  {/* 5. Agent line customer service */}
                  <button
                    type="button"
                    onClick={() => openSubPage('customer-service')}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12.5" r="6.5" fill="#f9593b" />
                        <path
                          d="M4.5 12.5a7.5 7.5 0 0 1 15 0v2.5"
                          stroke="#f9593b"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <circle cx="9.8" cy="12" r="1" fill="#ffffff" />
                        <circle cx="14.2" cy="12" r="1" fill="#ffffff" />
                        <path
                          d="M9.8 14.8c1 1 3.4 1 4.4 0"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        Agent line customer service
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#a0a5b1]" />
                  </button>

                  {/* 6. Rebate ratio */}
                  <button
                    type="button"
                    onClick={() => openSubPage('promo-rebate-ratio')}
                    className="w-full h-[52px] rounded-[10px] bg-white border border-[#f2e8e3] px-3.5 flex items-center justify-between shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M9.5 6.5L8 4h8l-1.5 2.5h-5z" fill="#f9593b" />
                        <path
                          d="M6 15.5C6 11 8.8 7 12 7s6 4 6 8.5c0 3.6-2.6 5.5-6 5.5s-6-1.9-6-5.5z"
                          fill="#f9593b"
                        />
                        <text
                          x="12"
                          y="17.2"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9.5"
                          fontWeight="bold"
                        >
                          $
                        </text>
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">Rebate ratio</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#a0a5b1]" />
                  </button>
                </div>

                {/* Promotion data Card */}
                <div className="mx-3 mt-3 rounded-[12px] bg-white border border-[#f2e8e3] p-3.5 shadow-[0_2px_10px_rgba(30,36,51,0.05)]">
                  <div className="flex items-center gap-2">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <rect x="3" y="4" width="18" height="14" rx="3" fill="#f9593b" />
                      <path
                        d="M8 13v-3M12 13V8M16 13v-4"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="text-[#1f2433] text-[14px] font-semibold">Promotion data</span>
                  </div>

                  <div className="grid grid-cols-2 gap-y-4 mt-4 text-center relative">
                    <div className="absolute top-1 bottom-1 left-1/2 w-[1px] bg-[#f2e8e3]" />

                    <div>
                      <div className="text-[#1f2433] text-[15px] font-semibold">
                        {promotionData?.thisWeekCommission ?? 0}
                      </div>
                      <div className="text-[#7c8496] text-[11.5px] mt-0.5">This Week</div>
                    </div>

                    <div>
                      <div className="text-[#1f2433] text-[15px] font-semibold">
                        {promotionData?.totalCommission ?? 0}
                      </div>
                      <div className="text-[#7c8496] text-[11.5px] mt-0.5">Total commission</div>
                    </div>

                    <div>
                      <div className="text-[#1f2433] text-[15px] font-semibold">
                        {promotionData?.direct.registerCount ?? 0}
                      </div>
                      <div className="text-[#7c8496] text-[11.5px] mt-0.5">Direct Subordinate</div>
                    </div>

                    <div className="px-2">
                      <div className="text-[#1f2433] text-[15px] font-semibold">
                        {promotionData?.team.registerCount ?? 0}
                      </div>
                      <div className="text-[#7c8496] text-[11.5px] leading-[1.25] mt-0.5">
                        Total number of subordinates in the team
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB 3: ACCOUNT SCREEN - Warm Coral-Orange Light Theme                 */}
            {/* ===================================================================== */}
            {activeBottomTab === 'account' && (
              <div className="flex-1 flex flex-col bg-[#faf5f2] pb-28">
                {/* Top Coral-Orange Profile Header */}
                <div className="bg-gradient-to-b from-[#ff7e52] to-[#f85636] px-4 pt-5 pb-14 rounded-b-[24px] flex items-center gap-3.5 shadow-[0_4px_16px_rgba(249,89,59,0.22)]">
                  {/* User Circular Avatar */}
                  <button
                    type="button"
                    onClick={() => setShowAvatarPickerModal(true)}
                    aria-label="Change Profile Picture"
                    className="relative shrink-0 focus:outline-none active:scale-95 transition-transform cursor-pointer"
                  >
                    <UserAvatarCircle avatarId={accountSummary?.avatarId} size={64} />
                    <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#f9593b] border-2 border-white flex items-center justify-center shadow-sm">
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </span>
                  </button>

                  {/* Right Profile Details */}
                  <div className="flex flex-col items-start min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white text-[15px] font-bold tracking-tight">
                        {displayMemberName}
                      </span>

                      <button
                        type="button"
                        onClick={() => openSubPage('vip')}
                        className="h-[18px] px-2 rounded-full bg-white/25 border border-white/40 flex items-center gap-1 shadow-sm active:scale-95 transition-transform focus:outline-none"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                          <polygon
                            points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
                            fill="#ffe066"
                          />
                        </svg>
                        <span className="text-white text-[10px] font-extrabold italic leading-none tracking-tight">
                          VIP{displayVipLevel}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyText(displayUid, 'Copied')}
                      className="mt-1.5 h-[20px] px-2.5 rounded-full bg-[#f59f2a] text-white text-[11px] font-medium flex items-center gap-1.5 active:scale-95 transition-transform focus:outline-none shadow-sm"
                    >
                      <span>UID</span>
                      <span className="opacity-80">|</span>
                      <span className="font-semibold tracking-wide">{displayUid}</span>
                      <Copy className="w-3 h-3 text-white ml-0.5" />
                    </button>

                    <span className="mt-1 text-white/90 text-[11px] font-normal">
                      Last login: {displayLastLogin}
                    </span>
                  </div>
                </div>

                {/* Total Balance Card */}
                <div className="mx-3 -mt-9 relative z-10 rounded-[12px] bg-white border border-[#f2e8e3] p-4 shadow-[0_6px_18px_rgba(30,36,51,0.08)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[#7c8496] text-[13px] font-normal">Total balance</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="text-[#1f2433] text-[19px] font-bold tracking-tight">
                          ₹{displayBalance.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={handleRefreshBalance}
                          aria-label="Refresh balance"
                          className="text-[#8a92a4] hover:text-[#f9593b] focus:outline-none"
                        >
                          <RectangularRefreshIcon className="w-[20px] h-[15px]" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openSubPage('deposit')}
                      className="h-[32px] px-4 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f9593b] text-white text-[13px] font-medium shadow-[0_3px_10px_rgba(249,89,59,0.28)] active:scale-95 transition-transform focus:outline-none"
                    >
                      Enter wallet
                    </button>
                  </div>

                  {/* 4 Wallet Quick Actions: Wallet | Deposit | Withdraw | VIP */}
                  <div className="grid grid-cols-4 gap-2 mt-4 pt-2 border-t border-[#f5ece7] text-center">
                    <button
                      type="button"
                      onClick={() => openSubPage('withdraw')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                        <rect x="5" y="8" width="26" height="20" rx="4.5" fill="#f9593b" />
                        <path d="M23 14.5h8v7h-8a3.5 3.5 0 0 1 0-7z" fill="#ff9472" />
                        <circle cx="26.5" cy="18" r="1.5" fill="#fff" />
                      </svg>
                      <span className="text-[#4a5163] text-[12px] font-medium">Wallet</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('deposit')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                        <path d="M9 12l9-5 9 5-9 5-9-5z" fill="#ffc53d" />
                        <rect x="6" y="13" width="24" height="15" rx="4" fill="#fa8c16" />
                        <rect x="13" y="18" width="10" height="2.2" rx="1.1" fill="#ffd666" />
                      </svg>
                      <span className="text-[#4a5163] text-[12px] font-medium">Deposit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('withdraw')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                        <rect x="5" y="9" width="26" height="18" rx="4" fill="#ff6b4a" />
                        <rect x="5" y="13" width="26" height="3.5" fill="#ffa085" />
                        <rect x="9" y="20" width="7" height="2.5" rx="1.2" fill="#ffe0d6" />
                      </svg>
                      <span className="text-[#4a5163] text-[12px] font-medium">Withdraw</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('vip')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                        <polygon
                          points="18,4 29,9 32,20 25,30 11,30 4,20 7,9"
                          fill="#13c296"
                        />
                        <path
                          d="M13.5 14l4.5 9 4.5-9"
                          stroke="#fff"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="text-[#4a5163] text-[12px] font-medium">VIP</span>
                    </button>
                  </div>
                </div>

                {/* Safe Card */}
                <button
                  type="button"
                  onClick={() => openSubPage('vip')}
                  className="mx-3 mt-2.5 rounded-[12px] bg-white border border-[#f2e8e3] p-3.5 flex items-center gap-3 text-left shadow-[0_2px_10px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                >
                  <div className="w-[40px] h-[40px] rounded-[9px] bg-gradient-to-br from-[#ffd43b] to-[#f59f00] flex items-center justify-center shrink-0 relative">
                    <span className="w-4 h-4 rounded-full bg-[#d97706] block" />
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/80" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[#1f2433] text-[14.5px] font-semibold">Safe</span>
                      <div className="flex items-center gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-[#f59f2a] text-white text-[11.5px] font-semibold leading-none">
                          ₹0.00
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                      </div>
                    </div>
                    <p className="mt-1 text-[#7c8496] text-[11px] leading-[1.3]">
                      The daily interest rate is {currentSafeRate}, and the income is calculated once
                      every 1 minutes.
                    </p>
                  </div>
                </button>

                {/* 2x2 History & Transaction Cards Grid */}
                <div className="mx-3 mt-2.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openSubPage('game-history')}
                    className="rounded-[12px] bg-white border border-[#f2e8e3] p-3 flex items-center gap-2.5 text-left shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" className="shrink-0">
                      <rect x="4" y="4" width="24" height="28" rx="5" fill="#f9593b" />
                      <path
                        d="M9 12h11M9 17h11M9 22h7"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <circle cx="26" cy="25" r="6" fill="#ff9472" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-[#1f2433] text-[13.5px] font-semibold leading-tight">
                        Game History
                      </div>
                      <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                        My game history
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('transaction-history')}
                    className="rounded-[12px] bg-white border border-[#f2e8e3] p-3 flex items-center gap-2.5 text-left shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" className="shrink-0">
                      <rect x="4" y="4" width="24" height="28" rx="5" fill="#13c296" />
                      <path
                        d="M9 12h11M9 17h11M9 22h7"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <circle cx="26" cy="25" r="6" fill="#36cfc9" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-[#1f2433] text-[13.5px] font-semibold leading-tight">
                        Transaction
                      </div>
                      <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                        My transaction history
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('deposit-history')}
                    className="rounded-[12px] bg-white border border-[#f2e8e3] p-3 flex items-center gap-2.5 text-left shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" className="shrink-0">
                      <rect x="4" y="5" width="25" height="26" rx="5" fill="#e05260" />
                      <path
                        d="M9 14h12M9 19h8"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <circle cx="26" cy="24" r="5.5" fill="#ff7875" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-[#1f2433] text-[13.5px] font-semibold leading-tight">
                        Deposit
                      </div>
                      <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                        My deposit history
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('withdrawal-history')}
                    className="rounded-[12px] bg-white border border-[#f2e8e3] p-3 flex items-center gap-2.5 text-left shadow-[0_2px_8px_rgba(30,36,51,0.04)] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" className="shrink-0">
                      <rect x="4" y="7" width="25" height="22" rx="5" fill="#f59f2a" />
                      <path d="M21 15h9v6h-9a3 3 0 0 1 0-6z" fill="#ffc53d" />
                      <circle cx="24" cy="18" r="1.4" fill="#ffffff" />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-[#1f2433] text-[13.5px] font-semibold leading-tight">
                        Withdraw
                      </div>
                      <div className="text-[#7c8496] text-[11px] leading-tight mt-0.5">
                        My withdraw history
                      </div>
                    </div>
                  </button>
                </div>

                {/* 5-Item Menu List Card */}
                <div className="mx-3 mt-2.5 rounded-[12px] bg-white border border-[#f2e8e3] divide-y divide-[#f5ece7] overflow-hidden shadow-[0_2px_10px_rgba(30,36,51,0.04)]">
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationInitialTab('notification');
                      openSubPage('notification');
                    }}
                    className="w-full h-[50px] px-3.5 flex items-center justify-between active:bg-[#fff7f4] transition-colors focus:outline-none"
                  >
                    <div className="flex items-center gap-3">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="3" y="5" width="18" height="14" rx="3.5" fill="#f9593b" />
                        <path
                          d="M5 7.5l7 5 7-5"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        {appLanguage === 'hi' ? 'सूचना' : 'Notification'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenGiftPage}
                    className="w-full h-[50px] px-3.5 flex items-center justify-between active:bg-[#fff7f4] transition-colors focus:outline-none"
                  >
                    <div className="flex items-center gap-3">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="3.5" y="8" width="17" height="4" rx="1.5" fill="#f9593b" />
                        <rect x="5" y="12" width="14" height="8.5" rx="2" fill="#f9593b" />
                        <path
                          d="M12 8v12.5M9 8a2.2 2.2 0 1 1 3-2 2.2 2.2 0 1 1 3 2"
                          stroke="#ffffff"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        {appLanguage === 'hi' ? 'गिफ्ट्स' : 'Gifts'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('top-up-coupons')}
                    className="w-full h-[50px] px-3.5 flex items-center justify-between active:bg-[#fff7f4] transition-colors focus:outline-none"
                  >
                    <div className="flex items-center gap-3">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7z"
                          fill="#f9593b"
                        />
                        <path
                          d="M9.5 8v8"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeDasharray="2 2"
                        />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        {appLanguage === 'hi' ? 'मेरे टॉप-अप कूपन' : 'My Top-Up Coupons'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('game-statistics')}
                    className="w-full h-[50px] px-3.5 flex items-center justify-between active:bg-[#fff7f4] transition-colors focus:outline-none"
                  >
                    <div className="flex items-center gap-3">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="4" y="12" width="3.5" height="7" rx="1" fill="#f9593b" />
                        <rect x="10.2" y="8" width="3.5" height="11" rx="1" fill="#ff7e52" />
                        <rect x="16.5" y="5" width="3.5" height="14" rx="1" fill="#f9593b" />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        {appLanguage === 'hi' ? 'गेम आंकड़े' : 'Game statistics'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('language')}
                    className="w-full h-[50px] px-3.5 flex items-center justify-between active:bg-[#fff7f4] transition-colors focus:outline-none"
                  >
                    <div className="flex items-center gap-3">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="8.5" fill="#f9593b" />
                        <ellipse
                          cx="12"
                          cy="12"
                          rx="4"
                          ry="8.5"
                          stroke="#ffffff"
                          strokeWidth="1.6"
                        />
                        <path d="M3.8 12h16.4" stroke="#ffffff" strokeWidth="1.6" />
                      </svg>
                      <span className="text-[#1f2433] text-[13.5px] font-medium">
                        {appLanguage === 'hi' ? 'भाषा' : 'Language'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#5b6274] text-[13px]">
                      <span>{(accountSummary?.language || appLanguage) === 'hi' ? 'हिंदी' : 'English'}</span>
                      <ChevronRight className="w-4 h-4 text-[#a0a5b1]" />
                    </div>
                  </button>
                </div>

                {/* Service center Card */}
                <div className="mx-3 mt-2.5 rounded-[12px] bg-white border border-[#f2e8e3] p-3.5 shadow-[0_2px_10px_rgba(30,36,51,0.04)]">
                  <h3 className="text-[#1f2433] text-[14px] font-semibold mb-3.5">
                    {appLanguage === 'hi' ? 'सेवा केंद्र' : 'Service center'}
                  </h3>

                  <div className="grid grid-cols-3 gap-y-4 text-center">
                    <button
                      type="button"
                      onClick={() => openSubPage('settings')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 3l2.2 1.8 2.8-.4 1 2.6 2.5 1.3-.8 2.7 1.5 2.4-2.1 1.9.2 2.8-2.7.7-1.5 2.4-2.7-1-2.5 1-1.5-2.4-2.7-.7.2-2.8-2.1-1.9 1.5-2.4-.8-2.7 2.5-1.3 1-2.6 2.8.4L12 3z"
                          fill="#f9593b"
                        />
                        <circle cx="12" cy="12" r="3.2" fill="#ffffff" />
                      </svg>
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'सेटिंग्स' : 'Settings'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('feedback')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                        <rect x="5" y="4" width="14" height="17" rx="2.5" fill="#f9593b" />
                        <rect x="9" y="2.5" width="6" height="3" rx="1" fill="#ff9e80" />
                        <path
                          d="M8.5 10.5h7M8.5 14h5"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'फीडबैक' : 'Feedback'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNotificationInitialTab('information');
                        openSubPage('notification');
                      }}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                        <path d="M4 10h4l8-4.5v13L8 14H4v-4z" fill="#f9593b" />
                        <path d="M7 14l1.2 4.5h2.2L9.2 14" fill="#ff8f6b" />
                      </svg>
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'घोषणा' : 'Announcement'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('customer-service')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <img
                        src="/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png"
                        alt="Customer Service"
                        draggable={false}
                        className="w-[30px] h-[30px] object-contain select-none"
                      />
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'ग्राहक सेवा' : 'Customer Service'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('beginners-guide')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M3.5 6.5C6.5 5.5 9.5 6 12 7.8c2.5-1.8 5.5-2.3 8.5-1.3v11.5c-3-1-6-.5-8.5 1.3-2.5-1.8-5.5-2.3-8.5-1.3V6.5z"
                          fill="#f9593b"
                        />
                        <path d="M12 7.8v11.5" stroke="#ffffff" strokeWidth="1.6" />
                      </svg>
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'शुरुआती गाइड' : "Beginner's Guide"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSubPage('about-us')}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform focus:outline-none"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                        <polygon points="12,3 20,7.5 12,12 4,7.5" fill="#ffa085" />
                        <polygon points="4,7.5 12,12 12,21 4,16.5" fill="#f9593b" />
                        <polygon points="20,7.5 12,12 12,21 20,16.5" fill="#e0472e" />
                      </svg>
                      <span className="text-[#5b6274] text-[11.5px]">
                        {appLanguage === 'hi' ? 'हमारे बारे में' : 'About us'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Log out Outlined Coral Pill Button */}
                <div className="px-3 mt-5">
                  <button
                    type="button"
                    onClick={() => setShowLogoutModal(true)}
                    className="w-full h-[42px] rounded-full border border-[#f9593b]/75 bg-white flex items-center justify-center gap-2.5 text-[#f9593b] text-[14.5px] font-medium shadow-sm active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <Power className="w-[18px] h-[18px] text-[#f9593b]" />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB 4: ACTIVITY SCREEN (100% Match to Coral-Orange Light Reference)   */}
            {/* ===================================================================== */}
            {activeBottomTab === 'activity' && (
              <div className="flex-1 flex flex-col bg-[#faf5f2] pb-28">
                {/* Top Coral-Orange Header: Logo + Login pill (guest) or Bonus Totals */}
                <div className="bg-gradient-to-b from-[#ff7a52] to-[#f85636] px-4 pt-3.5 pb-5 flex flex-col items-center shadow-sm">
                  <img
                    src="/assets/aistudio/1000126938_f5009c4d.png"
                    alt="DMX CLUB"
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    className="h-8 w-auto object-contain select-none"
                  />

                  {!activePhoneId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubPage(null);
                        setScreen('login');
                      }}
                      className="mt-4 h-[40px] w-[170px] rounded-full bg-white text-[#f55a39] text-[15px] font-semibold shadow-md active:scale-95 transition-transform focus:outline-none"
                    >
                      Login
                    </button>
                  ) : (
                    <>
                      {/* Today's bonus & Total bonus */}
                      <div className="w-full grid grid-cols-2 mt-4 relative text-center">
                        <div className="absolute top-1 bottom-1 left-1/2 w-[1px] bg-white/30" />

                        <div className="flex flex-col items-center">
                          <span className="text-white/95 text-[12px] font-normal">
                            Today&apos;s bonus
                          </span>
                          <span className="text-white text-[15px] font-bold mt-0.5 tracking-tight tabular-nums">
                            ₹{(activityBonusSummary?.todayBonus ?? 0).toFixed(2)}
                          </span>
                        </div>

                        <div className="flex flex-col items-center">
                          <span className="text-white/95 text-[12px] font-normal">Total bonus</span>
                          <span className="text-white text-[15px] font-bold mt-0.5 tracking-tight tabular-nums">
                            ₹{(activityBonusSummary?.totalBonus ?? 0).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSubPage('bonus-details')}
                        className="mt-3.5 h-[30px] px-7 rounded-full border border-white/80 bg-white/15 text-white text-[12.5px] font-medium flex items-center justify-center active:scale-95 transition-transform focus:outline-none"
                      >
                        Bonus details
                      </button>
                    </>
                  )}
                </div>

                {/* ONLY 4 Activity Quick Icons in 1 Row (Matches Reference Screenshot) */}
                <div className="px-3 pt-4 pb-1 grid grid-cols-4 gap-2 text-center bg-white">
                  {[
                    {
                      id: 'activity-award',
                      label: 'Activity Award',
                      renderIcon: () => <ActivityAwardIconSvg />,
                      onClick: () => openSubPage('bonus-details'),
                    },
                    {
                      id: 'super-jackpot',
                      label: 'Super Jackpot',
                      renderIcon: () => <SuperJackpotIconSvg />,
                      onClick: () => openSubPage('bonus-details'),
                    },
                    {
                      id: 'first-gift',
                      label: 'First gift',
                      renderIcon: () => <FirstGiftIconSvg />,
                      onClick: () => openSubPage('first-deposit-bonus'),
                    },
                    {
                      id: 'invite-wheel',
                      label: 'Invite Wheel',
                      renderIcon: () => <InviteWheelIconSvg />,
                      onClick: () => openSubPage('invite-wheel'),
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="flex flex-col items-center pb-3 active:scale-95 transition-transform focus:outline-none"
                    >
                      <div className="relative w-[46px] h-[46px] rounded-[12px] flex items-center justify-center shadow-sm">
                        {item.renderIcon()}
                        {item.id === 'invite-wheel' &&
                          (activityBonusSummary?.claimableBonuses?.some(
                            (b) => b.kind === 'invitation'
                          ) ??
                            false) && (
                            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff4d4f] border border-white" />
                          )}
                      </div>
                      <span className="mt-1.5 text-[#6d7382] text-[11.5px] font-normal leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Two Side-by-Side White Feature Cards: Gifts & Attendance bonus */}
                <div className="px-3 mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleOpenGiftPage}
                    className="rounded-[12px] bg-white overflow-hidden flex flex-col text-left shadow-[0_2px_10px_rgba(30,36,51,0.06)] border border-[#f2e8e3] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <img
                      src="/assets/activity/signin-banner.png"
                      alt="Gifts"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[342/200] object-cover block select-none"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://i.ibb.co/MxKSgJMC/sign-In-Banner-33f86d3f.png';
                      }}
                    />
                    <div className="p-2.5 flex-1">
                      <h3 className="text-[#1f2433] text-[14px] font-bold leading-tight">Gifts</h3>
                      <p className="mt-1.5 text-[#7d8392] text-[11px] leading-[1.35]">
                        Enter the redemption code to receive gift rewards
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSubPage('attendance')}
                    className="rounded-[12px] bg-white overflow-hidden flex flex-col text-left shadow-[0_2px_10px_rgba(30,36,51,0.06)] border border-[#f2e8e3] active:scale-[0.99] transition-transform focus:outline-none"
                  >
                    <img
                      src="/assets/activity/gift-redeem.png"
                      alt="Attendance bonus"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[342/200] object-cover block select-none"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://i.ibb.co/d056NLVf/gift-Redeem-bb2f7a92.png';
                      }}
                    />
                    <div className="p-2.5 flex-1">
                      <h3 className="text-[#1f2433] text-[14px] font-bold leading-tight">
                        Attendance bonus
                      </h3>
                      <p className="mt-1.5 text-[#7d8392] text-[11px] leading-[1.35]">
                        The more consecutive days you sign in, the higher the reward will be.
                      </p>
                    </div>
                  </button>
                </div>

                {/* White Event Banner Cards */}
                <div className="px-3 mt-3 flex flex-col gap-3">
                  {[
                    {
                      id: 'first-deposit-bonus',
                      title: 'First Deposit Bonus',
                      localSrc: '/assets/activity/act_5.jpg',
                      fallbackSrc: 'https://i.ibb.co/278ZyshD/IMG-20261116-063131.jpg',
                      onClick: () => openSubPage('first-deposit-bonus'),
                    },
                    {
                      id: 'daily-checkin-bonus',
                      title: 'Get Daily Check-in Bonus',
                      localSrc: '/assets/activity/act_daily_checkin.jpg',
                      fallbackSrc: 'https://i.ibb.co/Y4bFH1NX/IMG-20261116-063152.jpg',
                      onClick: () => openSubPage('attendance'),
                    },
                    {
                      id: 'aviator-multiplier-bonus',
                      title: 'Aviator Multiplier Bonus',
                      localSrc: '/assets/activity/act_4.jpg',
                      fallbackSrc: 'https://i.ibb.co/84NcT1Ph/IMG-20261116-063210.jpg',
                      onClick: () => openSubPage('bonus-details'),
                    },
                    {
                      id: 'cumulative-recharge-rewards',
                      title: 'Cumulative Recharge Rewards',
                      localSrc: '/assets/activity/act_3.jpg',
                      fallbackSrc: 'https://i.ibb.co/G4xBXj3v/IMG-20261116-063227.jpg',
                      onClick: () => openSubPage('deposit'),
                    },
                    {
                      id: 'creative-video-rewards',
                      title: 'Creative Video Rewards',
                      localSrc: '/assets/activity/act_2.jpg',
                      fallbackSrc: 'https://i.ibb.co/mrfDr9nb/IMG-20261116-063249.jpg',
                      onClick: () => openSubPage('bonus-details'),
                    },
                    {
                      id: 'daily-login-mystery-rewards',
                      title: 'Daily Login Mystery Rewards',
                      localSrc: '/assets/activity/act_1.jpg',
                      fallbackSrc: 'https://i.ibb.co/zT8P8mqL/IMG-20261116-063307.jpg',
                      onClick: () => openSubPage('attendance'),
                    },
                  ].map((banner) => (
                    <button
                      key={banner.id}
                      type="button"
                      onClick={banner.onClick}
                      className="w-full rounded-[12px] bg-white overflow-hidden flex flex-col text-left shadow-[0_2px_10px_rgba(30,36,51,0.06)] border border-[#f2e8e3] active:scale-[0.99] transition-transform focus:outline-none"
                    >
                      <div className="w-full aspect-[412/156] overflow-hidden bg-[#f5ebe6]">
                        <img
                          src={banner.localSrc}
                          alt={banner.title}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover scale-[1.01] block select-none"
                          onError={(e) => {
                            e.currentTarget.src = banner.fallbackSrc;
                          }}
                        />
                      </div>
                      <div className="px-3 py-2.5 bg-white">
                        <span className="text-[#1f2433] text-[13.5px] font-semibold tracking-tight leading-snug">
                          {banner.title}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB 5 FALLBACK (Get ₹500 keeps warm light canvas)                     */}
            {/* ===================================================================== */}
            {activeBottomTab === 'get500' && <div className="flex-1 bg-[#faf5f2] pb-28" />}

            {/* ===================================================================== */}
            {/* GIFT CODE REDEEM FULL SUBPAGE (Warm Coral-Orange Light Theme)         */}
            {/* ===================================================================== */}
            {activeSubPage === 'gift' && (
              <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] sm:bg-[#efe6e1] overflow-y-auto">
                <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
                  {/* Top Coral-Orange Header Banner */}
                  <div className="relative bg-gradient-to-br from-[#ff865a] via-[#f9593b] to-[#e64428] pt-3 pb-12 px-4 overflow-hidden shrink-0">
                    <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/12 pointer-events-none" />
                    <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-[#ffd4a8]/20 blur-xl pointer-events-none" />

                    <div className="relative z-10 flex items-center h-8">
                      <button
                        type="button"
                        onClick={handleCloseGiftPage}
                        aria-label="Back"
                        className="p-1 -ml-1 text-white active:scale-95 transition-transform focus:outline-none"
                      >
                        <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
                      </button>
                    </div>

                    <div className="relative z-10 mt-3 flex items-center justify-between">
                      <div>
                        <h1 className="text-white text-[21px] font-bold leading-tight tracking-wide">
                          Hi
                        </h1>
                        <p className="text-white/95 text-[13.5px] font-normal mt-1">
                          We have a gift for you
                        </p>
                      </div>
                    </div>

                    <div className="absolute right-5 -bottom-3 w-[138px] h-[112px] pointer-events-none select-none flex items-end justify-center">
                      <svg viewBox="0 0 160 130" className="w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.2)]">
                        <defs>
                          <linearGradient id="giftGoldCenter" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#ffd859" />
                            <stop offset="55%" stopColor="#fbbd2c" />
                            <stop offset="100%" stopColor="#f09819" />
                          </linearGradient>
                          <linearGradient id="giftGoldWing" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#ffe885" />
                            <stop offset="100%" stopColor="#f7b733" />
                          </linearGradient>
                        </defs>
                        <path d="M12 42 Q8 34 17 36 L58 48 L36 116 L22 108 Z" fill="url(#giftGoldWing)" />
                        <path d="M148 42 Q152 34 143 36 L102 48 L124 116 L138 108 Z" fill="url(#giftGoldWing)" />
                        <path d="M80 12 Q84 8 88 12 L134 58 L122 122 L38 122 L26 58 L72 12 Q76 8 80 12 Z" fill="url(#giftGoldCenter)" />
                        <path d="M61 62 L80 80 L99 62" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>

                  {/* Card 1: Gift Code Input + Receive Button */}
                  <form
                    onSubmit={handleReceiveGiftCode}
                    className="mx-3 -mt-5 relative z-20 rounded-[12px] bg-white border border-[#f2e8e3] px-4 pt-4 pb-5 shadow-[0_6px_18px_rgba(30,36,51,0.08)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[#1f2433] text-[14.5px] font-bold tracking-tight">
                        Please enter the gift code below
                      </label>
                      <span className="text-[11.5px] font-semibold text-[#f9593b] bg-[#fff4ef] border border-[#ffd8c9] px-2.5 py-0.5 rounded-full shrink-0">
                        Today: {giftDailyClaimsUsed}/{giftDailyClaimsLimit}
                      </span>
                    </div>

                    <input
                      type="text"
                      value={giftCodeInput}
                      onChange={(e) => setGiftCodeInput(e.target.value)}
                      placeholder="Please enter gift code"
                      className="mt-3.5 w-full h-[42px] rounded-full bg-[#faf5f2] border border-[#e9ddd6] px-4 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:border-[#f9593b]"
                    />

                    <button
                      type="submit"
                      disabled={giftDailyClaimsUsed >= giftDailyClaimsLimit}
                      className={`mt-4 w-full h-[42px] rounded-full text-white text-[15px] font-semibold tracking-wide transition-transform focus:outline-none ${
                        giftDailyClaimsUsed >= giftDailyClaimsLimit
                          ? 'bg-[#d5cbc6] cursor-not-allowed'
                          : 'bg-gradient-to-r from-[#ff7e52] to-[#f9593b] shadow-[0_4px_14px_rgba(249,89,59,0.28)] active:scale-[0.99]'
                      }`}
                    >
                      {giftDailyClaimsUsed >= giftDailyClaimsLimit
                        ? `Daily Limit Reached (${giftDailyClaimsLimit}/${giftDailyClaimsLimit})`
                        : 'Receive'}
                    </button>
                  </form>

                  {/* Card 2: History Card */}
                  <div className="mx-3 mt-3.5 rounded-[12px] bg-white border border-[#f2e8e3] p-4 shadow-[0_2px_10px_rgba(30,36,51,0.05)]">
                    <div className="flex items-center gap-2">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
                        <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#f9593b" />
                        <path
                          d="M7.5 9h9M7.5 13h9M7.5 17h5.5"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                      <h2 className="text-[#1f2433] text-[15px] font-bold tracking-tight">History</h2>
                    </div>

                    {giftRedeemHistory.length > 0 ? (
                      <div className="mt-3 divide-y divide-[#f2e8e3]">
                        {giftRedeemHistory.map((item) => (
                          <div
                            key={item.id}
                            className="py-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[#16a34a] text-[14px] font-bold leading-tight">
                                {item.status}
                              </div>
                              <div className="text-[#8a92a4] text-[11.5px] mt-1 tabular-nums">
                                {item.date}
                              </div>
                            </div>
                            <div className="text-[#f9593b] text-[14.5px] font-bold shrink-0">
                              {item.amount}
                            </div>
                          </div>
                        ))}
                        <div className="pt-3 text-center text-[#8a92a4] text-[13px]">No more</div>
                      </div>
                    ) : (
                      <div className="py-5 text-center text-[#8a92a4] text-[13px] font-normal">
                        No more
                      </div>
                    )}
                  </div>

                  {/* Card 3: Redemption Notes Card */}
                  <div className="mx-3 mt-3.5 rounded-[12px] bg-white border border-[#f2e8e3] p-4 shadow-[0_2px_10px_rgba(30,36,51,0.05)]">
                    <div className="flex items-center gap-2">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
                        <rect x="4" y="3" width="16" height="18" rx="3" fill="#f9593b" />
                        <path
                          d="M8 8h8M8 12h8M8 16h5"
                          stroke="#ffffff"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <h2 className="text-[#1f2433] text-[15px] font-bold tracking-tight">
                        Redemption Notes
                      </h2>
                    </div>

                    <div className="mt-3 rounded-[10px] border border-[#f2e4dc] bg-[#fff8f5] p-3.5 flex flex-col gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                        <p className="text-[#5b6274] text-[12.5px] leading-[1.45]">
                          Each user can claim up to 3 gift codes per day. Cash rewards are credited
                          directly to your DMX CLUB wallet.
                        </p>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                        <p className="text-[#5b6274] text-[12.5px] leading-[1.45]">
                          Coupons have a spending threshold and a validity period, please use them
                          before they expire.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* FINANCE, HISTORY, BINDING & VIP FULL SUBPAGES                         */}
            {/* ===================================================================== */}
            {activeSubPage === 'transaction-history' && (
              <TransactionHistoryPage
                onBack={() => setActiveSubPage(null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'deposit' && (
              <DepositPage
                account={accountSummary}
                initialAmount={depositInitialAmount}
                onBack={() => {
                  setDepositInitialAmount(null);
                  setActiveSubPage(
                    subPageReturnTo === 'wingo'
                      ? 'wingo'
                      : subPageReturnTo === 'aviator'
                        ? 'aviator'
                        : subPageReturnTo === 'aviator-spribe'
                          ? 'aviator-spribe'
                          : subPageReturnTo === 'inout-game'
                            ? 'inout-game'
                            : subPageReturnTo === 'first-deposit-bonus'
                              ? 'first-deposit-bonus'
                              : null
                  );
                }}
                onOpenHistory={() => openSubPage('deposit-history', 'deposit')}
                onRefreshAccount={handleRefreshBalance}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'deposit-history' && (
              <DepositHistoryPage
                onBack={() => setActiveSubPage(subPageReturnTo)}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'withdraw' && (
              <WithdrawPage
                account={accountSummary}
                onBack={() => setActiveSubPage(subPageReturnTo === 'wingo' ? 'wingo' : null)}
                onOpenHistory={() => openSubPage('withdrawal-history', 'withdraw')}
                onOpenBindBank={() => openSubPage('bind-bank', 'withdraw')}
                onOpenBindUpi={() => openSubPage('bind-upi', 'withdraw')}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRefreshAccount={handleRefreshBalance}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'withdrawal-history' && (
              <WithdrawalHistoryPage
                onBack={() => setActiveSubPage(subPageReturnTo)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'bind-bank' && (
              <BindBankCardPage
                onBack={() => setActiveSubPage('withdraw')}
                onBoundSuccess={(updated) => {
                  setAccountSummary(updated);
                  setActiveSubPage('withdraw');
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'bind-upi' && (
              <BindUpiPage
                onBack={() => setActiveSubPage('withdraw')}
                onBoundSuccess={(updated) => {
                  setAccountSummary(updated);
                  setActiveSubPage('withdraw');
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'vip' && (
              <VipPage
                account={accountSummary}
                onBack={() => setActiveSubPage(null)}
                onAccountUpdated={(updated) => {
                  setAccountSummary(updated);
                  fetchActivityBonusSummaryFromServer();
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'settings' && (
              <SettingsCenterPage
                account={accountSummary}
                onBack={() => setActiveSubPage(null)}
                onOpenChangePassword={() => openSubPage('change-password', 'settings')}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            <AvatarPickerModal
              open={showAvatarPickerModal}
              currentAvatarId={accountSummary?.avatarId}
              onClose={() => setShowAvatarPickerModal(false)}
              onSaved={(updated) => setAccountSummary(updated)}
              setGlobalLoading={setIsLoading}
              showToast={showToast}
            />

            {activeSubPage === 'change-password' && (
              <ChangePasswordPage
                onBack={() => setActiveSubPage('settings')}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'feedback' && (
              <FeedbackPage
                onBack={() => setActiveSubPage(null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'notification' && (
              <NotificationPage
                initialTab={notificationInitialTab}
                onBack={() => setActiveSubPage(subPageReturnTo === 'wingo' ? 'wingo' : null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'language' && (
              <LanguagePage
                currentLanguage={accountSummary?.language || appLanguage}
                onBack={() => setActiveSubPage(null)}
                onLanguageChanged={(lang, updated) => {
                  setAppLanguage(lang);
                  if (updated) setAccountSummary(updated);
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'game-history' && (
              <GameHistoryPage
                onBack={() => setActiveSubPage(null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'game-statistics' && (
              <GameStatisticsPage
                onBack={() => setActiveSubPage(null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'top-up-coupons' && (
              <TopUpCouponsPage
                onBack={() => setActiveSubPage(null)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'beginners-guide' && (
              <BeginnersGuidePage onBack={() => setActiveSubPage(null)} />
            )}

            {activeSubPage === 'about-us' && (
              <AboutUsPage
                onBack={() => setActiveSubPage(null)}
                onOpenCustomerService={() => openSubPage('customer-service')}
              />
            )}

            {activeSubPage === 'promo-new-subordinates' && (
              <NewSubordinatesPage
                subordinates={promotionData?.subordinates || []}
                onBack={() => setActiveSubPage(null)}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'promo-subordinate-data' && (
              <SubordinateDataPage
                subordinates={promotionData?.subordinates || []}
                onBack={() => setActiveSubPage(null)}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'promo-commission-detail' && (
              <CommissionDetailsPage
                promotionData={promotionData}
                agencyInviteCode={displayAgencyInviteCode}
                onBack={() => setActiveSubPage(null)}
                onBonusClaimed={(updatedAccount) => {
                  setAccountSummary(updatedAccount);
                  fetchPromotionSummaryFromServer();
                  fetchActivityBonusSummaryFromServer();
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'promo-rules' && (
              <InvitationRulesPage
                onBack={() => setActiveSubPage(null)}
                onOpenRebateRatio={() => openSubPage('promo-rebate-ratio', 'promo-rules')}
              />
            )}

            {activeSubPage === 'promo-rebate-ratio' && (
              <RebateRatioPage
                onBack={() => setActiveSubPage(subPageReturnTo)}
              />
            )}

            {activeSubPage === 'attendance' && (
              <AttendancePage
                onBack={() => setActiveSubPage(null)}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onBonusClaimed={() => {
                  fetchActivityBonusSummaryFromServer();
                }}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'bonus-details' && (
              <BonusDetailsPage
                bonusSummary={activityBonusSummary}
                onBack={() => setActiveSubPage(null)}
                onRefreshData={async () => {
                  await Promise.all([
                    fetchActivityBonusSummaryFromServer(),
                    fetchPromotionSummaryFromServer(),
                  ]);
                }}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                setGlobalLoading={setIsLoading}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'invite-wheel' && (
              <InviteWheelPage
                onBack={() => {
                  setActiveSubPage(null);
                  fetchAccountSummaryFromServer(false);
                }}
                onShowToast={showToast}
                onRefreshAccount={() => fetchAccountSummaryFromServer(false)}
              />
            )}

            {activeSubPage === 'wheel-spin' && (
              <DepositWheelPage
                onBack={() => {
                  setActiveSubPage(null);
                  fetchAccountSummaryFromServer(false);
                }}
                onShowToast={showToast}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRefreshAccount={() => fetchAccountSummaryFromServer(false)}
              />
            )}

            {activeSubPage === 'wingo' && (
              <WinGoPage
                account={accountSummary}
                onBack={() => {
                  setActiveSubPage(isGameCollectionSubPage(subPageReturnTo) ? subPageReturnTo : null);
                  fetchAccountSummaryFromServer(false);
                }}
                onOpenDeposit={() => openSubPage('deposit', 'wingo')}
                onOpenWithdraw={() => openSubPage('withdraw', 'wingo')}
                onOpenCustomerService={() => openSubPage('customer-service', 'wingo')}
                onOpenNotification={() => {
                  setNotificationInitialTab('notification');
                  openSubPage('notification', 'wingo');
                }}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRefreshAccount={handleRefreshBalance}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'aviator' && (
              <AviatorPage
                key="aviator-main"
                channel="main"
                skipSplash={resumedFromRefresh}
                account={accountSummary}
                onBack={() => {
                  setResumedFromRefresh(false);
                  setActiveSubPage(isGameCollectionSubPage(subPageReturnTo) ? subPageReturnTo : null);
                  fetchAccountSummaryFromServer(false);
                }}
                onOpenDeposit={() => openSubPage('deposit', 'aviator')}
                onOpenCustomerService={() => openSubPage('customer-service', 'aviator')}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRefreshAccount={handleRefreshBalance}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'aviator-spribe' && (
              <AviatorPage
                key="aviator-spribe"
                channel="spribe"
                skipSplash={resumedFromRefresh}
                account={accountSummary}
                onBack={() => {
                  setResumedFromRefresh(false);
                  setActiveSubPage(isGameCollectionSubPage(subPageReturnTo) ? subPageReturnTo : null);
                  fetchAccountSummaryFromServer(false);
                }}
                onOpenDeposit={() => openSubPage('deposit', 'aviator-spribe')}
                onOpenCustomerService={() => openSubPage('customer-service', 'aviator-spribe')}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRefreshAccount={handleRefreshBalance}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'inout-game' && (
              <InOutGamePage
                game={selectedInOutGame}
                initialLaunch={inOutLaunchCache}
                pendingLaunchPromise={inOutPendingPromise}
                account={accountSummary}
                onBack={() => {
                  setResumedFromRefresh(false);
                  setActiveSubPage(isGameCollectionSubPage(subPageReturnTo) ? subPageReturnTo : null);
                  setInOutLaunchCache(null);
                  setInOutPendingPromise(null);
                  fetchAccountSummaryFromServer(false);
                }}
                onOpenDeposit={() => openSubPage('deposit', 'inout-game')}
                onOpenCustomerService={() => openSubPage('customer-service', 'inout-game')}
                onRefreshAccount={handleRefreshBalance}
                showToast={showToast}
              />
            )}

            {isGameCollectionSubPage(activeSubPage) && (() => {
              const meta = GAME_COLLECTION_META[activeSubPage];
              return (
                <div className="fixed inset-0 z-40 flex justify-center bg-[#faf5f2] sm:bg-[#efe6e1]">
                  <div className="w-full max-w-[430px] h-dvh bg-[#faf5f2] flex flex-col">
                    <header className="h-[50px] px-3 bg-white flex items-center justify-between gap-2 shrink-0 border-b border-[#efe6e1] shadow-sm">
                      <button
                        type="button"
                        onClick={() => {
                          setSubPageReturnTo(null);
                          setActiveSubPage(null);
                        }}
                        aria-label="Back"
                        className="w-8 h-8 shrink-0 flex items-center justify-center text-[#1f2433] active:scale-95 transition-transform focus:outline-none"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <h1 className="text-[#1f2433] text-[15.5px] font-bold tracking-tight truncate">
                        {meta.title}
                      </h1>
                      <span className="text-[#f9593b] text-[12.5px] font-semibold px-2 shrink-0">
                        {meta.cards.length}
                      </span>
                    </header>

                    <div className="flex-1 overflow-y-auto px-3 py-4">
                      <div className="grid grid-cols-3 gap-2.5">
                        {meta.cards.map((item) => (
                          <button
                            key={`sub-${activeSubPage}-${item.id}`}
                            type="button"
                            onClick={() => {
                              setSubPageReturnTo(activeSubPage);
                              handleRequestJoinGame(item.target, item.title, item.inoutGame);
                            }}
                            className="w-full aspect-[316/430] rounded-[12px] overflow-hidden relative active:scale-[0.98] transition-transform focus:outline-none bg-white shadow-[0_2px_8px_rgba(30,36,51,0.08)]"
                          >
                            <img
                              src={item.localSrc}
                              alt={item.title}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover scale-[1.01] block select-none"
                              onError={(e) => {
                                if (item.fallbackSrc && e.currentTarget.src !== item.fallbackSrc) {
                                  e.currentTarget.src = item.fallbackSrc;
                                }
                              }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {activeSubPage === 'betting-rebate' && (
              <BettingRebatePage
                onBack={() => {
                  setActiveSubPage(null);
                  fetchAccountSummaryFromServer(false);
                  api.getActivityBonusSummary().then(setActivityBonusSummary).catch(() => {});
                }}
                onOpenCustomerService={() => openSubPage('customer-service', 'betting-rebate')}
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onRebateClaimed={() => {
                  api.getActivityBonusSummary().then(setActivityBonusSummary).catch(() => {});
                }}
                showToast={showToast}
              />
            )}

            {activeSubPage === 'first-deposit-bonus' && (
              <FirstDepositBonusPage
                onBack={() => {
                  setActiveSubPage(null);
                  fetchAccountSummaryFromServer(false);
                }}
                onOpenDeposit={(tierAmount) =>
                  openDepositWithAmount(tierAmount, 'first-deposit-bonus')
                }
                onAccountUpdated={(updated) => setAccountSummary(updated)}
                onBonusClaimed={(st) => {
                  setFirstDepositBonusState(st);
                  fetchActivityBonusSummaryFromServer();
                }}
                showToast={showToast}
              />
            )}

            {/* Right-Side Stack: 3 Bonus Icons on Home Tab + Fixed Customer Support Icon */}
            {!activeSubPage && (
              <div
                className="fixed bottom-[82px] z-40 flex flex-col items-center gap-2.5"
                style={{
                  right: 'max(10px, calc(50vw - 215px + 10px))',
                }}
              >
                {activeBottomTab === 'home' && (
                <>
                  {/* 1. Gift Box Transparent PNG -> Gift Redeem Page */}
                  <button
                    type="button"
                    onClick={handleOpenGiftPage}
                    aria-label="Gift Bonus"
                    className="w-[62px] h-[62px] flex items-center justify-center active:scale-95 transition-transform focus:outline-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                  >
                    <img
                      src="https://i.ibb.co/wZq6bGXy/WA-1795781891235.png"
                      alt="Gift Bonus"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                  </button>

                  {/* 2. First Spin Wheel Transparent PNG -> Invite Wheel Page */}
                  <button
                    type="button"
                    onClick={() => openSubPage('invite-wheel')}
                    aria-label="Invite Wheel"
                    className="w-[62px] h-[62px] flex items-center justify-center active:scale-95 transition-transform focus:outline-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                  >
                    <img
                      src="https://i.ibb.co/d47VSxc8/WA-1795781966526.png"
                      alt="Invite Wheel"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                  </button>

                  {/* 3. Second Spin Wheel Transparent PNG -> Wheel Spin Page */}
                  <button
                    type="button"
                    onClick={() => openSubPage('wheel-spin')}
                    aria-label="Spin Wheel"
                    className="w-[62px] h-[62px] flex items-center justify-center active:scale-95 transition-transform focus:outline-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                  >
                    <img
                      src="https://i.ibb.co/F4k5g0YJ/WA-1795781931114.png"
                      alt="Spin Wheel"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                  </button>
                </>
              )}

              {/* Fixed Robot Customer Support Icon (Uploaded Asset) */}
              <button
                type="button"
                onClick={() => openSubPage('customer-service')}
                aria-label="Customer Support"
                className="w-[56px] h-[56px] rounded-full bg-white p-1 flex items-center justify-center active:scale-95 transition-transform focus:outline-none shadow-[0_6px_18px_rgba(30,80,180,0.24)]"
              >
                <img
                  src="/assets/aistudio/icon_sevice-Cvmt5Xcr_71460b3a.png"
                  alt="Customer Support"
                  draggable={false}
                  className="w-full h-full object-contain select-none"
                />
              </button>
              </div>
            )}

            {/* Clean Light White Bottom Navigation Bar Matching Reference Screenshots */}
            {!activeSubPage && (
            <nav
              aria-label="Bottom Navigation"
              className="fixed bottom-0 z-40 w-full max-w-[430px] h-[66px] bg-white border-t border-[#f0e6e1] shadow-[0_-4px_14px_rgba(30,36,51,0.08)] select-none"
            >
              {/* 5 Navigation Columns */}
              <div className="relative z-10 grid grid-cols-5 items-end h-full pb-1.5">
                {/* 1. Home */}
                <button
                  type="button"
                  onClick={() => handleSelectBottomTab('home')}
                  className="flex flex-col items-center justify-end gap-1 h-full pb-0.5 focus:outline-none"
                >
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <path
                      d="M4.5 12.2L14 4.5L23.5 12.2V22.5C23.5 23.3284 22.8284 24 22 24H17.2V18.2C17.2 16.985 16.215 16 15 16H13C11.785 16 10.8 16.985 10.8 18.2V24H6C5.17157 24 4.5 23.3284 4.5 22.5V12.2Z"
                      fill={activeBottomTab === 'home' ? '#f86240' : '#c8cbd4'}
                    />
                  </svg>
                  <span
                    className={`text-[11.5px] font-medium leading-none tracking-tight ${
                      activeBottomTab === 'home' ? 'text-[#f86240]' : 'text-[#8c919e]'
                    }`}
                  >
                    Home
                  </span>
                </button>

                {/* 2. Activity */}
                <button
                  type="button"
                  onClick={() => handleSelectBottomTab('activity')}
                  className="flex flex-col items-center justify-end gap-1 h-full pb-0.5 focus:outline-none"
                >
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <rect
                      x="5"
                      y="6"
                      width="18"
                      height="17.5"
                      rx="4.2"
                      fill={activeBottomTab === 'activity' ? '#f86240' : '#c8cbd4'}
                    />
                    <path
                      d="M10.2 11.8C10.2 13.8 11.9 15.4 14 15.4C16.1 15.4 17.8 13.8 17.8 11.8"
                      stroke="#ffffff"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span
                    className={`text-[11.5px] font-medium leading-none tracking-tight ${
                      activeBottomTab === 'activity' ? 'text-[#f86240]' : 'text-[#8c919e]'
                    }`}
                  >
                    Activity
                  </span>
                </button>

                {/* 3. Center "Get ₹500" Protruding Spin Wheel */}
                <button
                  type="button"
                  onClick={() => handleSelectBottomTab('get500')}
                  className="flex flex-col items-center justify-end relative h-full pb-0.5 focus:outline-none"
                >
                  <div className="w-[54px] h-[54px] -mt-[26px] mb-1 rounded-full bg-white p-[3px] shadow-[0_-2px_10px_rgba(30,36,51,0.12)] flex items-center justify-center">
                    <svg
                      viewBox="0 0 120 120"
                      className="w-full h-full shrink-0"
                    >
                      <defs>
                        <linearGradient id="spinnerOuterGold" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#fff3bf" />
                          <stop offset="50%" stopColor="#ffd43b" />
                          <stop offset="100%" stopColor="#f08c00" />
                        </linearGradient>
                        <linearGradient id="spinnerRedTrack" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#ff5a36" />
                          <stop offset="100%" stopColor="#e03131" />
                        </linearGradient>
                      </defs>

                      <circle cx="60" cy="60" r="56" fill="url(#spinnerOuterGold)" />
                      <circle
                        cx="60"
                        cy="60"
                        r="53"
                        fill="url(#spinnerRedTrack)"
                        stroke="#ffd43b"
                        strokeWidth="1.5"
                      />
                      <circle cx="60" cy="60" r="45" fill="#ffd43b" />

                      <g transform="translate(60,60)">
                        <path d="M0,0 L-16.8,-40.6 A44,44 0 0,1 16.8,-40.6 Z" fill="#fca13a" />
                        <path d="M0,0 L16.8,-40.6 A44,44 0 0,1 40.6,-16.8 Z" fill="#ffe699" />
                        <path d="M0,0 L40.6,-16.8 A44,44 0 0,1 40.6,16.8 Z" fill="#fca13a" />
                        <path d="M0,0 L40.6,16.8 A44,44 0 0,1 16.8,40.6 Z" fill="#ffe699" />
                        <path d="M0,0 L16.8,40.6 A44,44 0 0,1 -16.8,40.6 Z" fill="#fca13a" />
                        <path d="M0,0 L-16.8,40.6 A44,44 0 0,1 -40.6,16.8 Z" fill="#ffe699" />
                        <path d="M0,0 L-40.6,16.8 A44,44 0 0,1 -40.6,-16.8 Z" fill="#fca13a" />
                        <path d="M0,0 L-40.6,-16.8 A44,44 0 0,1 -16.8,-40.6 Z" fill="#ffe699" />
                      </g>

                      <circle cx="60" cy="11" r="2.2" fill="#ffe8a1" />
                      <circle cx="94.6" cy="25.4" r="2.2" fill="#ffe8a1" />
                      <circle cx="109" cy="60" r="2.2" fill="#ffe8a1" />
                      <circle cx="94.6" cy="94.6" r="2.2" fill="#ffe8a1" />
                      <circle cx="25.4" cy="94.6" r="2.2" fill="#ffe8a1" />
                      <circle cx="11" cy="60" r="2.2" fill="#ffe8a1" />
                      <circle cx="25.4" cy="25.4" r="2.2" fill="#ffe8a1" />

                      <polygon points="60,26 54,46 66,46" fill="#eb3b2e" />
                      <circle
                        cx="60"
                        cy="60"
                        r="14.5"
                        fill="#f9593b"
                        stroke="#ffe699"
                        strokeWidth="2.5"
                      />
                      <text
                        x="60"
                        y="64.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="12.5"
                        fontWeight="900"
                        fontFamily="sans-serif"
                      >
                        GO
                      </text>
                    </svg>
                  </div>

                  <span className="text-[11.5px] font-medium text-[#f86240] leading-none tracking-tight">
                    Get ₹500
                  </span>
                </button>

                {/* 4. Promotion */}
                <button
                  type="button"
                  onClick={() => handleSelectBottomTab('promotion')}
                  className="flex flex-col items-center justify-end gap-1 h-full pb-0.5 focus:outline-none"
                >
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <circle
                      cx="14"
                      cy="9.5"
                      r="4.2"
                      fill={activeBottomTab === 'promotion' ? '#f86240' : '#c8cbd4'}
                    />
                    <path
                      d="M6.5 22C6.5 17.8 9.9 15 14 15C18.1 15 21.5 17.8 21.5 22C21.5 23.1 20.6 24 19.5 24H8.5C7.4 24 6.5 23.1 6.5 22Z"
                      fill={activeBottomTab === 'promotion' ? '#f86240' : '#c8cbd4'}
                    />
                  </svg>
                  <span
                    className={`text-[11.5px] font-medium leading-none tracking-tight ${
                      activeBottomTab === 'promotion' ? 'text-[#f86240]' : 'text-[#8c919e]'
                    }`}
                  >
                    Promotion
                  </span>
                </button>

                {/* 5. Account */}
                <button
                  type="button"
                  onClick={() => handleSelectBottomTab('account')}
                  className="flex flex-col items-center justify-end gap-1 h-full pb-0.5 focus:outline-none"
                >
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <circle
                      cx="14"
                      cy="14.5"
                      r="9"
                      fill={activeBottomTab === 'account' ? '#f86240' : '#c8cbd4'}
                    />
                    <path
                      d="M10.5 15.5C11.4 17.2 16.6 17.2 17.5 15.5"
                      stroke="#ffffff"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span
                    className={`text-[11.5px] font-medium leading-none tracking-tight ${
                      activeBottomTab === 'account' ? 'text-[#f86240]' : 'text-[#8c919e]'
                    }`}
                  >
                    Account
                  </span>
                </button>
              </div>
            </nav>
            )}
          </div>
        )}

        {/* Game Join Confirmation Popup (Warm Coral-Orange Light Theme) */}
        {screen === 'home' &&
          pendingGameLaunch &&
          (!activeSubPage || isGameCollectionSubPage(activeSubPage)) && (
          <div
            className="fixed inset-0 z-[72] flex items-center justify-center bg-black/50 px-7"
            role="dialog"
            aria-modal="true"
            aria-label="Tips"
            onClick={() => {
              if (!isJoiningGame) {
                inOutPrefetchRef.current = null;
                setPendingGameLaunch(null);
              }
            }}
          >
            <div
              className="w-full max-w-[334px] rounded-[14px] overflow-hidden bg-white shadow-[0_14px_36px_rgba(30,36,51,0.22)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-white pt-[26px] pb-[26px] px-5 text-center">
                <h2 className="text-[#1f2433] text-[18.5px] font-semibold leading-tight tracking-[0.01em]">
                  Tips
                </h2>
                <p className="text-[#6d7485] text-[15px] font-normal mt-4 leading-snug">
                  Are you sure you want to join the game?
                </p>
              </div>

              <div className="grid grid-cols-2 h-[48px] border-t border-[#f2e8e3]">
                <button
                  type="button"
                  disabled={isJoiningGame}
                  onClick={() => {
                    inOutPrefetchRef.current = null;
                    setPendingGameLaunch(null);
                  }}
                  className="bg-[#fff5f0] text-[#f9593b] text-[15.5px] font-medium flex items-center justify-center active:opacity-90 disabled:opacity-60 transition-opacity focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isJoiningGame}
                  onClick={handleConfirmJoinGame}
                  className="bg-gradient-to-r from-[#ff7e52] to-[#f9593b] text-white text-[15.5px] font-medium flex items-center justify-center gap-2 active:opacity-90 disabled:opacity-75 transition-opacity focus:outline-none"
                >
                  {isJoiningGame ? (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="animate-spin shrink-0"
                        aria-hidden="true"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="rgba(255,255,255,0.3)"
                          strokeWidth="2.8"
                        />
                        <path
                          d="M21 12a9 9 0 0 0-9-9"
                          stroke="#ffffff"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span>Loading...</span>
                    </>
                  ) : (
                    <span>Confirm</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Extra First Deposit Bonus Popup (shown once automatically on login/entry) */}
        {screen === 'home' && activePhoneId && showFirstDepositModal && !activeSubPage && (
          <FirstDepositBonusModal
            phone={activePhoneId}
            initialState={firstDepositBonusState}
            onClose={() => setShowFirstDepositModal(false)}
            onOpenDeposit={(tierAmount) => openDepositWithAmount(tierAmount, null)}
            onOpenActivityPage={() => openSubPage('first-deposit-bonus')}
            onAccountUpdated={(updated) => setAccountSummary(updated)}
            onStateUpdated={(st) => {
              setFirstDepositBonusState(st);
              fetchActivityBonusSummaryFromServer();
            }}
            showToast={showToast}
          />
        )}

        {/* Global Customer Service Self-Service Center (accessible from Login, Register, Home, Promotion & Account) */}
        {activeSubPage === 'customer-service' && (
          <CustomerServicePage
            account={screen === 'home' ? accountSummary : null}
            onBack={() =>
              setActiveSubPage(
                subPageReturnTo === 'wingo' ||
                  subPageReturnTo === 'aviator' ||
                  subPageReturnTo === 'aviator-spribe' ||
                  subPageReturnTo === 'inout-game' ||
                  subPageReturnTo === 'betting-rebate'
                  ? subPageReturnTo
                  : null
              )
            }
            setGlobalLoading={setIsLoading}
            showToast={showToast}
          />
        )}
      </div>
    </div>
  );
}
