import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { and, desc, eq, gt, gte, inArray, isNotNull, isNull, like, lt, lte, notInArray, or, sql } from 'drizzle-orm';
import { pgDb } from './src/db/index.ts';
import {
  hashPasswordScrypt,
  sha256Hex,
  timingSafeStringEqual,
  verifySameOriginOrCustomHeader,
  verifyUserPassword,
} from './server/authSecurity.ts';
import { createInOutRouter, handleInOutWebhook } from './server/inout.ts';
import { createAiSupportRouter } from './server/aiSupportRoutes.ts';
import {
  CRASH_MAX_MULTIPLIER,
  CRASH_RTP,
  generateProvablyFairRound,
  type ProvablyFairPlayerSeed,
} from './server/crashMath.ts';
import {
  AVIATOR_GAME_1_PATTERN,
  createAviatorPatternSequencer,
} from './server/aviatorPattern.ts';
import {
  accounts as accountsTable,
  appDocuments as appDocumentsTable,
  deposits as depositsTable,
  gameBets as gameBetsTable,
  giftCodeClaims as giftCodeClaimsTable,
  giftCodes as giftCodesTable,
  loginLogs as loginLogsTable,
  notifications as notificationsTable,
  userSessions as userSessionsTable,
} from './src/db/schema.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  requireFirebaseAuth,
  type FirebaseAuthenticatedRequest,
} from './src/middleware/auth.ts';
import {
  pgDocStore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  runTransaction,
  serverTimestamp,
  syncLegacyDocumentsToNormalizedTables,
  Timestamp,
} from './src/db/pgDocStore.ts';
import {
  ATTENDANCE_TIERS,
  AVATAR_OPTIONS,
  AVIATOR_CONFIG,
  BETTING_REBATE_CONFIG,
  DEPOSIT_CHANNELS,
  DEPOSIT_WHEEL_TIERS,
  FIRST_DEPOSIT_BONUS_TIERS,
  FIRST_DEPOSIT_BONUS_TURNOVER_MULTIPLIER,
  GAME_STATS_CATEGORIES,
  INVITATION_BONUS_TIERS,
  INVITE_WHEEL_CONFIG,
  VIP_LEVELS,
  WINGO_INTERVALS,
  WINGO_PAYOUT_MULTIPLIERS,
  WITHDRAW_LIMITS,
  getDaysUntilFirstOfNextMonth,
} from './src/shared/financeTypes.ts';
import type {
  AccountSummary,
  ActivityBonusSummaryResponse,
  AppLanguage,
  AttendanceHistoryRecord,
  AttendanceSummaryResponse,
  AviatorActiveBet,
  AviatorChannel,
  AviatorLiveBetEntry,
  AviatorMyBetRecord,
  AviatorPhase,
  AviatorPreviousRoundSummary,
  AviatorRoundHistoryItem,
  AviatorTopWinRecord,
  BankCardBinding,
  BetHistoryTabKey,
  BettingRebateStateResponse,
  ClaimableBonusItem,
  DepositChannelId,
  DepositRecord,
  DepositWheelRecordItem,
  DepositWheelStateResponse,
  FeedbackRecord,
  FirstDepositBonusStateResponse,
  FirstDepositBonusTierState,
  FirstDepositTierStatus,
  GameBetRecord,
  GameCategoryStats,
  GameStatsCategoryKey,
  GameStatsRange,
  GiftCouponRecord,
  InviteWheelStateResponse,
  NotificationRecord,
  PromotionStatsBucket,
  PromotionSummaryResponse,
  RebateCategoryTab,
  RebateGameCategory,
  RebateHistoryRecord,
  ReceivedBonusRecord,
  SubordinateItem,
  SupportChatMessage,
  SupportChatSession,
  TransactionRecord,
  UpiBinding,
  VipHistoryRecord,
  WheelCashoutRecord,
  WheelCashoutStatus,
  WheelRecordItem,
  WheelRecordSource,
  WheelReferralItem,
  WinGoBetRecord,
  WinGoBetType,
  WinGoChartStats,
  WinGoColorName,
  WinGoInterval,
  WinGoLiveColorLabel,
  WinGoLiveDraw,
  WinGoLiveStatusResponse,
  WinGoRoundResult,
  WinGoSizeName,
  WinGoStateResponse,
  WithdrawMethod,
  WithdrawalRecord,
  WorkOrderCategory,
  WorkOrderRecord,
} from './src/shared/financeTypes.ts';
import {
  evaluateSettledBet,
  evaluateVipMaintenance,
  evaluateVipPromotion,
} from './server/betRules.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// All application persistence runs on Cloud SQL PostgreSQL via Drizzle ORM
const db = pgDocStore;

// Cryptographically random internal secret for server-only endpoints
const INTERNAL_GAME_SECRET =
  process.env.INTERNAL_GAME_SECRET || crypto.randomBytes(32).toString('hex');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

interface AuthenticatedRequest extends Request {
  authPhone?: string;
  authToken?: string;
}

// In-memory rate limiter per IP + bucket
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// User login brute-force tracker (10 failures -> 15m lockout)
const userLoginFailures = new Map<
  string,
  { failures: number; lockedUntil: number; windowResetAt: number }
>();

// Account-lock cache
const lockedPhonesCache = new Map<string, { locked: boolean; reason: string }>();

function checkUserLoginLockout(ip: string, phone: string): boolean {
  const now = Date.now();
  for (const key of [`ip:${ip}`, `phone:${phone}`]) {
    const entry = userLoginFailures.get(key);
    if (entry && entry.lockedUntil > now) return true;
  }
  return false;
}

function recordUserLoginFailure(ip: string, phone: string): void {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  for (const key of [`ip:${ip}`, `phone:${phone}`]) {
    const entry = userLoginFailures.get(key);
    if (!entry || now > entry.windowResetAt) {
      userLoginFailures.set(key, { failures: 1, lockedUntil: 0, windowResetAt: now + windowMs });
    } else {
      entry.failures += 1;
      if (entry.failures >= 10) {
        entry.lockedUntil = now + windowMs;
      }
    }
  }
}

function clearUserLoginFailures(ip: string, phone: string): void {
  userLoginFailures.delete(`ip:${ip}`);
  userLoginFailures.delete(`phone:${phone}`);
}

async function hasValidInternalOrAdminAuth(req: Request): Promise<boolean> {
  const providedSecret = String(req.headers['x-internal-secret'] || '').trim();
  if (!providedSecret) return false;
  return timingSafeStringEqual(providedSecret, INTERNAL_GAME_SECRET);
}

function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now > entry.resetAt) {
      rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }

    entry.count += 1;
    next();
  };
}

const PLAYER_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const PLAYER_SESSION_MAX_AGE_SEC = 365 * 24 * 3600;
const SESSION_CACHE_TTL_MS = 60_000;

class TransientAuthStoreError extends Error {
  constructor(message = 'Session store temporarily reconnecting') {
    super(message);
    this.name = 'TransientAuthStoreError';
  }
}

const verifiedSessionCache = new Map<
  string,
  { phone: string; expiresAtMs: number; cachedUntilMs: number }
>();

function invalidateCachedSessionsForPhone(phone: string): void {
  for (const [hash, entry] of verifiedSessionCache.entries()) {
    if (entry.phone === phone) {
      verifiedSessionCache.delete(hash);
    }
  }
}

async function createSessionToken(
  phone: string,
  meta?: { uid?: string; memberName?: string; ip?: string; userAgent?: string }
): Promise<string> {
  const token = `usr_${crypto.randomBytes(32).toString('base64url')}`;
  const tokenHash = sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PLAYER_SESSION_TTL_MS);

  await pgDb.insert(userSessionsTable).values({
    tokenHash,
    phone,
    uid: (meta?.uid || '').slice(0, 32),
    memberName: (meta?.memberName || '').slice(0, 64),
    ipAddress: (meta?.ip || '').slice(0, 64),
    userAgent: (meta?.userAgent || '').slice(0, 250),
    createdAt: now,
    lastSeenAt: now,
    expiresAt,
    revokedAt: null,
  });

  verifiedSessionCache.set(tokenHash, {
    phone,
    expiresAtMs: expiresAt.getTime(),
    cachedUntilMs: now.getTime() + SESSION_CACHE_TTL_MS,
  });

  return token;
}

async function verifyTokenString(token: string, ip?: string): Promise<string | null> {
  if (!token || token.length < 20) return null;
  const tokenHash = sha256Hex(token);
  const nowMs = Date.now();
  const now = new Date(nowMs);

  const cached = verifiedSessionCache.get(tokenHash);
  if (cached && cached.cachedUntilMs > nowMs && cached.expiresAtMs > nowMs) {
    return cached.phone;
  }

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const rows = await pgDb
        .select()
        .from(userSessionsTable)
        .where(
          and(
            eq(userSessionsTable.tokenHash, tokenHash),
            isNull(userSessionsTable.revokedAt),
            gt(userSessionsTable.expiresAt, now)
          )
        )
        .limit(1);

      if (rows.length === 0) {
        verifiedSessionCache.delete(tokenHash);
        return null;
      }
      const row = rows[0];
      if (!row.phone || !/^[0-9]{5,20}$/.test(row.phone)) return null;

      const slidingExpiresAt = new Date(nowMs + PLAYER_SESSION_TTL_MS);
      verifiedSessionCache.set(tokenHash, {
        phone: row.phone,
        expiresAtMs: slidingExpiresAt.getTime(),
        cachedUntilMs: nowMs + SESSION_CACHE_TTL_MS,
      });

      if (nowMs - row.lastSeenAt.getTime() > 60_000) {
        pgDb
          .update(userSessionsTable)
          .set({
            lastSeenAt: now,
            expiresAt: slidingExpiresAt,
            ...(ip ? { ipAddress: ip.slice(0, 64) } : {}),
          })
          .where(eq(userSessionsTable.tokenHash, tokenHash))
          .catch(() => {});
      }
      return row.phone;
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }

  console.error('Player session verification transient error:', lastErr);
  throw new TransientAuthStoreError();
}

async function revokeSessionToken(token: string): Promise<void> {
  if (!token) return;
  const tokenHash = sha256Hex(token);
  verifiedSessionCache.delete(tokenHash);
  try {
    await pgDb
      .update(userSessionsTable)
      .set({ revokedAt: new Date() })
      .where(eq(userSessionsTable.tokenHash, tokenHash));
  } catch (err) {
    console.warn('Player session revoke skipped:', err);
  }
}

function parseCookieHeaderList(cookieHeader?: string): Array<{ name: string; value: string }> {
  const entries: Array<{ name: string; value: string }> = [];
  if (!cookieHeader) return entries;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const rawV = part.slice(idx + 1).trim();
      let decoded = rawV;
      try {
        decoded = decodeURIComponent(rawV);
      } catch {
        decoded = rawV;
      }
      entries.push({ name: k, value: decoded });
    }
  }
  return entries;
}

function buildSessionCookieAttributes(
  req?: Request,
  maxAgeSec = PLAYER_SESSION_MAX_AGE_SEC,
  options?: { forceUnpartitioned?: boolean }
): string {
  const forwardedProto = String(req?.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttps =
    Boolean(req?.secure) || forwardedProto === 'https' || process.env.NODE_ENV === 'production';
  const clampedMaxAge = Math.max(0, Math.floor(maxAgeSec));
  const expiresStr =
    clampedMaxAge <= 0
      ? 'Thu, 01 Jan 1970 00:00:00 GMT'
      : new Date(Date.now() + clampedMaxAge * 1000).toUTCString();

  if (isHttps) {
    if (options?.forceUnpartitioned) {
      return `HttpOnly; Path=/; Max-Age=${clampedMaxAge}; Expires=${expiresStr}; SameSite=None; Secure`;
    }
    return `HttpOnly; Path=/; Max-Age=${clampedMaxAge}; Expires=${expiresStr}; SameSite=None; Secure; Partitioned`;
  }
  return `HttpOnly; Path=/; Max-Age=${clampedMaxAge}; Expires=${expiresStr}; SameSite=Lax`;
}

function setSessionCookie(res: Response, token: string, req?: Request): void {
  const encoded = encodeURIComponent(token);
  const attrs = buildSessionCookieAttributes(req, PLAYER_SESSION_MAX_AGE_SEC);
  // Emit a single clean persistent Set-Cookie header so browsers, mobile WebViews,
  // and reverse proxies never wipe the cookie with a conflicting Max-Age=0 header.
  res.setHeader('Set-Cookie', `slgame_session=${encoded}; ${attrs}`);
}

function clearSessionCookie(res: Response, req?: Request): void {
  const partitionedClear = buildSessionCookieAttributes(req, 0);
  const legacyClear = buildSessionCookieAttributes(req, 0, { forceUnpartitioned: true });
  if (partitionedClear !== legacyClear) {
    res.setHeader('Set-Cookie', [
      `slgame_session=; ${legacyClear}`,
      `slgame_session=; ${partitionedClear}`,
    ]);
    return;
  }
  res.setHeader('Set-Cookie', `slgame_session=; ${partitionedClear}`);
}

function extractRawPlayerTokenCandidates(
  req: Request
): Array<{ token: string; source: 'bearer' | 'cookie' }> {
  const candidates: Array<{ token: string; source: 'bearer' | 'cookie' }> = [];
  const seen = new Set<string>();

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && !seen.has(token)) {
      seen.add(token);
      candidates.push({ token, source: 'bearer' });
    }
  }

  const cookieEntries = parseCookieHeaderList(req.headers.cookie);
  for (const entry of cookieEntries) {
    if (entry.name === 'slgame_session' && entry.value && !seen.has(entry.value)) {
      seen.add(entry.value);
      candidates.push({ token: entry.value, source: 'cookie' });
    }
  }
  return candidates;
}

function extractRawPlayerToken(req: Request): { token: string; source: 'bearer' | 'cookie' | 'none' } {
  const first = extractRawPlayerTokenCandidates(req)[0];
  return first ? first : { token: '', source: 'none' };
}

async function getOptionalAuthSession(
  req: Request
): Promise<{ phone: string; token: string } | null> {
  const candidates = extractRawPlayerTokenCandidates(req);
  if (candidates.length === 0) return null;

  const method = req.method.toUpperCase();
  const isMutating =
    method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const ip = req.ip || req.socket.remoteAddress || '';

  for (const candidate of candidates) {
    if (candidate.source === 'cookie' && isMutating && !verifySameOriginOrCustomHeader(req)) {
      continue;
    }
    const phone = await verifyTokenString(candidate.token, ip);
    if (phone) {
      return { phone, token: candidate.token };
    }
  }
  return null;
}

async function getOptionalAuthPhone(req: Request): Promise<string | null> {
  const session = await getOptionalAuthSession(req);
  return session?.phone || null;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let session: { phone: string; token: string } | null = null;
  try {
    session = await getOptionalAuthSession(req);
  } catch (err) {
    if (err instanceof TransientAuthStoreError) {
      res.status(503).json({ error: 'Server is reconnecting. Please try again in a moment.' });
      return;
    }
    throw err;
  }
  const phone = session?.phone || null;
  if (!phone || !session) {
    res.status(401).json({ error: 'Unauthorized. Please log in again.' });
    return;
  }
  req.authToken = session.token;

  try {
    let lockState = lockedPhonesCache.get(phone);
    if (!lockState) {
      const acctSnap = await getDoc(doc(db, 'accounts', phone));
      if (acctSnap.exists()) {
        const d = acctSnap.data() as Record<string, unknown>;
        lockState = {
          locked: d.isLocked === true,
          reason: typeof d.lockedReason === 'string' ? d.lockedReason : '',
        };
        lockedPhonesCache.set(phone, lockState);
      } else {
        lockState = { locked: false, reason: '' };
      }
    }

    if (lockState.locked) {
      invalidateCachedSessionsForPhone(phone);
      clearSessionCookie(res, req);
      res.status(403).json({
        error: lockState.reason
          ? `Account locked: ${lockState.reason}`
          : 'Your account has been locked.',
      });
      return;
    }
  } catch (err) {
    console.warn('Auth lock check skipped:', err);
  }

  req.authPhone = phone;
  next();
}

function validateUploadMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case '.png':
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case '.webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.pdf':
      return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
    case '.mp4':
    case '.mov':
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case '.avi':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'AVI '
      );
    case '.mkv':
      return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    case '.wmv':
      return buf[0] === 0x30 && buf[1] === 0x26 && buf[2] === 0xb2 && buf[3] === 0x75;
    default:
      return false;
  }
}

const SAFE_SUPPORT_UPLOAD_URL_REGEX =
  /^\/api\/support\/uploads\/sup_[0-9]+_[a-f0-9]{12}\.(jpg|jpeg|png|webp|pdf|mp4|mov|avi|mkv|wmv)$/;

function getIstNow(): Date {
  // IST is UTC+05:30
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 3600000);
}

function getIstDateKey(d: Date = getIstNow()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getIstMonthKey(d: Date = getIstNow()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function isWithinWithdrawalWindow(): boolean {
  const ist = getIstNow();
  const minutesOfDay = ist.getHours() * 60 + ist.getMinutes();
  // Allowed 00:00 to 23:55
  return minutesOfDay >= 0 && minutesOfDay <= 23 * 60 + 55;
}

function getTimestampMs(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof ts === 'string' && ts) {
    const parsed = Date.parse(ts);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function parseToDate(ts: unknown): Date {
  if (ts instanceof Date && !Number.isNaN(ts.getTime())) {
    return ts;
  }
  if (ts instanceof Timestamp) {
    return ts.toDate();
  }
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    const d = (ts as { toDate: () => Date }).toDate();
    if (d instanceof Date && !Number.isNaN(d.getTime())) return d;
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (typeof ts === 'string' && ts) {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function getIstDayBounds(now: Date): { startUtc: Date; endUtc: Date; dateKey: string } {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();
  const startUtc = new Date(Date.UTC(y, m, d, 0, 0, 0, 0) - istOffsetMs);
  const endUtc = new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - istOffsetMs);
  const dateKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { startUtc, endUtc, dateKey };
}

function formatTimestampValue(ts: unknown): string {
  const date = parseToDate(ts);
  const istDate = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const yyyy = istDate.getUTCFullYear();
  const mm = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istDate.getUTCDate()).padStart(2, '0');
  const hh = String(istDate.getUTCHours()).padStart(2, '0');
  const min = String(istDate.getUTCMinutes()).padStart(2, '0');
  const ss = String(istDate.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function formatExactDayAndTime(ts: unknown): string {
  const date = parseToDate(ts);
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const weekday = getPart('weekday');
  const day = getPart('day');
  const month = getPart('month');
  const year = getPart('year');
  const hour = getPart('hour');
  const minute = getPart('minute');
  const second = getPart('second');
  const dayPeriod = getPart('dayPeriod').toUpperCase();
  return `${weekday}, ${day} ${month} ${year} · ${hour}:${minute}:${second} ${dayPeriod}`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function derivePlayerUid(phone: string): string {
  let hash = 2166136261;
  for (let i = 0; i < phone.length; i++) {
    hash ^= phone.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return String((Math.abs(hash) % 90000000) + 10000000);
}

function createRandomUid(): string {
  return String(crypto.randomInt(10000000, 99999999));
}

function deriveMemberName(seedStr: string): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let seed = 5381;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 33) ^ seedStr.charCodeAt(i);
  }
  let suffix = '';
  let current = Math.abs(seed);
  for (let i = 0; i < 8; i++) {
    suffix += letters[(current + i * 7) % 26];
    current = Math.floor(current / 3) + (seedStr.charCodeAt(i % seedStr.length) || 11) * 17;
  }
  return `MEMBER${suffix}`;
}

function deriveAgencyInviteCode(uid: string): string {
  const cleanUid = uid.replace(/\D/g, '').slice(0, 8).padStart(8, '2');
  return `64643${cleanUid}`;
}

function deriveWheelInviteCode(uid: string): string {
  const cleanUid = uid.replace(/\D/g, '').slice(0, 12).padStart(8, '2');
  return `W${cleanUid}`;
}

function maskBankAccountNumber(accountNumber: string): string {
  const clean = accountNumber.replace(/\D/g, '');
  if (clean.length <= 7) {
    return `${clean.slice(0, 2)}****${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 6)}****${clean.slice(-3)}`;
}

/**
 * Generates withdrawal order number matching user requirement:
 * Starts with "W", followed by 10 digits, followed by capital letters.
 * Example: W2611194821SLGMAX
 */
function generateWithdrawalOrderNumber(): string {
  let tenDigits = '';
  for (let i = 0; i < 10; i++) {
    tenDigits += String(crypto.randomInt(0, 10));
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += letters[crypto.randomInt(0, letters.length)];
  }
  return `W${tenDigits}${suffix}`;
}

/**
 * Generates a unique order number for deposit orders.
 */
function generateDepositOrderNumber(): string {
  const now = getIstNow();
  const stamp =
    String(now.getFullYear()) +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0');
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ORD-${stamp}-${randomHex}`;
}

function generateRecordId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function buildAccountSummary(phoneId: string, data: Record<string, unknown>): AccountSummary {
  const uid = (typeof data.uid === 'string' && data.uid) || derivePlayerUid(phoneId);
  const memberName =
    (typeof data.memberName === 'string' && data.memberName) || deriveMemberName(phoneId);
  const agencyInviteCode =
    (typeof data.agencyInviteCode === 'string' && data.agencyInviteCode) ||
    deriveAgencyInviteCode(uid);

  const balance = typeof data.balance === 'number' && Number.isFinite(data.balance) ? round2(data.balance) : 0;
  const requiredBet =
    typeof data.requiredBet === 'number' && Number.isFinite(data.requiredBet)
      ? round2(Math.max(0, data.requiredBet))
      : 0;
  const withdrawableBalance = requiredBet <= 0 ? balance : 0;

  const vipLevel =
    typeof data.vipLevel === 'number' && Number.isFinite(data.vipLevel)
      ? Math.max(0, Math.min(10, Math.floor(data.vipLevel)))
      : 0;
  const vipExp =
    typeof data.vipExp === 'number' && Number.isFinite(data.vipExp)
      ? Math.max(0, Math.floor(data.vipExp))
      : 0;

  const todayKey = getIstDateKey();
  const dailyDate = typeof data.dailyWithdrawDate === 'string' ? data.dailyWithdrawDate : '';
  const usedToday =
    dailyDate === todayKey && typeof data.dailyWithdrawCount === 'number'
      ? data.dailyWithdrawCount
      : 0;
  const dailyRemainingWithdrawals = Math.max(0, WITHDRAW_LIMITS.DAILY_MAX_COUNT - usedToday);

  const claimedLevelRewards = Array.isArray(data.claimedLevelRewards)
    ? data.claimedLevelRewards.filter((x): x is number => typeof x === 'number')
    : [];
  const claimedMonthlyRewardMonth =
    typeof data.claimedMonthlyRewardMonth === 'string' ? data.claimedMonthlyRewardMonth : '';

  const bankCard =
    data.bankCard && typeof data.bankCard === 'object' ? (data.bankCard as BankCardBinding) : null;
  const upiAccount =
    data.upiAccount && typeof data.upiAccount === 'object' ? (data.upiAccount as UpiBinding) : null;

  const validAvatarIds = new Set(AVATAR_OPTIONS.map((a) => a.id));
  const fallbackAvatarIndex =
    Math.abs(
      phoneId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % AVATAR_OPTIONS.length;
  const fallbackAvatarId = AVATAR_OPTIONS[fallbackAvatarIndex]?.id || 'avatar_1';
  const avatarId =
    typeof data.avatarId === 'string' && validAvatarIds.has(data.avatarId)
      ? data.avatarId
      : fallbackAvatarId;
  const language: AppLanguage = data.language === 'hi' ? 'hi' : 'en';

  return {
    phone: phoneId,
    countryCode: typeof data.countryCode === 'string' ? data.countryCode : '+91',
    uid,
    memberName,
    avatarId,
    language,
    agencyInviteCode,
    balance,
    requiredBet,
    withdrawableBalance,
    vipLevel,
    vipExp,
    daysUntilPayout: getDaysUntilFirstOfNextMonth(getIstNow()),
    claimedLevelRewards,
    claimedMonthlyRewardMonth,
    dailyRemainingWithdrawals,
    bankCard,
    upiAccount,
    lastLogin: formatTimestampValue(data.updatedAt),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers, dotfile/config protection & API no-store cache control
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    const lowerPath = req.path.toLowerCase();
    if (
      lowerPath.startsWith('/.env') ||
      lowerPath.startsWith('/.git') ||
      lowerPath === '/server.ts' ||
      lowerPath.startsWith('/server/') ||
      lowerPath === '/security_spec.md' ||
      lowerPath === '/walkthrough.md' ||
      lowerPath.startsWith('/uploads/')
    ) {
      res.status(404).end();
      return;
    }
    if (lowerPath.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // =========================================================================
  // CUSTOMER SERVICE FILE UPLOADS (Images, PDFs <= 50MB, Videos <= 50MB)
  // Authenticated-only with magic-byte validation, path confinement & ownership checks.
  // =========================================================================
  const supportUploadsDir = path.resolve(__dirname, 'uploads', 'support');
  fs.mkdirSync(supportUploadsDir, { recursive: true });

  const SUPPORT_MIME_MAP: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.mkv': 'video/x-matroska',
    '.wmv': 'video/x-ms-wmv',
  };

  const ALLOWED_EXTENSIONS_BY_KIND: Record<string, string[]> = {
    photo: ['.jpg', '.jpeg', '.png', '.webp'],
    pdf: ['.pdf'],
    video: ['.mp4', '.mov', '.avi', '.mkv', '.wmv'],
  };

  app.post(
    '/api/support/upload',
    rateLimit('support-upload', 20, 60_000),
    express.raw({ limit: '52mb', type: '*/*' }),
    async (req, res) => {
      try {
        const authPhone = await getOptionalAuthPhone(req);
        if (!authPhone) {
          res.status(401).json({ error: 'Please sign in to upload support attachments' });
          return;
        }

        const bodyBuf = req.body as Buffer;
        if (!Buffer.isBuffer(bodyBuf) || bodyBuf.length === 0) {
          res.status(400).json({ error: 'Uploaded file is empty' });
          return;
        }
        const maxBytes = 50 * 1024 * 1024; // 50MB
        if (bodyBuf.length > maxBytes) {
          res.status(413).json({ error: 'File size cannot exceed 50MB' });
          return;
        }

        const kind = String(req.headers['x-file-kind'] || 'photo').toLowerCase();
        const allowedExts = ALLOWED_EXTENSIONS_BY_KIND[kind] || ALLOWED_EXTENSIONS_BY_KIND.photo;

        let rawName = 'upload';
        try {
          rawName = decodeURIComponent(String(req.headers['x-file-name'] || 'upload'));
        } catch {
          rawName = String(req.headers['x-file-name'] || 'upload');
        }
        const safeBase = path.basename(rawName).replace(/[^a-zA-Z0-9._\- ]/g, '').slice(0, 80) || 'file';
        let ext = path.extname(safeBase).toLowerCase();

        if (!ext) {
          if (kind === 'pdf') ext = '.pdf';
          else if (kind === 'video') ext = '.mp4';
          else ext = '.jpg';
        }

        if (!allowedExts.includes(ext)) {
          const msg =
            kind === 'pdf'
              ? 'Only PDF files are supported'
              : kind === 'video'
              ? 'Only MP4/MOV/AVI/MKV/WMV formats are supported'
              : 'Only JPG/PNG/WEBP image files are supported';
          res.status(400).json({ error: msg });
          return;
        }

        if (!validateUploadMagicBytes(bodyBuf, ext)) {
          res.status(400).json({ error: 'Uploaded file signature does not match the allowed format' });
          return;
        }

        const safeFileName = `sup_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
        const destPath = path.resolve(supportUploadsDir, safeFileName);
        if (!destPath.startsWith(supportUploadsDir + path.sep)) {
          res.status(400).json({ error: 'Invalid upload destination' });
          return;
        }
        fs.writeFileSync(destPath, bodyBuf);

        await setDoc(doc(db, 'support_uploads', safeFileName), {
          filename: safeFileName,
          ownerPhone: authPhone,
          kind,
          size: bodyBuf.length,
          createdAt: serverTimestamp(),
        });

        res.status(201).json({
          url: `/api/support/uploads/${safeFileName}`,
          fileName: safeBase,
          size: bodyBuf.length,
          kind,
        });
      } catch (err) {
        console.error('Support upload error:', err);
        res.status(500).json({ error: 'Failed to upload file. Please try again.' });
      }
    }
  );

  app.get('/api/support/uploads/:filename', async (req, res) => {
    try {
      const authPhone = await getOptionalAuthPhone(req);
      if (!authPhone) {
        res.status(401).json({ error: 'Authentication required to view attachment' });
        return;
      }

      const filename = String(req.params.filename || '');
      if (!/^sup_[0-9]+_[a-f0-9]{12}\.(jpg|jpeg|png|webp|pdf|mp4|mov|avi|mkv|wmv)$/.test(filename)) {
        res.status(400).json({ error: 'Invalid file name' });
        return;
      }

      const metaSnap = await getDoc(doc(db, 'support_uploads', filename));
      if (!metaSnap.exists()) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      const meta = metaSnap.data() as Record<string, unknown>;
      const ownerPhone = typeof meta.ownerPhone === 'string' ? meta.ownerPhone : '';
      if (!ownerPhone || ownerPhone !== authPhone) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const filePath = path.resolve(supportUploadsDir, filename);
      if (!filePath.startsWith(supportUploadsDir + path.sep) || !fs.existsSync(filePath)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      const ext = path.extname(filename).toLowerCase();
      res.setHeader('Content-Type', SUPPORT_MIME_MAP[ext] || 'application/octet-stream');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(filePath);
    } catch (err) {
      console.error('Support file read error:', err);
      res.status(500).json({ error: 'Unable to read attachment' });
    }
  });

  app.use(
    '/api/support/ai-chat',
    express.json({ limit: '6mb' }),
    createAiSupportRouter({
      getOptionalAuthPhone,
      rateLimit,
    })
  );

  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  function normalizeAuthPhone(rawInput: string, countryCode = '+91'): string {
    const digits = rawInput.replace(/\D/g, '');
    if (countryCode === '+91') {
      // Strip leading 0 on 11-digit Indian numbers (e.g. 09876543210 -> 9876543210)
      if (digits.length === 11 && digits.startsWith('0')) {
        return digits.slice(1);
      }
      // Strip redundant 91 country prefix on 12-digit numbers (e.g. 919876543210 -> 9876543210)
      if (digits.length === 12 && digits.startsWith('91')) {
        return digits.slice(2);
      }
    }
    return digits;
  }

  // =========================================================================
  // AUTH ROUTES (Server-verified login & registration with signed tokens)
  // =========================================================================
  app.post('/api/auth/login', rateLimit('auth-login', 20, 60_000), async (req, res) => {
    try {
      const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const rawCountry = typeof req.body?.countryCode === 'string' ? req.body.countryCode : '+91';
      const rawDigits = rawPhone.replace(/\D/g, '');
      let phone = normalizeAuthPhone(rawPhone, rawCountry);

      if (!/^[0-9]{5,20}$/.test(phone)) {
        res.status(400).json({ error: 'Please enter a valid phone number' });
        return;
      }
      if (!rawPassword.trim()) {
        res.status(400).json({ error: 'Please enter your password' });
        return;
      }

      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      if (checkUserLoginLockout(ip, phone)) {
        res.status(429).json({ error: 'Too many failed login attempts. Please try again in 15 minutes.' });
        return;
      }

      let accountRef = doc(db, 'accounts', phone);
      let snap = await getDoc(accountRef);
      // Fallback lookup if an older account was saved with raw unstripped prefix
      if (!snap.exists() && rawDigits && rawDigits !== phone && /^[0-9]{5,20}$/.test(rawDigits)) {
        const altRef = doc(db, 'accounts', rawDigits);
        const altSnap = await getDoc(altRef);
        if (altSnap.exists()) {
          phone = rawDigits;
          accountRef = altRef;
          snap = altSnap;
        }
      }
      if (!snap.exists()) {
        recordUserLoginFailure(ip, phone);
        res.status(404).json({ error: "Account doesn't exist" });
        return;
      }

      const data = snap.data() as Record<string, unknown>;
      if (data.isLocked === true) {
        const reason = typeof data.lockedReason === 'string' ? data.lockedReason : '';
        lockedPhonesCache.set(phone, { locked: true, reason });
        res.status(403).json({
          error: reason
            ? `Account locked: ${reason}`
            : 'Your account has been locked by administrator. Contact Customer Service.',
        });
        return;
      }

      const passCheck = verifyUserPassword(rawPassword, data.passwordHash);
      if (!passCheck.valid) {
        recordUserLoginFailure(ip, phone);
        res.status(401).json({ error: 'Invalid password for the login' });
        return;
      }

      clearUserLoginFailures(ip, phone);

      const resolvedUid = (typeof data.uid === 'string' && data.uid) || derivePlayerUid(phone);
      const resolvedMember =
        (typeof data.memberName === 'string' && data.memberName) || deriveMemberName(phone);
      const resolvedAgency =
        (typeof data.agencyInviteCode === 'string' && data.agencyInviteCode) ||
        deriveAgencyInviteCode(resolvedUid);
      const prevLoginCount = typeof data.loginCount === 'number' ? data.loginCount : 0;

      const validLoginAvatarIds = new Set(AVATAR_OPTIONS.map((a) => a.id));
      const hasValidAvatar =
        typeof data.avatarId === 'string' && validLoginAvatarIds.has(data.avatarId);
      const assignedLoginAvatar = hasValidAvatar
        ? (data.avatarId as string)
        : AVATAR_OPTIONS[crypto.randomInt(0, AVATAR_OPTIONS.length)]?.id || 'avatar_1';

      // Update last-login metadata, transparently upgrade legacy SHA-256 hash to scrypt, & preserve balance
      await updateDoc(accountRef, {
        uid: resolvedUid,
        memberName: resolvedMember,
        agencyInviteCode: resolvedAgency,
        ...(hasValidAvatar ? {} : { avatarId: assignedLoginAvatar }),
        lastLoginAt: serverTimestamp(),
        lastLoginDateKey: getIstDateKey(),
        lastLoginIp: ip,
        loginCount: prevLoginCount + 1,
        ...(passCheck.needsUpgrade ? { passwordHash: hashPasswordScrypt(rawPassword) } : {}),
        updatedAt: serverTimestamp(),
      });

      lockedPhonesCache.set(phone, { locked: false, reason: '' });

      // Login IP, timestamp & loginCount are already stored directly on the account row
      // (skipping redundant admin_login_logs inserts to prevent unnecessary DB growth).

      // Ensure unique agency invitation code is indexed for referral lookups
      if (/^[0-9]{8,20}$/.test(resolvedAgency)) {
        try {
          const codeRef = doc(db, 'invite_codes', resolvedAgency);
          const codeSnap = await getDoc(codeRef);
          if (!codeSnap.exists()) {
            await setDoc(codeRef, {
              code: resolvedAgency,
              ownerPhone: phone,
              ownerUid: resolvedUid,
              createdAt: serverTimestamp(),
            });
          }
        } catch (idxErr) {
          console.warn('Invite code backfill skipped:', idxErr);
        }
      }

      // Ensure dedicated Invite Wheel referral code is indexed separately from Promotion
      const resolvedWheelCode = deriveWheelInviteCode(resolvedUid);
      if (/^W[0-9]{6,12}$/.test(resolvedWheelCode)) {
        try {
          const wheelCodeRef = doc(db, 'wheel_invite_codes', resolvedWheelCode);
          const wheelCodeSnap = await getDoc(wheelCodeRef);
          if (!wheelCodeSnap.exists()) {
            await setDoc(wheelCodeRef, {
              code: resolvedWheelCode,
              ownerPhone: phone,
              ownerUid: resolvedUid,
              createdAt: serverTimestamp(),
            });
          }
        } catch (wheelIdxErr) {
          console.warn('Wheel invite code backfill skipped:', wheelIdxErr);
        }
      }

      const refreshedSnap = await getDoc(accountRef);
      const summary = buildAccountSummary(
        phone,
        (refreshedSnap.data() as Record<string, unknown>) || data
      );
      const token = await createSessionToken(phone, {
        uid: resolvedUid,
        memberName: resolvedMember,
        ip,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      setSessionCookie(res, token, req);

      res.json({ token, account: summary });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/register', rateLimit('auth-register', 15, 60_000), async (req, res) => {
    try {
      const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const rawCountry = typeof req.body?.countryCode === 'string' ? req.body.countryCode : '+91';
      const rawInvite = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode : '';
      const rawWheelInvite =
        typeof req.body?.wheelInviteCode === 'string' ? req.body.wheelInviteCode : '';

      const countryCode = /^\+[0-9]{1,5}$/.test(rawCountry) ? rawCountry : '+91';
      const phone = normalizeAuthPhone(rawPhone, countryCode);
      const inviteCode = rawInvite.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      const wheelInviteCode = rawWheelInvite
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 16);

      if (!/^[0-9]{5,20}$/.test(phone)) {
        res.status(400).json({ error: 'Please enter a valid phone number' });
        return;
      }
      if (rawPassword.trim().length < 4) {
        res.status(400).json({ error: 'Please set a valid password (min 4 characters)' });
        return;
      }

      const accountRef = doc(db, 'accounts', phone);
      const existingSnap = await getDoc(accountRef);
      if (existingSnap.exists()) {
        res.status(409).json({ error: 'Already Account exists' });
        return;
      }

      const passwordHash = hashPasswordScrypt(rawPassword);
      const newUid = createRandomUid();
      const newMemberName = deriveMemberName(phone + newUid);
      const newAgencyCode = deriveAgencyInviteCode(newUid);
      const newWheelCode = deriveWheelInviteCode(newUid);

      // Resolve direct referrer from /invite_codes/{inviteCode} if Promotion code provided
      let referrerPhone = '';
      if (/^[0-9]{8,20}$/.test(inviteCode)) {
        try {
          const invCodeSnap = await getDoc(doc(db, 'invite_codes', inviteCode));
          if (invCodeSnap.exists()) {
            const invData = invCodeSnap.data() as Record<string, unknown>;
            const ownerPhone = typeof invData.ownerPhone === 'string' ? invData.ownerPhone : '';
            if (ownerPhone && ownerPhone !== phone && /^[0-9]{5,20}$/.test(ownerPhone)) {
              referrerPhone = ownerPhone;
            }
          }
        } catch (refLookupErr) {
          console.warn('Referrer lookup skipped:', refLookupErr);
        }
      }

      // Resolve dedicated Invite Wheel referrer ONLY when registered via Invite Wheel link (NOT Promotion link)
      let wheelReferrerPhone = '';
      const candidateWheelCode = /^W[0-9]{6,12}$/.test(wheelInviteCode)
        ? wheelInviteCode
        : /^W[0-9]{6,12}$/.test(inviteCode.toUpperCase())
        ? inviteCode.toUpperCase()
        : '';
      if (candidateWheelCode) {
        try {
          const wheelSnap = await getDoc(doc(db, 'wheel_invite_codes', candidateWheelCode));
          if (wheelSnap.exists()) {
            const wd = wheelSnap.data() as Record<string, unknown>;
            const ownerPhone = typeof wd.ownerPhone === 'string' ? wd.ownerPhone : '';
            if (ownerPhone && ownerPhone !== phone && /^[0-9]{5,20}$/.test(ownerPhone)) {
              wheelReferrerPhone = ownerPhone;
            }
          }
        } catch (wheelRefErr) {
          console.warn('Wheel referrer lookup skipped:', wheelRefErr);
        }
      }

      // Spin / Invite Wheel referrals ALSO count as direct Promotion / Agency subordinates
      // so the inviter earns BOTH Invite Wheel rewards AND Subordinate Data / Commission Details rewards.
      // Normal Promotion / Invitation links ONLY set referrerPhone (never wheelReferrerPhone).
      if (!referrerPhone && wheelReferrerPhone) {
        referrerPhone = wheelReferrerPhone;
      }

      await setDoc(accountRef, {
        phone,
        countryCode,
        passwordHash,
        inviteCode,
        uid: newUid,
        memberName: newMemberName,
        avatarId: AVATAR_OPTIONS[crypto.randomInt(0, AVATAR_OPTIONS.length)]?.id || 'avatar_1',
        language: 'en',
        balance: 0,
        requiredBet: 0,
        agencyInviteCode: newAgencyCode,
        referrerPhone,
        wheelReferrerPhone,
        claimedInvitationTiers: [],
        vipLevel: 0,
        vipExp: 0,
        vipMaintenanceExp: 0,
        vipLastPromotionDate: '',
        vipLastLevelChangeIso: '',
        claimedLevelRewards: [],
        claimedMonthlyRewardMonth: '',
        dailyWithdrawCount: 0,
        dailyWithdrawDate: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Index new user's unique Promotion invitation code
      if (/^[0-9]{8,20}$/.test(newAgencyCode)) {
        try {
          await setDoc(doc(db, 'invite_codes', newAgencyCode), {
            code: newAgencyCode,
            ownerPhone: phone,
            ownerUid: newUid,
            createdAt: serverTimestamp(),
          });
        } catch (idxErr) {
          console.warn('New invite code index write skipped:', idxErr);
        }
      }

      // Index new user's dedicated Invite Wheel referral code
      if (/^W[0-9]{6,12}$/.test(newWheelCode)) {
        try {
          await setDoc(doc(db, 'wheel_invite_codes', newWheelCode), {
            code: newWheelCode,
            ownerPhone: phone,
            ownerUid: newUid,
            createdAt: serverTimestamp(),
          });
        } catch (wIdxErr) {
          console.warn('New wheel invite code index write skipped:', wIdxErr);
        }
      }

      // Register dedicated Invite Wheel referral under the inviter's active cycle
      if (wheelReferrerPhone) {
        try {
          const inviterSnap = await getDoc(doc(db, 'accounts', wheelReferrerPhone));
          if (inviterSnap.exists()) {
            const invData = inviterSnap.data() as Record<string, unknown>;
            const activeCycleId =
              typeof invData.wheelCycleId === 'string' && invData.wheelCycleId.length >= 4
                ? invData.wheelCycleId
                : 'cyc_initial';
            await setDoc(doc(db, 'accounts', wheelReferrerPhone, 'wheel_referrals', newUid), {
              inviterPhone: wheelReferrerPhone,
              subUid: newUid,
              subPhone: phone,
              subMemberName: newMemberName,
              cycleId: activeCycleId,
              depositTotal: 0,
              betTotal: 0,
              qualified: false,
              spinAwarded: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (wheelSubErr) {
          console.warn('Wheel referral record write skipped:', wheelSubErr);
        }
      }

      // Register this new user across up to 6 upline levels (Level 1 = Direct, Levels 2-6 = Team)
      if (referrerPhone) {
        const maskedSubPhone =
          phone.length >= 6
            ? `${phone.slice(0, 2)}****${phone.slice(-4)}`
            : `${phone.slice(0, 1)}***${phone.slice(-1)}`;
        const todayIstKey = getIstDateKey();
        const visited = new Set<string>([phone]);
        let currentUpline = referrerPhone;

        for (let level = 1; level <= 6 && currentUpline; level++) {
          if (visited.has(currentUpline)) break;
          visited.add(currentUpline);
          try {
            const uplineSnap = await getDoc(doc(db, 'accounts', currentUpline));
            if (!uplineSnap.exists()) break;
            await setDoc(doc(db, 'accounts', currentUpline, 'subordinates', newUid), {
              inviterPhone: currentUpline,
              subUid: newUid,
              subPhoneMasked: maskedSubPhone,
              subMemberName: newMemberName,
              level,
              registeredDateKey: todayIstKey,
              depositCount: 0,
              depositAmount: 0,
              firstDepositAmount: 0,
              firstDepositDateKey: '',
              totalBet: 0,
              commissionEarned: 0,
              lastActivityDateKey: todayIstKey,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            const uplineData = uplineSnap.data() as Record<string, unknown>;
            const nextUpline =
              typeof uplineData.referrerPhone === 'string' && /^[0-9]{5,20}$/.test(uplineData.referrerPhone)
                ? uplineData.referrerPhone
                : typeof uplineData.wheelReferrerPhone === 'string' &&
                    /^[0-9]{5,20}$/.test(uplineData.wheelReferrerPhone)
                  ? uplineData.wheelReferrerPhone
                  : '';
            currentUpline = nextUpline;
          } catch (subErr) {
            console.warn(`Subordinate record write skipped at level ${level}:`, subErr);
            break;
          }
        }
      }

      const refreshedSnap = await getDoc(accountRef);
      const summary = buildAccountSummary(
        phone,
        (refreshedSnap.data() as Record<string, unknown>) || {}
      );
      const regIp = req.ip || req.socket.remoteAddress || 'unknown';
      lockedPhonesCache.set(phone, { locked: false, reason: '' });
      // Registration metadata is already persisted on the account record (no redundant login log row).

      const token = await createSessionToken(phone, {
        uid: newUid,
        memberName: newMemberName,
        ip: regIp,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      setSessionCookie(res, token, req);

      res.status(201).json({ token, account: summary });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const candidates = extractRawPlayerTokenCandidates(req);
    let phone: string | null = null;
    try {
      phone = await getOptionalAuthPhone(req);
    } catch {
      // ignore transient DB error during logout
    }
    for (const candidate of candidates) {
      await revokeSessionToken(candidate.token);
    }
    if (phone) {
      invalidateCachedSessionsForPhone(phone);
    }
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // =========================================================================
  // ACCOUNT SUMMARY & VIP MAINTENANCE CHECK
  // =========================================================================
  app.get('/api/account/summary', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const verifiedToken = req.authToken || extractRawPlayerToken(req).token;
      if (verifiedToken) {
        setSessionCookie(res, verifiedToken, req);
      }
      await finalizeReadyWheelCashouts(phone);
      const accountRef = doc(db, 'accounts', phone);
      const snap = await getDoc(accountRef);
      if (!snap.exists()) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }

      const data = snap.data() as Record<string, unknown>;
      // Evaluate 30-day VIP maintenance & daily promotion automatically
      const currentLevel = typeof data.vipLevel === 'number' ? data.vipLevel : 0;
      const currentExp = typeof data.vipExp === 'number' ? data.vipExp : 0;
      const maintExp = typeof data.vipMaintenanceExp === 'number' ? data.vipMaintenanceExp : 0;
      const lastChangeIso =
        typeof data.vipLastLevelChangeIso === 'string' && data.vipLastLevelChangeIso
          ? data.vipLastLevelChangeIso
          : null;
      const lastPromoDate =
        typeof data.vipLastPromotionDate === 'string' && data.vipLastPromotionDate
          ? data.vipLastPromotionDate
          : null;

      const maintEval = evaluateVipMaintenance({
        currentLevel,
        totalExp: currentExp,
        maintenanceExpEarned: maintExp,
        lastLevelChangeIso: lastChangeIso,
      });

      const todayKey = getIstDateKey();
      const promoEval = evaluateVipPromotion({
        currentLevel: maintEval.adjustedLevel,
        totalExp: maintEval.adjustedExp,
        lastPromotionDate: lastPromoDate,
        todayDateKey: todayKey,
      });

      if (maintEval.resetCycle || promoEval.promoted) {
        await updateDoc(accountRef, {
          vipLevel: promoEval.nextLevel,
          vipExp: maintEval.adjustedExp,
          vipMaintenanceExp: maintEval.resetCycle || promoEval.promoted ? 0 : maintExp,
          vipLastPromotionDate: promoEval.newPromotionDate || '',
          vipLastLevelChangeIso:
            promoEval.promoted || maintEval.resetCycle
              ? new Date().toISOString()
              : lastChangeIso || '',
          updatedAt: serverTimestamp(),
        });

        const updatedSnap = await getDoc(accountRef);
        res.json({
          account: buildAccountSummary(
            phone,
            (updatedSnap.data() as Record<string, unknown>) || data
          ),
        });
        return;
      }

      res.json({ account: buildAccountSummary(phone, data) });
    } catch (err) {
      console.error('Account summary error:', err);
      res.status(500).json({ error: 'Failed to load account summary' });
    }
  });

  // =========================================================================
  // SETTINGS CENTER: PROFILE (NICKNAME / AVATAR / LANGUAGE) & CHANGE PASSWORD
  // =========================================================================
  app.patch(
    '/api/account/profile',
    requireAuth,
    rateLimit('update-profile', 20, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const updates: Record<string, unknown> = {};

        if (req.body?.memberName !== undefined) {
          const cleanName = String(req.body.memberName || '').trim();
          if (cleanName.length < 3 || cleanName.length > 24 || !/^[a-zA-Z0-9_\- ]+$/.test(cleanName)) {
            res.status(400).json({
              error: 'Nickname must be 3-24 characters (letters, numbers, spaces, _ or -)',
            });
            return;
          }
          updates.memberName = cleanName;
        }

        if (req.body?.avatarId !== undefined) {
          const cleanAvatar = String(req.body.avatarId || '').trim();
          const validAvatarSet = new Set(AVATAR_OPTIONS.map((a) => a.id));
          if (!validAvatarSet.has(cleanAvatar)) {
            res.status(400).json({ error: 'Invalid avatar selection' });
            return;
          }
          updates.avatarId = cleanAvatar;
        }

        if (req.body?.language !== undefined) {
          const lang = String(req.body.language || '').trim();
          if (lang !== 'en' && lang !== 'hi') {
            res.status(400).json({ error: 'Unsupported language selection' });
            return;
          }
          updates.language = lang;
        }

        if (Object.keys(updates).length === 0) {
          res.status(400).json({ error: 'No profile changes provided' });
          return;
        }

        const accountRef = doc(db, 'accounts', phone);
        await updateDoc(accountRef, {
          ...updates,
          updatedAt: serverTimestamp(),
        });

        const updatedSnap = await getDoc(accountRef);
        res.json({
          message: 'Profile updated successfully',
          account: buildAccountSummary(
            phone,
            (updatedSnap.data() as Record<string, unknown>) || {}
          ),
        });
      } catch (err) {
        console.error('Profile update error:', err);
        res.status(500).json({ error: 'Failed to update profile' });
      }
    }
  );

  app.post(
    '/api/account/change-password',
    requireAuth,
    rateLimit('change-password', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const oldPassword = typeof req.body?.oldPassword === 'string' ? req.body.oldPassword : '';
        const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
        const confirmPassword =
          typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

        if (!oldPassword.trim()) {
          res.status(400).json({ error: 'Please enter your current login password' });
          return;
        }
        if (newPassword.trim().length < 4) {
          res.status(400).json({ error: 'New password must be at least 4 characters' });
          return;
        }
        if (newPassword !== confirmPassword) {
          res.status(400).json({ error: 'New password and confirm password do not match' });
          return;
        }

        const accountRef = doc(db, 'accounts', phone);
        const snap = await getDoc(accountRef);
        if (!snap.exists()) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const oldCheck = verifyUserPassword(oldPassword, data.passwordHash);
        if (!oldCheck.valid) {
          res.status(401).json({ error: 'Old login password is incorrect' });
          return;
        }

        if (newPassword === oldPassword) {
          res.status(400).json({ error: 'New password must be different from old password' });
          return;
        }

        const newHash = hashPasswordScrypt(newPassword);

        await updateDoc(accountRef, {
          passwordHash: newHash,
          updatedAt: serverTimestamp(),
        });

        res.json({ message: 'Login password changed successfully' });
      } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: 'Failed to change login password' });
      }
    }
  );

  // =========================================================================
  // FEEDBACK (15-200 chars -> Stored in /feedbacks for future Admin Panel)
  // =========================================================================
  app.post(
    '/api/feedback',
    requireAuth,
    rateLimit('submit-feedback', 8, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const message = String(req.body?.message || '').trim();

        if (message.length < 15 || message.length > 200) {
          res.status(400).json({ error: 'Feedback must be between 15 and 200 characters' });
          return;
        }

        const accountRef = doc(db, 'accounts', phone);
        const acctSnap = await getDoc(accountRef);
        if (!acctSnap.exists()) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }

        const acctData = acctSnap.data() as Record<string, unknown>;
        const uid = (typeof acctData.uid === 'string' && acctData.uid) || derivePlayerUid(phone);
        const memberName =
          (typeof acctData.memberName === 'string' && acctData.memberName) ||
          deriveMemberName(phone);

        const feedbackId = generateRecordId('fb');
        const feedbackRef = doc(db, 'feedbacks', feedbackId);
        await setDoc(feedbackRef, {
          id: feedbackId,
          phone,
          uid,
          memberName,
          message,
          status: 'unread',
          createdAt: serverTimestamp(),
        });

        const createdSnap = await getDoc(feedbackRef);
        const createdData = (createdSnap.data() as Record<string, unknown>) || {};

        const feedback: FeedbackRecord = {
          id: feedbackId,
          phone,
          uid,
          memberName,
          message,
          status: 'unread',
          createdAt: formatTimestampValue(createdData.createdAt),
        };

        res.status(201).json({
          message: 'Thank you for feedback.',
          feedback,
        });
      } catch (err) {
        console.error('Submit feedback error:', err);
        res.status(500).json({ error: 'Failed to submit feedback. Please try again.' });
      }
    }
  );

  // =========================================================================
  // NOTIFICATIONS (Strictly today's IST notifications only)
  // =========================================================================
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const todayKey = getIstDateKey();

      const q = query(
        collection(db, 'accounts', phone, 'notifications'),
        where('phone', '==', phone),
        limit(50)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      const notifications: NotificationRecord[] = sortedDocs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            title: String(data.title || 'Notification'),
            body: String(data.body || ''),
            dateKey: String(data.dateKey || ''),
            read: Boolean(data.read),
            createdAt: formatTimestampValue(data.createdAt),
          };
        })
        .filter((n) => n.dateKey === todayKey || n.createdAt.startsWith(todayKey));

      res.json({ notifications, todayDate: todayKey });
    } catch (err) {
      console.error('List notifications error:', err);
      res.status(500).json({ error: 'Failed to load notifications' });
    }
  });

  // =========================================================================
  // GAME HISTORY (Real Bets from Firestore — zero fake records)
  // =========================================================================
  app.get('/api/bets', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const tabFilter = typeof req.query.tab === 'string' ? req.query.tab : '';
      const gameFilter = typeof req.query.game === 'string' ? req.query.game : '';
      const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';

      const q = query(
        collection(db, 'accounts', phone, 'bets'),
        where('phone', '==', phone),
        limit(200)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      let bets: GameBetRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          category: (data.category as GameStatsCategoryKey) || 'lottery',
          betTab: (data.betTab as BetHistoryTabKey) || 'Lottery',
          gameName: String(data.gameName || 'Win Go'),
          period: String(data.period || ''),
          betAmount: typeof data.betAmount === 'number' ? round2(data.betAmount) : 0,
          payoutAmount: typeof data.payoutAmount === 'number' ? round2(data.payoutAmount) : 0,
          netProfit: typeof data.netProfit === 'number' ? round2(data.netProfit) : 0,
          status: (data.status as GameBetRecord['status']) || 'Loss',
          dateKey: String(data.dateKey || ''),
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      if (tabFilter && tabFilter !== 'All') {
        bets = bets.filter((b) => b.betTab === tabFilter);
      }
      if (gameFilter && gameFilter !== 'All') {
        bets = bets.filter((b) => b.gameName.toLowerCase().includes(gameFilter.toLowerCase()));
      }
      if (dateFilter) {
        bets = bets.filter((b) => b.dateKey === dateFilter || b.createdAt.startsWith(dateFilter));
      }

      res.json({ bets });
    } catch (err) {
      console.error('List bets error:', err);
      res.status(500).json({ error: 'Failed to load game history' });
    }
  });

  // =========================================================================
  // GAME STATISTICS (Real Aggregates computed from /accounts/{phone}/bets)
  // =========================================================================
  app.get('/api/game-statistics', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const rawRange = typeof req.query.range === 'string' ? req.query.range : 'today';
      const range: GameStatsRange =
        rawRange === 'yesterday' || rawRange === 'week' || rawRange === 'month'
          ? rawRange
          : 'today';

      const istNow = getIstNow();
      const todayKey = getIstDateKey(istNow);
      const yesterdayDate = new Date(istNow.getTime() - 24 * 60 * 60 * 1000);
      const yesterdayKey = getIstDateKey(yesterdayDate);

      // Monday of current IST week
      const dayOfWeek = istNow.getDay(); // 0=Sun
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const mondayDate = new Date(istNow.getTime() - diffToMonday * 24 * 60 * 60 * 1000);
      const weekStartKey = getIstDateKey(mondayDate);
      const monthPrefix = getIstMonthKey(istNow);

      const q = query(
        collection(db, 'accounts', phone, 'bets'),
        where('phone', '==', phone),
        limit(500)
      );
      const snap = await getDocs(q);

      const buckets = new Map<GameStatsCategoryKey, GameCategoryStats>();
      for (const cat of GAME_STATS_CATEGORIES) {
        buckets.set(cat.key, {
          category: cat.key,
          totalBet: 0,
          betCount: 0,
          winningAmount: 0,
        });
      }

      let grandTotalBet = 0;

      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const dateKey =
          typeof data.dateKey === 'string' && data.dateKey.length === 10
            ? data.dateKey
            : formatTimestampValue(data.createdAt).slice(0, 10);

        let inRange = false;
        if (range === 'today') {
          inRange = dateKey === todayKey;
        } else if (range === 'yesterday') {
          inRange = dateKey === yesterdayKey;
        } else if (range === 'week') {
          inRange = dateKey >= weekStartKey && dateKey <= todayKey;
        } else {
          inRange = dateKey.startsWith(monthPrefix);
        }

        if (!inRange) continue;

        const catKey = (data.category as GameStatsCategoryKey) || 'lottery';
        const bucket = buckets.get(catKey);
        if (!bucket) continue;

        const betAmt = typeof data.betAmount === 'number' && Number.isFinite(data.betAmount) ? data.betAmount : 0;
        const winAmt =
          typeof data.payoutAmount === 'number' && Number.isFinite(data.payoutAmount)
            ? data.payoutAmount
            : 0;

        bucket.totalBet = round2(bucket.totalBet + betAmt);
        bucket.betCount += 1;
        bucket.winningAmount = round2(bucket.winningAmount + winAmt);
        grandTotalBet = round2(grandTotalBet + betAmt);
      }

      res.json({
        range,
        totalBet: grandTotalBet,
        categories: GAME_STATS_CATEGORIES.map((c) => buckets.get(c.key)!),
      });
    } catch (err) {
      console.error('Game statistics error:', err);
      res.status(500).json({ error: 'Failed to load game statistics' });
    }
  });

  // =========================================================================
  // MY TOP-UP COUPONS / GIFT CARD HISTORY (Real Firestore records only)
  // =========================================================================
  app.get('/api/gift-coupons', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const q = query(
        collection(db, 'accounts', phone, 'gift_coupons'),
        where('phone', '==', phone),
        limit(100)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      const coupons: GiftCouponRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          code: String(data.code || ''),
          title: String(data.title || 'Gift Card'),
          amount: typeof data.amount === 'number' ? round2(data.amount) : 0,
          status: (data.status as GiftCouponRecord['status']) || 'Redeemed',
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      res.json({ coupons });
    } catch (err) {
      console.error('List gift coupons error:', err);
      res.status(500).json({ error: 'Failed to load gift card history' });
    }
  });

  // =========================================================================
  // GIFT CODE REDEMPTION & HISTORY (Cloud SQL atomic transaction + eligibility rules)
  // =========================================================================
  const MAX_DAILY_GIFT_CLAIMS = 3;

  app.get('/api/gift/history', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const now = new Date();
      const { startUtc, endUtc } = getIstDayBounds(now);
      const [rows, todayRows] = await Promise.all([
        pgDb
          .select()
          .from(giftCodeClaimsTable)
          .where(eq(giftCodeClaimsTable.phone, phone))
          .orderBy(desc(giftCodeClaimsTable.claimedAt))
          .limit(50),
        pgDb
          .select({ id: giftCodeClaimsTable.id })
          .from(giftCodeClaimsTable)
          .where(
            and(
              eq(giftCodeClaimsTable.phone, phone),
              gte(giftCodeClaimsTable.claimedAt, startUtc),
              lte(giftCodeClaimsTable.claimedAt, endUtc)
            )
          ),
      ]);

      res.json({
        dailyClaimsUsed: todayRows.length,
        dailyClaimsLimit: MAX_DAILY_GIFT_CLAIMS,
        history: rows.map((r) => ({
          id: r.id,
          code: r.code,
          status: 'Successfully received',
          date: formatExactDayAndTime(r.claimedAt),
          amount: `+₹${round2(r.amount).toFixed(2)}`,
          rawAmount: round2(r.amount),
        })),
      });
    } catch (err) {
      console.error('Gift history error:', err);
      res.status(500).json({ error: 'Failed to load gift redemption history' });
    }
  });

  app.post(
    '/api/gift/redeem',
    requireAuth,
    rateLimit('gift-redeem', 12, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const code = String(req.body?.code || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 32);

        if (code.length < 4) {
          res.status(400).json({ error: 'Please enter a valid gift code' });
          return;
        }

        // 1. Load gift code & user account
        const [giftRows, acctRows] = await Promise.all([
          pgDb.select().from(giftCodesTable).where(eq(giftCodesTable.code, code)).limit(1),
          pgDb.select().from(accountsTable).where(eq(accountsTable.phone, phone)).limit(1),
        ]);

        if (giftRows.length === 0) {
          res.status(404).json({ error: 'Invalid gift code' });
          return;
        }
        if (acctRows.length === 0) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }

        const gift = giftRows[0];
        const acct = acctRows[0];
        const acctData = (acct.data as Record<string, unknown>) || {};
        const now = new Date();

        if (!gift.isActive) {
          res.status(400).json({ error: 'This gift code is currently disabled' });
          return;
        }
        if (gift.expiresAt && gift.expiresAt.getTime() <= now.getTime()) {
          res.status(400).json({ error: 'This gift code has expired' });
          return;
        }
        if (gift.maxClaims !== null && gift.claimedCount >= gift.maxClaims) {
          res.status(409).json({ error: 'This gift code has reached its redemption limit' });
          return;
        }

        // Check duplicate claim by this user
        const priorClaims = await pgDb
          .select({ id: giftCodeClaimsTable.id })
          .from(giftCodeClaimsTable)
          .where(and(eq(giftCodeClaimsTable.code, code), eq(giftCodeClaimsTable.phone, phone)))
          .limit(1);
        if (priorClaims.length > 0) {
          res.status(409).json({ error: 'You have already redeemed this gift code' });
          return;
        }

        // Daily limit check: Maximum 3 gift codes per user per IST calendar day
        const { startUtc: todayStartUtc, endUtc: todayEndUtc } = getIstDayBounds(now);
        const todayClaimsBefore = await pgDb
          .select({ id: giftCodeClaimsTable.id })
          .from(giftCodeClaimsTable)
          .where(
            and(
              eq(giftCodeClaimsTable.phone, phone),
              gte(giftCodeClaimsTable.claimedAt, todayStartUtc),
              lte(giftCodeClaimsTable.claimedAt, todayEndUtc)
            )
          );
        if (todayClaimsBefore.length >= MAX_DAILY_GIFT_CLAIMS) {
          res.status(429).json({
            error: `Daily limit reached: You can claim up to ${MAX_DAILY_GIFT_CLAIMS} gift codes per day.`,
          });
          return;
        }

        // Mandatory Rule: User must have a bound bank card to claim any gift code
        const bankCardObj =
          acctData.bankCard && typeof acctData.bankCard === 'object'
            ? (acctData.bankCard as Record<string, unknown>)
            : null;
        const hasBoundBankCard = Boolean(
          bankCardObj &&
            ((typeof bankCardObj.maskedAccountNumber === 'string' &&
              bankCardObj.maskedAccountNumber.trim().length > 0) ||
              (typeof bankCardObj.accountNumber === 'string' &&
                bankCardObj.accountNumber.trim().length > 0) ||
              (typeof bankCardObj.ifsc === 'string' && bankCardObj.ifsc.trim().length > 0))
        );
        if (!hasBoundBankCard) {
          res.status(400).json({ error: 'To claim, please bind bank card' });
          return;
        }

        // Optional Rule A: Specific allowed phones or UIDs
        const allowedList = Array.isArray(gift.allowedPhones) ? gift.allowedPhones : [];
        if (allowedList.length > 0) {
          const userUid = acct.uid || (typeof acctData.uid === 'string' ? acctData.uid : '');
          const isAllowed = allowedList.includes(phone) || (Boolean(userUid) && allowedList.includes(userUid));
          if (!isAllowed) {
            res.status(403).json({ error: 'This gift code is restricted to selected accounts' });
            return;
          }
        }

        // Optional Rule B: Users registered under a specific referral link / upline code / upline phone / UID
        if (gift.uplineRefCode && gift.uplineRefCode.trim()) {
          const targetRef = gift.uplineRefCode.trim();
          const targetRefUpper = targetRef.toUpperCase();
          const userInviteCode =
            typeof acctData.inviteCode === 'string' ? acctData.inviteCode.trim() : '';

          let underEligibleUpline =
            userInviteCode.toUpperCase() === targetRefUpper;

          if (!underEligibleUpline) {
            // Resolve target upline owner phone (by agencyInviteCode, phone, uid, or wheel_invite_codes)
            const matchedOwners = await pgDb
              .select({ phone: accountsTable.phone })
              .from(accountsTable)
              .where(
                or(
                  eq(accountsTable.agencyInviteCode, targetRef),
                  eq(accountsTable.phone, targetRef),
                  eq(accountsTable.uid, targetRef)
                )
              )
              .limit(1);

            let targetOwnerPhone = matchedOwners[0]?.phone || '';
            if (!targetOwnerPhone && /^W[0-9]{6,12}$/i.test(targetRefUpper)) {
              const wheelSnap = await getDoc(doc(db, 'wheel_invite_codes', targetRefUpper));
              if (wheelSnap.exists()) {
                const wd = wheelSnap.data() as Record<string, unknown>;
                if (typeof wd.ownerPhone === 'string') targetOwnerPhone = wd.ownerPhone;
              }
            }

            if (targetOwnerPhone) {
              // Walk up user's inviter / referrer chain up to 6 levels (including wheelReferrerPhone)
              const visited = new Set<string>([phone]);
              const directCandidates = [
                acct.inviterPhone || '',
                typeof acctData.referrerPhone === 'string' ? acctData.referrerPhone : '',
                typeof acctData.wheelReferrerPhone === 'string' ? acctData.wheelReferrerPhone : '',
              ].filter((p) => p && !visited.has(p));

              const queue = [...directCandidates];
              let depth = 0;
              while (queue.length > 0 && depth < 12) {
                const curr = queue.shift()!;
                if (curr === targetOwnerPhone) {
                  underEligibleUpline = true;
                  break;
                }
                if (visited.has(curr)) continue;
                visited.add(curr);
                depth += 1;
                const upRows = await pgDb
                  .select({ inviterPhone: accountsTable.inviterPhone, data: accountsTable.data })
                  .from(accountsTable)
                  .where(eq(accountsTable.phone, curr))
                  .limit(1);
                if (upRows.length > 0) {
                  const upData = (upRows[0].data as Record<string, unknown>) || {};
                  const nextRef =
                    upRows[0].inviterPhone ||
                    (typeof upData.referrerPhone === 'string' ? upData.referrerPhone : '');
                  if (nextRef && !visited.has(nextRef)) {
                    queue.push(nextRef);
                  }
                }
              }
            }
          }

          if (!underEligibleUpline) {
            res.status(403).json({
              error: 'This gift code is only for users registered under the eligible referral link',
            });
            return;
          }
        }

        // Optional Rule C: Minimum VIP level
        if ((gift.minVipLevel || 0) > 0) {
          const userVip = typeof acct.vipLevel === 'number' ? acct.vipLevel : 0;
          if (userVip < gift.minVipLevel) {
            res.status(403).json({
              error: `Requires VIP ${gift.minVipLevel} or higher to claim this gift code`,
            });
            return;
          }
        }

        // Optional Rule D: Minimum completed deposit total
        if ((gift.minDepositRequired || 0) > 0) {
          const depRows = await pgDb
            .select({ amount: depositsTable.amount, status: depositsTable.status })
            .from(depositsTable)
            .where(eq(depositsTable.phone, phone));
          const completedSum = depRows
            .filter((d) => {
              const s = d.status.toLowerCase();
              return s === 'completed' || s === 'complete' || s === 'success';
            })
            .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
          if (completedSum < gift.minDepositRequired) {
            res.status(403).json({
              error: `Requires at least ₹${gift.minDepositRequired.toFixed(0)} completed recharge to claim`,
            });
            return;
          }
        }

        // Optional Rule E: New accounts only (registered within N days)
        if (gift.newUsersOnlyDays && gift.newUsersOnlyDays > 0) {
          const ageMs = now.getTime() - acct.createdAt.getTime();
          const maxAgeMs = gift.newUsersOnlyDays * 24 * 60 * 60 * 1000;
          if (ageMs > maxAgeMs) {
            res.status(403).json({
              error: `This gift code is only valid for accounts registered within the last ${gift.newUsersOnlyDays} day(s)`,
            });
            return;
          }
        }

        // 2. Atomic conditional increment + unique claim insert inside PostgreSQL transaction
        const claimId = `gc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const rewardAmount = round2(gift.rewardAmount);
        const addedTurnover = round2(rewardAmount * Math.max(0, gift.turnoverMultiplier || 0));
        const userUid = acct.uid || derivePlayerUid(phone);
        const userMemberName = acct.memberName || deriveMemberName(phone);

        let dailyClaimsAfter = 1;
        await pgDb.transaction(async (pgTx) => {
          // Re-verify daily limit atomically inside transaction to prevent concurrent bypass
          const todayClaimsInTx = await pgTx
            .select({ id: giftCodeClaimsTable.id })
            .from(giftCodeClaimsTable)
            .where(
              and(
                eq(giftCodeClaimsTable.phone, phone),
                gte(giftCodeClaimsTable.claimedAt, todayStartUtc),
                lte(giftCodeClaimsTable.claimedAt, todayEndUtc)
              )
            );
          if (todayClaimsInTx.length >= MAX_DAILY_GIFT_CLAIMS) {
            throw new Error('GIFT_DAILY_LIMIT_REACHED');
          }

          // Conditional atomic counter update prevents race conditions on maxClaims
          const updatedGift = await pgTx
            .update(giftCodesTable)
            .set({
              claimedCount: sql`${giftCodesTable.claimedCount} + 1`,
              updatedAt: now,
            })
            .where(
              and(
                eq(giftCodesTable.code, code),
                eq(giftCodesTable.isActive, true),
                or(
                  isNull(giftCodesTable.maxClaims),
                  sql`${giftCodesTable.claimedCount} < ${giftCodesTable.maxClaims}`
                )
              )
            )
            .returning({ code: giftCodesTable.code });

          if (updatedGift.length === 0) {
            throw new Error('GIFT_LIMIT_REACHED');
          }

          await pgTx.insert(giftCodeClaimsTable).values({
            id: claimId,
            code,
            phone,
            uid: userUid,
            memberName: userMemberName,
            amount: rewardAmount,
            claimedAt: now,
          });
          dailyClaimsAfter = todayClaimsInTx.length + 1;
        });

        // 3. Credit wallet balance, requiredBet, transaction ledger & coupon history
        const accountRef = doc(db, 'accounts', phone);
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(accountRef);
          if (!snap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const d = snap.data() as Record<string, unknown>;
          const curBal = typeof d.balance === 'number' ? round2(d.balance) : 0;
          const curReqBet = typeof d.requiredBet === 'number' ? round2(Math.max(0, d.requiredBet)) : 0;

          tx.update(accountRef, {
            balance: round2(curBal + rewardAmount),
            requiredBet: round2(curReqBet + addedTurnover),
            updatedAt: serverTimestamp(),
          });

          const txId = `tx_gift_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'Gift Code',
            detail: gift.title || 'Gift Code Bonus',
            amount: rewardAmount,
            direction: 'credit',
            remark: `Redeemed gift code ${code}`,
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'accounts', phone, 'gift_coupons', claimId), {
            phone,
            id: claimId,
            code,
            title: gift.title || 'Gift Reward',
            amount: rewardAmount,
            status: 'Redeemed',
            createdAt: serverTimestamp(),
          });
        });

        const freshAcctSnap = await getDoc(accountRef);
        const summary = buildAccountSummary(
          phone,
          (freshAcctSnap.data() as Record<string, unknown>) || {}
        );

        res.json({
          ok: true,
          code,
          amount: rewardAmount,
          dailyClaimsUsed: dailyClaimsAfter,
          dailyClaimsLimit: MAX_DAILY_GIFT_CLAIMS,
          message: `Gift code redeemed! ₹${rewardAmount.toFixed(2)} credited to your wallet.`,
          claim: {
            id: claimId,
            code,
            status: 'Successfully received',
            date: formatExactDayAndTime(now),
            amount: `+₹${rewardAmount.toFixed(2)}`,
            rawAmount: rewardAmount,
          },
          account: summary,
        });
      } catch (err: unknown) {
        const pgErr = err as { code?: string; message?: string };
        if (pgErr?.code === '23505') {
          res.status(409).json({ error: 'You have already redeemed this gift code' });
          return;
        }
        if (pgErr?.message === 'GIFT_DAILY_LIMIT_REACHED') {
          res.status(429).json({
            error: `Daily limit reached: You can claim up to ${MAX_DAILY_GIFT_CLAIMS} gift codes per day.`,
          });
          return;
        }
        if (pgErr?.message === 'GIFT_LIMIT_REACHED') {
          res.status(409).json({ error: 'This gift code has reached its redemption limit' });
          return;
        }
        console.error('Gift code redeem error:', err);
        res.status(500).json({ error: 'Failed to redeem gift code. Please try again.' });
      }
    }
  );

  // =========================================================================
  // IMMUTABLE PAYMENT METHOD BINDING (BANK CARD & UPI)
  // =========================================================================
  app.post(
    '/api/payment-methods/bank',
    requireAuth,
    rateLimit('bind-bank', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const holderName = String(req.body?.holderName || '').trim();
        const mobile = String(req.body?.mobile || '').replace(/\D/g, '');
        const bankName = String(req.body?.bankName || '').trim();
        const ifsc = String(req.body?.ifsc || '').trim().toUpperCase();
        const accountNumber = String(req.body?.accountNumber || '').replace(/\D/g, '');

        if (holderName.length < 2 || holderName.length > 64) {
          res.status(400).json({ error: 'Please enter a valid recipient full name' });
          return;
        }
        if (!/^[0-9]{10,15}$/.test(mobile)) {
          res.status(400).json({ error: 'Please enter a valid mobile number (10-15 digits)' });
          return;
        }
        if (bankName.length < 2 || bankName.length > 64) {
          res.status(400).json({ error: 'Please select or enter a valid bank name' });
          return;
        }
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
          res.status(400).json({ error: 'Invalid IFSC code format (e.g., SBIN0001234)' });
          return;
        }
        if (!/^[0-9]{9,18}$/.test(accountNumber)) {
          res.status(400).json({ error: 'Account number must be 9 to 18 digits' });
          return;
        }

        const accountHash = sha256Hex(accountNumber);
        const lockId = `bank_${accountHash}`;
        const accountRef = doc(db, 'accounts', phone);
        const lockRef = doc(db, 'payment_locks', lockId);

        const bankCardPayload: BankCardBinding = {
          holderName,
          mobile,
          bankName,
          ifsc,
          maskedAccountNumber: maskBankAccountNumber(accountNumber),
          accountHash,
          boundAt: new Date().toISOString(),
        };

        await runTransaction(db, async (tx) => {
          const [acctSnap, lockSnap] = await Promise.all([tx.get(accountRef), tx.get(lockRef)]);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }
          const acctData = acctSnap.data() as Record<string, unknown>;
          if (acctData.bankCard) {
            throw new Error('ALREADY_BOUND_USER');
          }
          if (lockSnap.exists()) {
            throw new Error('ALREADY_BOUND_GLOBAL');
          }

          tx.set(lockRef, {
            lockType: 'bank',
            ownerPhone: phone,
            createdAt: serverTimestamp(),
          });

          tx.update(accountRef, {
            bankCard: bankCardPayload,
            // Server-only full bank account number for QO Pay bank payouts (never exposed in buildAccountSummary)
            bankCardPayoutNumber: accountNumber,
            updatedAt: serverTimestamp(),
          });
        });

        const updatedSnap = await getDoc(accountRef);
        res.status(201).json({
          message: 'Bank card bound permanently',
          account: buildAccountSummary(phone, (updatedSnap.data() as Record<string, unknown>) || {}),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ALREADY_BOUND_USER') {
          res.status(409).json({
            error: 'Bank card is already bound to this account and cannot be modified.',
          });
          return;
        }
        if (msg === 'ALREADY_BOUND_GLOBAL') {
          res.status(409).json({
            error: 'This bank account number is already bound to another account.',
          });
          return;
        }
        console.error('Bind bank card error:', err);
        res.status(500).json({ error: 'Failed to bind bank card. Please try again.' });
      }
    }
  );

  app.post(
    '/api/payment-methods/upi',
    requireAuth,
    rateLimit('bind-upi', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const holderName = String(req.body?.holderName || '').trim();
        const upiId = String(req.body?.upiId || '').trim().toLowerCase();
        const mobile = String(req.body?.mobile || '').replace(/\D/g, '');

        if (holderName.length < 2 || holderName.length > 64) {
          res.status(400).json({ error: 'Please enter a valid recipient full name' });
          return;
        }
        if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(upiId)) {
          res.status(400).json({ error: 'Please enter a valid UPI ID (e.g., name@ybl)' });
          return;
        }
        if (!/^[0-9]{10,15}$/.test(mobile)) {
          res.status(400).json({ error: 'Please enter a valid mobile number (10-15 digits)' });
          return;
        }

        const upiHash = sha256Hex(upiId);
        const lockId = `upi_${upiHash}`;
        const accountRef = doc(db, 'accounts', phone);
        const lockRef = doc(db, 'payment_locks', lockId);

        const upiPayload: UpiBinding = {
          holderName,
          upiId,
          mobile,
          upiHash,
          boundAt: new Date().toISOString(),
        };

        await runTransaction(db, async (tx) => {
          const [acctSnap, lockSnap] = await Promise.all([tx.get(accountRef), tx.get(lockRef)]);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }
          const acctData = acctSnap.data() as Record<string, unknown>;
          if (acctData.upiAccount) {
            throw new Error('ALREADY_BOUND_USER');
          }
          if (lockSnap.exists()) {
            throw new Error('ALREADY_BOUND_GLOBAL');
          }

          tx.set(lockRef, {
            lockType: 'upi',
            ownerPhone: phone,
            createdAt: serverTimestamp(),
          });

          tx.update(accountRef, {
            upiAccount: upiPayload,
            updatedAt: serverTimestamp(),
          });
        });

        const updatedSnap = await getDoc(accountRef);
        res.status(201).json({
          message: 'UPI account bound permanently',
          account: buildAccountSummary(phone, (updatedSnap.data() as Record<string, unknown>) || {}),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ALREADY_BOUND_USER') {
          res.status(409).json({
            error: 'UPI ID is already bound to this account and cannot be modified.',
          });
          return;
        }
        if (msg === 'ALREADY_BOUND_GLOBAL') {
          res.status(409).json({
            error: 'This UPI ID is already bound to another account.',
          });
          return;
        }
        console.error('Bind UPI error:', err);
        res.status(500).json({ error: 'Failed to bind UPI account. Please try again.' });
      }
    }
  );

  // =========================================================================
  // DEPOSITS (Direct local deposit order records — no external payment gateway)
  // =========================================================================
  app.post(
    '/api/deposits',
    requireAuth,
    rateLimit('create-deposit', 12, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const amount = round2(Number(req.body?.amount));
        const channel = String(req.body?.channel || '') as DepositChannelId;

        const channelConfig = DEPOSIT_CHANNELS.find((c) => c.id === channel);
        if (!channelConfig) {
          res.status(400).json({ error: 'Invalid deposit channel selected' });
          return;
        }
        if (!Number.isFinite(amount) || amount < channelConfig.minAmount || amount > channelConfig.maxAmount) {
          res.status(400).json({
            error: `Deposit amount must be between ₹${channelConfig.minAmount.toFixed(2)} and ₹${channelConfig.maxAmount.toLocaleString('en-IN')}.00`,
          });
          return;
        }

        const orderNumber = generateDepositOrderNumber();
        const depositRef = doc(db, 'accounts', phone, 'deposits', orderNumber);
        await setDoc(depositRef, {
          phone,
          orderNumber,
          amount,
          channel: channelConfig.id,
          channelDisplay: channelConfig.gatewayName,
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const createdSnap = await getDoc(depositRef);
        const createdData = (createdSnap.data() as Record<string, unknown>) || {};

        const record: DepositRecord = {
          orderNumber,
          amount,
          channel: channelConfig.id,
          channelDisplay: channelConfig.gatewayName,
          status: 'Pending',
          createdAt: formatTimestampValue(createdData.createdAt),
        };

        res.status(201).json({
          deposit: record,
          message: 'Deposit order created.',
        });
      } catch (err) {
        console.error('Create deposit error:', err);
        res.status(500).json({ error: 'Failed to create deposit order' });
      }
    }
  );

  app.post(
    '/api/deposits/:orderNumber/verify',
    requireAuth,
    rateLimit('verify-deposit', 20, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const orderNumber = String(req.params.orderNumber || '').trim();
        const submittedUtr = String(req.body?.utr || '').trim();

        if (!/^[A-Za-z0-9_-]{6,64}$/.test(orderNumber)) {
          res.status(400).json({ error: 'Invalid deposit order number' });
          return;
        }
        if (submittedUtr && !/^[A-Za-z0-9]{8,32}$/.test(submittedUtr)) {
          res.status(400).json({ error: 'Please enter a valid UTR / Reference Number (8-32 characters)' });
          return;
        }

        const depositRef = doc(db, 'accounts', phone, 'deposits', orderNumber);
        const depSnap = await getDoc(depositRef);
        if (!depSnap.exists()) {
          res.status(404).json({ error: 'Deposit order not found' });
          return;
        }

        const depData = depSnap.data() as Record<string, unknown>;
        const status = String(depData.status || 'Pending') as DepositRecord['status'];

        // Prevent duplicate UTR reuse across completed deposit orders
        if (submittedUtr) {
          const dupRows = await pgDb
            .select({ docId: appDocumentsTable.docId, data: appDocumentsTable.data })
            .from(appDocumentsTable)
            .where(
              and(
                like(appDocumentsTable.collectionPath, 'accounts/%/deposits'),
                sql`upper(coalesce(${appDocumentsTable.data}->>'utr', '')) = ${submittedUtr.toUpperCase()}`
              )
            )
            .limit(5);
          const reusedElsewhere = dupRows.some((r) => {
            const d = (r.data || {}) as Record<string, unknown>;
            const rowOrder = String(d.orderNumber || r.docId || '');
            return rowOrder !== orderNumber && String(d.status || '') === 'Completed';
          });
          if (reusedElsewhere) {
            res.status(409).json({
              error: 'This UTR number has already been used for another completed deposit.',
            });
            return;
          }
        }

        if (status === 'Pending' && submittedUtr) {
          await updateDoc(depositRef, {
            utr: submittedUtr,
            updatedAt: serverTimestamp(),
          });
        }

        const [freshAcctSnap, freshDepSnap] = await Promise.all([
          getDoc(doc(db, 'accounts', phone)),
          getDoc(depositRef),
        ]);
        const freshDep = (freshDepSnap.data() as Record<string, unknown>) || depData;
        const freshStatus = String(freshDep.status || status) as DepositRecord['status'];

        res.json({
          status: freshStatus,
          deposit: {
            orderNumber,
            amount: typeof freshDep.amount === 'number' ? freshDep.amount : 0,
            channel: (freshDep.channel as DepositChannelId) || 'UPI-QR',
            channelDisplay: String(freshDep.channelDisplay || freshDep.channel || 'UPI-QR'),
            status: freshStatus,
            utr: typeof freshDep.utr === 'string' ? freshDep.utr : '',
            createdAt: formatTimestampValue(freshDep.createdAt),
          } as DepositRecord,
          account: freshAcctSnap.exists()
            ? buildAccountSummary(phone, (freshAcctSnap.data() as Record<string, unknown>) || {})
            : null,
          message:
            freshStatus === 'Completed'
              ? 'Deposit verified and credited to your wallet.'
              : freshStatus === 'Failed'
              ? 'Deposit payment failed or expired.'
              : submittedUtr
              ? 'UTR reference saved for this deposit order.'
              : 'Deposit order is pending.',
        });
      } catch (err) {
        console.error('Verify deposit error:', err);
        res.status(500).json({ error: 'Unable to check deposit status right now' });
      }
    }
  );

  const syncSuccessfulDepositsToUplines = async (phone: string): Promise<void> => {
    try {
      const userSnap = await getDoc(doc(db, 'accounts', phone));
      if (!userSnap.exists()) return;
      const userData = userSnap.data() as Record<string, unknown>;
      let currentUpline =
        typeof userData.referrerPhone === 'string' && /^[0-9]{5,20}$/.test(userData.referrerPhone)
          ? userData.referrerPhone
          : typeof userData.wheelReferrerPhone === 'string' &&
              /^[0-9]{5,20}$/.test(userData.wheelReferrerPhone)
            ? userData.wheelReferrerPhone
            : '';
      if (!currentUpline) return;

      const subUid =
        typeof userData.uid === 'string' && userData.uid
          ? userData.uid
          : derivePlayerUid(phone);
      const subMemberName =
        typeof userData.memberName === 'string' && userData.memberName
          ? userData.memberName
          : deriveMemberName(phone + subUid);
      const maskedSubPhone =
        phone.length >= 6
          ? `${phone.slice(0, 2)}****${phone.slice(-4)}`
          : `${phone.slice(0, 1)}***${phone.slice(-1)}`;
      const createdMs = getTimestampMs(userData.createdAt);
      const registeredDateKey = createdMs
        ? getIstDateKey(new Date(createdMs + 5.5 * 3600 * 1000))
        : getIstDateKey();

      const depSnap = await getDocs(
        query(
          collection(db, 'accounts', phone, 'deposits'),
          where('phone', '==', phone),
          limit(200)
        )
      );

      const completedDeps = depSnap.docs
        .map((d) => d.data() as Record<string, unknown>)
        .filter((d) => String(d.status || '') === 'Completed')
        .sort((a, b) => getTimestampMs(a.createdAt) - getTimestampMs(b.createdAt));

      if (completedDeps.length === 0) return;

      const totalCompletedCount = completedDeps.length;
      const totalCompletedAmount = round2(
        completedDeps.reduce(
          (sum, d) => sum + (typeof d.amount === 'number' ? d.amount : 0),
          0
        )
      );
      const firstDep = completedDeps[0];
      const firstDepositAmount =
        typeof firstDep.amount === 'number' ? round2(firstDep.amount) : 0;
      const firstDepMs = getTimestampMs(firstDep.createdAt);
      const firstDepositDateKey = firstDepMs
        ? getIstDateKey(new Date(firstDepMs + 5.5 * 3600 * 1000))
        : getIstDateKey();
      const latestDep = completedDeps[completedDeps.length - 1];
      const latestDepMs = getTimestampMs(latestDep.updatedAt || latestDep.createdAt);
      const lastActivityDateKey = latestDepMs
        ? getIstDateKey(new Date(latestDepMs + 5.5 * 3600 * 1000))
        : getIstDateKey();

      const visited = new Set<string>([phone]);
      for (let lvl = 1; lvl <= 6 && currentUpline; lvl++) {
        if (visited.has(currentUpline)) break;
        visited.add(currentUpline);

        const subDocRef = doc(db, 'accounts', currentUpline, 'subordinates', subUid);
        const subSnap = await getDoc(subDocRef);
        if (subSnap.exists()) {
          const sd = subSnap.data() as Record<string, unknown>;
          const prevCount = typeof sd.depositCount === 'number' ? sd.depositCount : 0;
          const prevAmt = typeof sd.depositAmount === 'number' ? round2(sd.depositAmount) : 0;
          const prevFirstAmt =
            typeof sd.firstDepositAmount === 'number' ? round2(sd.firstDepositAmount) : 0;

          if (
            prevCount !== totalCompletedCount ||
            prevAmt !== totalCompletedAmount ||
            prevFirstAmt !== firstDepositAmount
          ) {
            await updateDoc(subDocRef, {
              depositCount: totalCompletedCount,
              depositAmount: totalCompletedAmount,
              firstDepositAmount,
              firstDepositDateKey,
              lastActivityDateKey,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await setDoc(subDocRef, {
            inviterPhone: currentUpline,
            subUid,
            subPhoneMasked: maskedSubPhone,
            subMemberName,
            level: lvl,
            registeredDateKey,
            depositCount: totalCompletedCount,
            depositAmount: totalCompletedAmount,
            firstDepositAmount,
            firstDepositDateKey,
            totalBet:
              typeof userData.vipExp === 'number' && Number.isFinite(userData.vipExp)
                ? round2(userData.vipExp)
                : 0,
            commissionEarned: 0,
            lastActivityDateKey,
            createdAt: userData.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const upSnap = await getDoc(doc(db, 'accounts', currentUpline));
        const upData = upSnap.exists() ? (upSnap.data() as Record<string, unknown>) : {};
        currentUpline =
          typeof upData.referrerPhone === 'string' && /^[0-9]{5,20}$/.test(upData.referrerPhone)
            ? upData.referrerPhone
            : typeof upData.wheelReferrerPhone === 'string' &&
                /^[0-9]{5,20}$/.test(upData.wheelReferrerPhone)
              ? upData.wheelReferrerPhone
              : '';
      }
    } catch (syncErr) {
      console.warn('Subordinate deposit sync skipped:', syncErr);
    }
  };

  app.get('/api/deposits', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const channelFilter = typeof req.query.channel === 'string' ? req.query.channel : 'All';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
      const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';

      const q = query(
        collection(db, 'accounts', phone, 'deposits'),
        where('phone', '==', phone),
        limit(100)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      let deposits: DepositRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          orderNumber: String(data.orderNumber || d.id),
          amount: typeof data.amount === 'number' ? data.amount : 0,
          channel: (data.channel as DepositChannelId) || 'UPI-QR',
          channelDisplay: String(data.channelDisplay || data.channel || 'UPI-QR'),
          status: (data.status as DepositRecord['status']) || 'Pending',
          utr: typeof data.utr === 'string' && data.utr.trim() ? data.utr.trim() : undefined,
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      if (deposits.some((d) => d.status === 'Completed')) {
        await syncSuccessfulDepositsToUplines(phone);
      }

      if (channelFilter && channelFilter !== 'All') {
        deposits = deposits.filter((d) => d.channel === channelFilter);
      }
      if (statusFilter && statusFilter !== 'All') {
        if (statusFilter === 'Success' || statusFilter === 'Completed') {
          deposits = deposits.filter((d) => d.status === 'Completed' || d.status === 'Success');
        } else {
          deposits = deposits.filter((d) => d.status === statusFilter);
        }
      }
      if (dateFilter) {
        deposits = deposits.filter((d) => d.createdAt.startsWith(dateFilter));
      }

      res.json({ deposits });
    } catch (err) {
      console.error('List deposits error:', err);
      res.status(500).json({ error: 'Failed to load deposit history' });
    }
  });

  // =========================================================================
  // WITHDRAWALS (Strict Server-Side Validation: Bank Card >=110, UPI >=300)
  // =========================================================================
  app.post(
    '/api/withdrawals',
    requireAuth,
    rateLimit('create-withdrawal', 8, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const method = String(req.body?.method || '') as WithdrawMethod;
        const amount = round2(Number(req.body?.amount));
        const rawReqPhone = String(req.body?.phone || '').replace(/\D/g, '');
        const normalizedReqPhone =
          rawReqPhone.length >= 10 && rawReqPhone.length <= 15 ? rawReqPhone.slice(-10) : '';

        if (method !== 'BANK_CARD' && method !== 'UPI') {
          res.status(400).json({ error: 'Only Bank Card and UPI withdrawals are supported' });
          return;
        }
        if (rawReqPhone.length > 0 && !/^[0-9]{10}$/.test(normalizedReqPhone)) {
          res.status(400).json({
            error:
              method === 'UPI'
                ? 'Please enter a valid 10-digit phone number for UPI withdrawal'
                : 'Please enter a valid 10-digit phone number for bank card withdrawal',
          });
          return;
        }

        if (!isWithinWithdrawalWindow()) {
          res.status(400).json({ error: 'Withdrawals are available between 00:00 and 23:55' });
          return;
        }

        const limits = WITHDRAW_LIMITS[method];
        const methodLabel = method === 'UPI' ? 'UPI' : 'BANK CARD';
        if (!Number.isFinite(amount) || amount < limits.min || amount > limits.max) {
          res.status(400).json({
            error: `Withdrawal amount for ${methodLabel} must be between ₹${limits.min.toLocaleString('en-IN')}.00 and ₹${limits.max.toLocaleString('en-IN')}.00`,
          });
          return;
        }

        const orderNumber = generateWithdrawalOrderNumber();
        const txId = generateRecordId('wd');
        const todayKey = getIstDateKey();

        const accountRef = doc(db, 'accounts', phone);
        const withdrawalRef = doc(db, 'accounts', phone, 'withdrawals', orderNumber);
        const txRef = doc(db, 'accounts', phone, 'transactions', txId);

        let destinationMasked = '';

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }

          const data = acctSnap.data() as Record<string, unknown>;
          const balance = typeof data.balance === 'number' ? round2(data.balance) : 0;
          const requiredBet = typeof data.requiredBet === 'number' ? round2(Math.max(0, data.requiredBet)) : 0;
          const dailyDate = typeof data.dailyWithdrawDate === 'string' ? data.dailyWithdrawDate : '';
          const dailyCount =
            dailyDate === todayKey && typeof data.dailyWithdrawCount === 'number'
              ? data.dailyWithdrawCount
              : 0;

          let resolvedBankPhone = '';
          let updatedBankCard: BankCardBinding | undefined;
          let resolvedUpiPhone = '';
          let updatedUpiAccount: UpiBinding | undefined;

          if (method === 'BANK_CARD') {
            const card = data.bankCard as BankCardBinding | undefined;
            if (!card || !card.maskedAccountNumber) {
              throw new Error('NO_BANK_CARD');
            }
            const cardMobDigits = String(card.mobile || '').replace(/\D/g, '').slice(-10);
            const acctPhoneDigits = phone.replace(/\D/g, '').slice(-10);
            resolvedBankPhone =
              normalizedReqPhone ||
              (/^[0-9]{10}$/.test(cardMobDigits) ? cardMobDigits : '') ||
              (/^[0-9]{10}$/.test(acctPhoneDigits) ? acctPhoneDigits : '');
            if (!/^[0-9]{10}$/.test(resolvedBankPhone)) {
              throw new Error('BANK_PHONE_REQUIRED');
            }
            if (resolvedBankPhone !== cardMobDigits) {
              updatedBankCard = { ...card, mobile: resolvedBankPhone };
            }
            destinationMasked = `${card.bankName} (${card.maskedAccountNumber})`;
          } else {
            const upi = data.upiAccount as UpiBinding | undefined;
            if (!upi || !upi.upiId) {
              throw new Error('NO_UPI_BOUND');
            }
            const upiMobDigits = String(upi.mobile || '').replace(/\D/g, '').slice(-10);
            const acctPhoneDigits = phone.replace(/\D/g, '').slice(-10);
            resolvedUpiPhone =
              normalizedReqPhone ||
              (/^[0-9]{10}$/.test(upiMobDigits) ? upiMobDigits : '') ||
              (/^[0-9]{10}$/.test(acctPhoneDigits) ? acctPhoneDigits : '');
            if (!/^[0-9]{10}$/.test(resolvedUpiPhone)) {
              throw new Error('UPI_PHONE_REQUIRED');
            }
            if (resolvedUpiPhone !== upiMobDigits) {
              updatedUpiAccount = { ...upi, mobile: resolvedUpiPhone };
            }
            destinationMasked = upi.upiId;
          }

          if (dailyCount >= WITHDRAW_LIMITS.DAILY_MAX_COUNT) {
            throw new Error('DAILY_LIMIT_REACHED');
          }

          if (requiredBet > 0) {
            throw new Error(`NEED_BET:${requiredBet.toFixed(2)}`);
          }

          if (balance < amount) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          const newBalance = round2(balance - amount);

          const accountUpdate: Record<string, unknown> = {
            balance: newBalance,
            dailyWithdrawCount: dailyCount + 1,
            dailyWithdrawDate: todayKey,
            updatedAt: serverTimestamp(),
          };
          if (method === 'BANK_CARD' && resolvedBankPhone) {
            accountUpdate.bankCardPayoutPhone = resolvedBankPhone;
            if (updatedBankCard) {
              accountUpdate.bankCard = updatedBankCard;
            }
          }
          if (method === 'UPI' && resolvedUpiPhone) {
            accountUpdate.upiPayoutPhone = resolvedUpiPhone;
            if (updatedUpiAccount) {
              accountUpdate.upiAccount = updatedUpiAccount;
            }
          }

          tx.update(accountRef, accountUpdate);

          tx.set(withdrawalRef, {
            phone,
            orderNumber,
            amount,
            method,
            methodDisplay: methodLabel,
            status: 'Pending',
            utr: '',
            remarks: '',
            destinationMasked,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(txRef, {
            phone,
            id: txId,
            type: 'Withdraw',
            detail: 'Withdraw',
            amount,
            direction: 'debit',
            remark: `Order ${orderNumber} (${methodLabel})`,
            createdAt: serverTimestamp(),
          });
        });

        const [updatedAcct, createdWd] = await Promise.all([
          getDoc(accountRef),
          getDoc(withdrawalRef),
        ]);
        const wdData = (createdWd.data() as Record<string, unknown>) || {};

        res.status(201).json({
          message: 'Withdrawal request submitted successfully',
          account: buildAccountSummary(
            phone,
            (updatedAcct.data() as Record<string, unknown>) || {}
          ),
          withdrawal: {
            orderNumber,
            amount,
            method,
            methodDisplay: methodLabel,
            status: 'Pending',
            utr: '',
            remarks: '',
            destinationMasked,
            createdAt: formatTimestampValue(wdData.createdAt),
          } as WithdrawalRecord,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'NO_BANK_CARD') {
          res.status(400).json({ error: 'Please bind a Bank Card first before withdrawing' });
          return;
        }
        if (msg === 'BANK_PHONE_REQUIRED') {
          res.status(400).json({ error: 'Please enter a valid 10-digit phone number for Bank Card withdrawal' });
          return;
        }
        if (msg === 'NO_UPI_BOUND') {
          res.status(400).json({ error: 'Please bind a UPI ID first before withdrawing' });
          return;
        }
        if (msg === 'UPI_PHONE_REQUIRED') {
          res.status(400).json({ error: 'Please enter a valid 10-digit phone number for UPI withdrawal' });
          return;
        }
        if (msg === 'DAILY_LIMIT_REACHED') {
          res.status(400).json({ error: 'Daily remaining withdrawal limit (3) has been reached' });
          return;
        }
        if (msg.startsWith('NEED_BET:')) {
          const needAmt = msg.split(':')[1];
          res.status(400).json({ error: `Need to bet ₹${needAmt} to be able to withdraw` });
          return;
        }
        if (msg === 'INSUFFICIENT_BALANCE') {
          res.status(400).json({ error: 'Insufficient withdrawable balance' });
          return;
        }
        console.error('Create withdrawal error:', err);
        res.status(500).json({ error: 'Failed to submit withdrawal request' });
      }
    }
  );

  app.get('/api/withdrawals', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const methodFilter = typeof req.query.method === 'string' ? req.query.method : 'All';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
      const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';

      const q = query(
        collection(db, 'accounts', phone, 'withdrawals'),
        where('phone', '==', phone),
        limit(100)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      let withdrawals: WithdrawalRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const orderNumber = String(data.orderNumber || d.id);
        return {
          orderNumber,
          amount: typeof data.amount === 'number' ? data.amount : 0,
          method: (data.method as WithdrawMethod) || 'BANK_CARD',
          methodDisplay: String(data.methodDisplay || (data.method === 'UPI' ? 'UPI' : 'BANK CARD')),
          status: (data.status as WithdrawalRecord['status']) || 'Pending',
          utr: typeof data.utr === 'string' ? data.utr : '',
          remarks: typeof data.remarks === 'string' ? data.remarks : '',
          destinationMasked: typeof data.destinationMasked === 'string' ? data.destinationMasked : '',
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      if (methodFilter && methodFilter !== 'All') {
        withdrawals = withdrawals.filter((w) => w.method === methodFilter);
      }
      if (statusFilter && statusFilter !== 'All') {
        withdrawals = withdrawals.filter((w) => w.status === statusFilter);
      }
      if (dateFilter) {
        withdrawals = withdrawals.filter((w) => w.createdAt.startsWith(dateFilter));
      }

      res.json({ withdrawals });
    } catch (err) {
      console.error('List withdrawals error:', err);
      res.status(500).json({ error: 'Failed to load withdrawal history' });
    }
  });

  // =========================================================================
  // TRANSACTION HISTORY
  // =========================================================================
  app.get('/api/transactions', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const typeFilter = typeof req.query.type === 'string' ? req.query.type : 'All';
      const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';

      const q = query(
        collection(db, 'accounts', phone, 'transactions'),
        where('phone', '==', phone),
        limit(100)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      let transactions: TransactionRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          type: (data.type as TransactionRecord['type']) || 'Deposit',
          detail: String(data.detail || data.type || ''),
          amount: typeof data.amount === 'number' ? data.amount : 0,
          direction: data.direction === 'debit' ? 'debit' : 'credit',
          remark: typeof data.remark === 'string' ? data.remark : '',
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      if (typeFilter && typeFilter !== 'All') {
        transactions = transactions.filter((t) => t.type === typeFilter);
      }
      if (dateFilter) {
        transactions = transactions.filter((t) => t.createdAt.startsWith(dateFilter));
      }

      res.json({ transactions });
    } catch (err) {
      console.error('List transactions error:', err);
      res.status(500).json({ error: 'Failed to load transaction history' });
    }
  });

  // =========================================================================
  // VIP HISTORY & REWARD CLAIMS (Strictly Server-Verified)
  // =========================================================================
  app.get('/api/vip/history', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const q = query(
        collection(db, 'accounts', phone, 'vip_history'),
        where('phone', '==', phone),
        limit(50)
      );
      const snap = await getDocs(q);

      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      const history: VipHistoryRecord[] = sortedDocs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          title: String(data.title || 'VIP Update'),
          expChange: typeof data.expChange === 'number' ? data.expChange : 0,
          rewardAmount: typeof data.rewardAmount === 'number' ? data.rewardAmount : 0,
          createdAt: formatTimestampValue(data.createdAt),
        };
      });

      res.json({ history });
    } catch (err) {
      console.error('VIP history error:', err);
      res.status(500).json({ error: 'Failed to load VIP history' });
    }
  });

  app.post('/api/vip/claim-level', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const targetLevel = Math.floor(Number(req.body?.level));
      const tier = VIP_LEVELS.find((v) => v.level === targetLevel);
      if (!tier) {
        res.status(400).json({ error: 'Invalid VIP level' });
        return;
      }

      const accountRef = doc(db, 'accounts', phone);
      const txId = generateRecordId(`vip_lvl_${targetLevel}`);
      const vipHistId = generateRecordId(`vh_lvl_${targetLevel}`);
      const txRef = doc(db, 'accounts', phone, 'transactions', txId);
      const vipHistRef = doc(db, 'accounts', phone, 'vip_history', vipHistId);

      await runTransaction(db, async (tx) => {
        const acctSnap = await tx.get(accountRef);
        if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
        const data = acctSnap.data() as Record<string, unknown>;

        const currentLevel = typeof data.vipLevel === 'number' ? data.vipLevel : 0;
        const claimed = Array.isArray(data.claimedLevelRewards)
          ? data.claimedLevelRewards.filter((x): x is number => typeof x === 'number')
          : [];

        if (currentLevel < targetLevel) {
          throw new Error('LEVEL_NOT_REACHED');
        }
        if (claimed.includes(targetLevel)) {
          throw new Error('ALREADY_CLAIMED');
        }

        const currentBalance = typeof data.balance === 'number' ? round2(data.balance) : 0;
        const nextBalance = round2(currentBalance + tier.levelUpReward);

        tx.update(accountRef, {
          balance: nextBalance,
          claimedLevelRewards: [...claimed, targetLevel],
          updatedAt: serverTimestamp(),
        });

        tx.set(txRef, {
          phone,
          id: txId,
          type: 'VIP Level Reward',
          detail: `VIP${targetLevel} Level up reward`,
          amount: tier.levelUpReward,
          direction: 'credit',
          remark: `VIP${targetLevel} one-time level up bonus`,
          createdAt: serverTimestamp(),
        });

        tx.set(vipHistRef, {
          phone,
          id: vipHistId,
          title: `VIP${targetLevel} Level up reward`,
          expChange: 0,
          rewardAmount: tier.levelUpReward,
          createdAt: serverTimestamp(),
        });
      });

      const updatedSnap = await getDoc(accountRef);
      res.json({
        message: `VIP${targetLevel} level up reward claimed`,
        account: buildAccountSummary(phone, (updatedSnap.data() as Record<string, unknown>) || {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'LEVEL_NOT_REACHED') {
        res.status(400).json({ error: 'VIP level not unlocked yet' });
        return;
      }
      if (msg === 'ALREADY_CLAIMED') {
        res.status(409).json({ error: 'Level up reward has already been claimed' });
        return;
      }
      console.error('Claim VIP level reward error:', err);
      res.status(500).json({ error: 'Failed to claim VIP level reward' });
    }
  });

  app.post('/api/vip/claim-monthly', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const currentMonthKey = getIstMonthKey();

      const accountRef = doc(db, 'accounts', phone);
      const txId = generateRecordId('vip_mo');
      const vipHistId = generateRecordId('vh_mo');
      const txRef = doc(db, 'accounts', phone, 'transactions', txId);
      const vipHistRef = doc(db, 'accounts', phone, 'vip_history', vipHistId);

      let claimedReward = 0;

      await runTransaction(db, async (tx) => {
        const acctSnap = await tx.get(accountRef);
        if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
        const data = acctSnap.data() as Record<string, unknown>;

        const currentLevel = typeof data.vipLevel === 'number' ? data.vipLevel : 0;
        const tier = VIP_LEVELS.find((v) => v.level === currentLevel);
        if (!tier || tier.monthlyReward <= 0) {
          throw new Error('NO_MONTHLY_REWARD');
        }

        const lastMonth =
          typeof data.claimedMonthlyRewardMonth === 'string' ? data.claimedMonthlyRewardMonth : '';
        if (lastMonth === currentMonthKey) {
          throw new Error('ALREADY_CLAIMED_MONTH');
        }

        claimedReward = tier.monthlyReward;
        const currentBalance = typeof data.balance === 'number' ? round2(data.balance) : 0;

        tx.update(accountRef, {
          balance: round2(currentBalance + claimedReward),
          claimedMonthlyRewardMonth: currentMonthKey,
          updatedAt: serverTimestamp(),
        });

        tx.set(txRef, {
          phone,
          id: txId,
          type: 'VIP Monthly Reward',
          detail: `VIP${currentLevel} Monthly reward`,
          amount: claimedReward,
          direction: 'credit',
          remark: `Monthly VIP reward (${currentMonthKey})`,
          createdAt: serverTimestamp(),
        });

        tx.set(vipHistRef, {
          phone,
          id: vipHistId,
          title: `VIP${currentLevel} Monthly reward`,
          expChange: 0,
          rewardAmount: claimedReward,
          createdAt: serverTimestamp(),
        });
      });

      const updatedSnap = await getDoc(accountRef);
      res.json({
        message: `Monthly reward ₹${claimedReward} claimed`,
        account: buildAccountSummary(phone, (updatedSnap.data() as Record<string, unknown>) || {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'NO_MONTHLY_REWARD') {
        res.status(400).json({ error: 'Monthly reward unlocks starting at VIP3' });
        return;
      }
      if (msg === 'ALREADY_CLAIMED_MONTH') {
        res.status(409).json({ error: 'Monthly reward already claimed for this month' });
        return;
      }
      console.error('Claim VIP monthly reward error:', err);
      res.status(500).json({ error: 'Failed to claim monthly reward' });
    }
  });

  // =========================================================================
  // SERVER-ONLY INTERNAL GAME SETTLEMENT ENDPOINT (For future WinGo / Crash)
  // Protected by X-Internal-Secret — browser clients CANNOT invoke this
  // =========================================================================
  app.post('/api/internal/settle-bet', async (req, res) => {
    if (!(await hasValidInternalOrAdminAuth(req))) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    try {
      const phone = String(req.body?.phone || '').replace(/\D/g, '');
      if (!/^[0-9]{5,20}$/.test(phone)) {
        res.status(400).json({ error: 'Invalid phone' });
        return;
      }

      const evaluation = evaluateSettledBet({
        gameType: req.body?.gameType || 'other',
        betAmount: Number(req.body?.betAmount || 0),
        cashoutMultiplier:
          req.body?.cashoutMultiplier !== undefined ? Number(req.body.cashoutMultiplier) : undefined,
        wingoSelections: req.body?.wingoSelections,
      });

      const accountRef = doc(db, 'accounts', phone);
      const todayKey = getIstDateKey();

      await runTransaction(db, async (tx) => {
        const acctSnap = await tx.get(accountRef);
        if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
        const data = acctSnap.data() as Record<string, unknown>;

        const currentReqBet =
          typeof data.requiredBet === 'number' ? round2(Math.max(0, data.requiredBet)) : 0;
        const currentExp = typeof data.vipExp === 'number' ? Math.floor(data.vipExp) : 0;
        const currentMaintExp =
          typeof data.vipMaintenanceExp === 'number' ? Math.floor(data.vipMaintenanceExp) : 0;
        const currentLevel = typeof data.vipLevel === 'number' ? Math.floor(data.vipLevel) : 0;
        const lastPromoDate =
          typeof data.vipLastPromotionDate === 'string' && data.vipLastPromotionDate
            ? data.vipLastPromotionDate
            : null;
        const lastChangeIso =
          typeof data.vipLastLevelChangeIso === 'string' ? data.vipLastLevelChangeIso : '';

        const nextReqBet = round2(Math.max(0, currentReqBet - evaluation.validTurnover));
        const nextExp = currentExp + evaluation.validVipExp;
        const nextMaintExp = currentMaintExp + evaluation.validVipExp;

        const promo = evaluateVipPromotion({
          currentLevel,
          totalExp: nextExp,
          lastPromotionDate: lastPromoDate,
          todayDateKey: todayKey,
        });

        const rawSettleCat = String(req.body?.gameCategory || req.body?.gameType || 'lottery');
        const rebateFieldMap: Record<string, string> = {
          lottery: 'rebatePendingLotteryBet',
          wingo: 'rebatePendingLotteryBet',
          video: 'rebatePendingCasinoBet',
          casino: 'rebatePendingCasinoBet',
          ChessCard: 'rebatePendingRummyBet',
          rummy: 'rebatePendingRummyBet',
          Slot: 'rebatePendingSlotsBet',
          slots: 'rebatePendingSlotsBet',
        };
        const rebateField = rebateFieldMap[rawSettleCat] || 'rebatePendingLotteryBet';
        const prevPendingRebateBet =
          typeof data[rebateField] === 'number' && Number.isFinite(data[rebateField] as number)
            ? round2(Math.max(0, data[rebateField] as number))
            : 0;
        const nextPendingRebateBet = round2(prevPendingRebateBet + evaluation.validTurnover);

        tx.update(accountRef, {
          requiredBet: nextReqBet,
          vipExp: nextExp,
          vipMaintenanceExp: promo.promoted ? 0 : nextMaintExp,
          vipLevel: promo.nextLevel,
          vipLastPromotionDate: promo.newPromotionDate || '',
          vipLastLevelChangeIso: promo.promoted ? new Date().toISOString() : lastChangeIso,
          [rebateField]: nextPendingRebateBet,
          updatedAt: serverTimestamp(),
        });
      });

      // Propagate settled valid bet turnover & level rebate up to 6 upline levels
      if (evaluation.validTurnover > 0) {
        try {
          const userSnap = await getDoc(accountRef);
          if (userSnap.exists()) {
            const userData = userSnap.data() as Record<string, unknown>;
            const subUid =
              typeof userData.uid === 'string' && userData.uid
                ? userData.uid
                : derivePlayerUid(phone);
            let currentUpline =
              typeof userData.referrerPhone === 'string' && /^[0-9]{5,20}$/.test(userData.referrerPhone)
                ? userData.referrerPhone
                : typeof userData.wheelReferrerPhone === 'string' &&
                    /^[0-9]{5,20}$/.test(userData.wheelReferrerPhone)
                  ? userData.wheelReferrerPhone
                  : '';
            const levelRates = [0.006, 0.0018, 0.00054, 0.000162, 0.0000486, 0.00001458];
            const visited = new Set<string>([phone]);

            for (let lvl = 1; lvl <= 6 && currentUpline; lvl++) {
              if (visited.has(currentUpline)) break;
              visited.add(currentUpline);
              const subDocRef = doc(db, 'accounts', currentUpline, 'subordinates', subUid);
              const subSnap = await getDoc(subDocRef);
              if (subSnap.exists()) {
                const sd = subSnap.data() as Record<string, unknown>;
                const prevBet = typeof sd.totalBet === 'number' ? sd.totalBet : 0;
                const prevComm = typeof sd.commissionEarned === 'number' ? sd.commissionEarned : 0;
                const addedComm = round2(evaluation.validTurnover * (levelRates[lvl - 1] || 0));
                await updateDoc(subDocRef, {
                  totalBet: round2(prevBet + evaluation.validTurnover),
                  commissionEarned: round2(prevComm + addedComm),
                  lastActivityDateKey: todayKey,
                  updatedAt: serverTimestamp(),
                });
              }
              const upSnap = await getDoc(doc(db, 'accounts', currentUpline));
              const upData = upSnap.exists() ? (upSnap.data() as Record<string, unknown>) : {};
              currentUpline =
                typeof upData.referrerPhone === 'string' && /^[0-9]{5,20}$/.test(upData.referrerPhone)
                  ? upData.referrerPhone
                  : typeof upData.wheelReferrerPhone === 'string' &&
                      /^[0-9]{5,20}$/.test(upData.wheelReferrerPhone)
                    ? upData.wheelReferrerPhone
                    : '';
            }
          }
        } catch (propErr) {
          console.warn('Subordinate bet propagation skipped:', propErr);
        }
      }

      res.json({ ok: true, evaluation });
    } catch (err) {
      console.error('Internal settle-bet error:', err);
      res.status(500).json({ error: 'Settlement failed' });
    }
  });

  // =========================================================================
  // SERVER-ONLY INTERNAL DEPOSIT COMPLETION ENDPOINT (Gateway Webhook / Future Admin Panel)
  // Credits wallet + records ledger + adds deposit amount to upline recharge stats
  // =========================================================================
  app.post('/api/internal/complete-deposit', async (req, res) => {
    if (!(await hasValidInternalOrAdminAuth(req))) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    try {
      const phone = String(req.body?.phone || '').replace(/\D/g, '');
      const orderNumber = String(req.body?.orderNumber || '').trim();
      const nextStatus = req.body?.status === 'Failed' ? 'Failed' : 'Completed';

      if (!/^[0-9]{5,20}$/.test(phone) || !/^[A-Za-z0-9_-]{6,40}$/.test(orderNumber)) {
        res.status(400).json({ error: 'Invalid phone or orderNumber' });
        return;
      }

      const accountRef = doc(db, 'accounts', phone);
      const depositRef = doc(db, 'accounts', phone, 'deposits', orderNumber);
      let creditedAmount = 0;

      await runTransaction(db, async (tx) => {
        const [acctSnap, depSnap] = await Promise.all([
          tx.get(accountRef),
          tx.get(depositRef),
        ]);
        if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
        if (!depSnap.exists()) throw new Error('DEPOSIT_NOT_FOUND');

        const depData = depSnap.data() as Record<string, unknown>;
        if (depData.status !== 'Pending') {
          throw new Error('DEPOSIT_ALREADY_FINALIZED');
        }

        const amount = typeof depData.amount === 'number' ? round2(depData.amount) : 0;
        if (amount <= 0) throw new Error('INVALID_DEPOSIT_AMOUNT');

        tx.update(depositRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });

        if (nextStatus === 'Completed') {
          creditedAmount = amount;
          const acctData = acctSnap.data() as Record<string, unknown>;
          const currentBal = typeof acctData.balance === 'number' ? round2(acctData.balance) : 0;
          const currentReqBet =
            typeof acctData.requiredBet === 'number' ? round2(Math.max(0, acctData.requiredBet)) : 0;

          tx.update(accountRef, {
            balance: round2(currentBal + amount),
            requiredBet: round2(currentReqBet + amount),
            updatedAt: serverTimestamp(),
          });

          const txId = `tx_dep_${Date.now()}`;
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'Deposit',
            detail: 'Deposit',
            amount,
            direction: 'credit',
            remark: `Order ${orderNumber} (${String(depData.channelDisplay || depData.channel || 'UPI')})`,
            createdAt: serverTimestamp(),
          });
        }
      });

      if (nextStatus === 'Completed') {
        await syncSuccessfulDepositsToUplines(phone);
      }

      res.json({
        ok: true,
        orderNumber,
        status: nextStatus,
        creditedAmount,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DEPOSIT_NOT_FOUND') {
        res.status(404).json({ error: 'Deposit order not found' });
        return;
      }
      if (msg === 'DEPOSIT_ALREADY_FINALIZED') {
        res.status(409).json({ error: 'Deposit order already processed' });
        return;
      }
      console.error('Internal complete-deposit error:', err);
      res.status(500).json({ error: 'Failed to complete deposit' });
    }
  });

  // =========================================================================
  // CUSTOMER SERVICE: WORK ORDERS & PROGRESS QUERY (Ready for future Admin Panel)
  // =========================================================================
  const VALID_WORK_ORDER_CATEGORIES: Record<WorkOrderCategory, string> = {
    deposit_not_received: 'Deposit Not Received',
    withdrawal_problem: 'Withdrawal problem',
    ifsc_modification: 'IFSC Modification',
    change_login_password: 'Change Login Password',
    change_bank_name: 'Change bank name',
    modify_bank_info: 'Modify Bank Information',
    modify_upi: 'Modify UPI',
  };

  app.post(
    '/api/support/work-orders',
    rateLimit('create-work-order', 10, 60_000),
    async (req, res) => {
      try {
        const authPhone = await getOptionalAuthPhone(req);
        const category = String(req.body?.category || '') as WorkOrderCategory;
        if (!(category in VALID_WORK_ORDER_CATEGORIES)) {
          res.status(400).json({ error: 'Invalid work order category' });
          return;
        }

        // Only forgot-password recovery may be submitted before login; all financial/bank requests require auth
        if (!authPhone && category !== 'change_login_password') {
          res.status(401).json({ error: 'Please log in to submit this support request' });
          return;
        }

        const categoryLabel = VALID_WORK_ORDER_CATEGORIES[category];
        let resolvedPhone = '';
        let resolvedUid = '';

        if (authPhone) {
          const acctSnap = await getDoc(doc(db, 'accounts', authPhone));
          if (!acctSnap.exists()) {
            res.status(401).json({ error: 'Account not found. Please log in again.' });
            return;
          }
          resolvedPhone = authPhone;
          const acctData = acctSnap.data() as Record<string, unknown>;
          resolvedUid =
            typeof acctData.uid === 'string' && acctData.uid
              ? acctData.uid.replace(/\D/g, '').slice(0, 12)
              : derivePlayerUid(authPhone);
        } else {
          // Pre-login forgot-password submission: accept submitted contact info without probing/leaking accounts
          resolvedPhone = String(req.body?.phone || '').replace(/\D/g, '').slice(0, 20);
          resolvedUid = String(req.body?.uid || '').replace(/\D/g, '').slice(0, 12);
        }

        const orderNumber = String(req.body?.orderNumber || '').trim().slice(0, 64);
        const rawAmount = Number(req.body?.amount ?? 0);
        const amount =
          Number.isFinite(rawAmount) && rawAmount >= 0 && rawAmount <= 100000000
            ? round2(rawAmount)
            : 0;
        const utr = String(req.body?.utr || '').trim().slice(0, 48);
        const orderTime = String(req.body?.orderTime || '').trim().slice(0, 40);
        const dateStr = String(req.body?.dateStr || '').trim().slice(0, 20);
        const dayStr = String(req.body?.dayStr || '').trim().slice(0, 20);

        const rawEntries = Array.isArray(req.body?.formEntries) ? req.body.formEntries : [];
        const formEntries: string[] = rawEntries
          .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 25)
          .map((s: string) => s.trim().slice(0, 300));

        // Strictly allow only local verified support upload URLs (blocks javascript:, data:, external URLs)
        const rawAttachments = Array.isArray(req.body?.attachmentUrls) ? req.body.attachmentUrls : [];
        const attachmentUrls: string[] = authPhone
          ? rawAttachments
              .filter(
                (x: unknown): x is string =>
                  typeof x === 'string' && SAFE_SUPPORT_UPLOAD_URL_REGEX.test(x.trim())
              )
              .slice(0, 12)
              .map((s: string) => s.trim())
          : [];

        const workOrderId = generateRecordId('wo');
        const payload = {
          id: workOrderId,
          phone: resolvedPhone,
          uid: resolvedUid,
          category,
          categoryLabel,
          status: 'Pending Review' as const,
          orderNumber,
          amount,
          utr,
          orderTime,
          dateStr,
          dayStr,
          formEntries,
          attachmentUrls,
          adminRemark: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(doc(db, 'support_work_orders', workOrderId), payload);

        if (authPhone) {
          await setDoc(doc(db, 'accounts', authPhone, 'work_orders', workOrderId), payload);
        }

        const createdSnap = await getDoc(doc(db, 'support_work_orders', workOrderId));
        const d = (createdSnap.data() as Record<string, unknown>) || {};
        const workOrder: WorkOrderRecord = {
          id: workOrderId,
          phone: resolvedPhone,
          uid: resolvedUid,
          category,
          categoryLabel,
          status: 'Pending Review',
          orderNumber,
          amount,
          utr,
          orderTime,
          dateStr,
          dayStr,
          formEntries,
          attachmentUrls,
          adminRemark: '',
          createdAt: formatTimestampValue(d.createdAt),
          updatedAt: formatTimestampValue(d.updatedAt),
        };

        res.status(201).json({
          message: 'Work order submitted successfully. Customer service will review it within 10 minutes.',
          workOrder,
        });
      } catch (err) {
        console.error('Create work order error:', err);
        res.status(500).json({ error: 'Failed to submit work order. Please try again.' });
      }
    }
  );

  app.get('/api/support/work-orders', async (req, res) => {
    try {
      const authPhone = await getOptionalAuthPhone(req);
      if (!authPhone) {
        res.status(401).json({ error: 'Please log in to view work order progress' });
        return;
      }

      const lookupId = typeof req.query.id === 'string' ? req.query.id.trim() : '';

      const mapWorkOrderDoc = (id: string, data: Record<string, unknown>): WorkOrderRecord => ({
        id: String(data.id || id),
        phone: typeof data.phone === 'string' ? data.phone : '',
        uid: typeof data.uid === 'string' ? data.uid : '',
        category: (data.category as WorkOrderCategory) || 'deposit_not_received',
        categoryLabel: String(data.categoryLabel || 'Support Request'),
        status: (data.status as WorkOrderRecord['status']) || 'Pending Review',
        orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : '',
        amount: typeof data.amount === 'number' ? data.amount : 0,
        utr: typeof data.utr === 'string' ? data.utr : '',
        orderTime: typeof data.orderTime === 'string' ? data.orderTime : '',
        dateStr: typeof data.dateStr === 'string' ? data.dateStr : '',
        dayStr: typeof data.dayStr === 'string' ? data.dayStr : '',
        formEntries: Array.isArray(data.formEntries)
          ? data.formEntries.filter((x): x is string => typeof x === 'string')
          : [],
        attachmentUrls: Array.isArray(data.attachmentUrls)
          ? data.attachmentUrls.filter(
              (x): x is string => typeof x === 'string' && SAFE_SUPPORT_UPLOAD_URL_REGEX.test(x)
            )
          : [],
        adminRemark: typeof data.adminRemark === 'string' ? data.adminRemark : '',
        createdAt: formatTimestampValue(data.createdAt),
        updatedAt: formatTimestampValue(data.updatedAt),
      });

      if (lookupId) {
        if (!/^[a-zA-Z0-9_\-]{8,64}$/.test(lookupId)) {
          res.json({ workOrders: [] });
          return;
        }
        const snap = await getDoc(doc(db, 'support_work_orders', lookupId));
        if (!snap.exists()) {
          res.json({ workOrders: [] });
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        // Strictly enforce resource ownership: callers can only read their own work orders
        if (data.phone !== authPhone) {
          res.json({ workOrders: [] });
          return;
        }
        res.json({
          workOrders: [mapWorkOrderDoc(snap.id, data)],
        });
        return;
      }

      if (!authPhone) {
        res.json({ workOrders: [] });
        return;
      }

      const q = query(
        collection(db, 'accounts', authPhone, 'work_orders'),
        where('phone', '==', authPhone),
        limit(50)
      );
      const snap = await getDocs(q);
      const sortedDocs = [...snap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      res.json({
        workOrders: sortedDocs.map((d) =>
          mapWorkOrderDoc(d.id, d.data() as Record<string, unknown>)
        ),
      });
    } catch (err) {
      console.error('List work orders error:', err);
      res.status(500).json({ error: 'Failed to load work order progress' });
    }
  });

  // =========================================================================
  // CUSTOMER SERVICE: ONLINE SERVICE LIVE CHAT (Authenticated & UID-owned)
  // =========================================================================
  app.post(
    '/api/support/chats/start',
    requireAuth,
    rateLimit('support-chat-start', 20, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const authPhone = req.authPhone!;
        const acctSnap = await getDoc(doc(db, 'accounts', authPhone));
        if (!acctSnap.exists()) {
          res.status(401).json({ error: 'Account not found. Please log in again.' });
          return;
        }
        const acctData = acctSnap.data() as Record<string, unknown>;
        const accountUid =
          typeof acctData.uid === 'string' && acctData.uid
            ? acctData.uid.replace(/\D/g, '')
            : derivePlayerUid(authPhone);

        const requestedUid = String(req.body?.uid || '').replace(/\D/g, '').trim();
        if (requestedUid && requestedUid !== accountUid) {
          res.status(403).json({ error: 'Please enter your own account UID to start support chat' });
          return;
        }

        const rawUid = accountUid;
        const phone = authPhone;
        const memberName =
          typeof acctData.memberName === 'string' ? acctData.memberName.slice(0, 32) : '';

        const chatId = `chat_${rawUid}`;
        const chatRef = doc(db, 'support_chats', chatId);
        const existingSnap = await getDoc(chatRef);
        const uidAutoMessageText = `UID: ${rawUid}`;

        if (!existingSnap.exists()) {
          await setDoc(chatRef, {
            chatId,
            uid: rawUid,
            phone,
            memberName,
            status: 'waiting_admin',
            lastMessage: uidAutoMessageText,
            unreadAdminCount: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const prev = existingSnap.data() as Record<string, unknown>;
          const prevUnread = typeof prev.unreadAdminCount === 'number' ? prev.unreadAdminCount : 0;
          if (prev.status !== 'resolved') {
            await updateDoc(chatRef, {
              phone,
              memberName: memberName || (typeof prev.memberName === 'string' ? prev.memberName : ''),
              status: 'waiting_admin',
              lastMessage: uidAutoMessageText,
              unreadAdminCount: Math.min(9999, prevUnread + 1),
              updatedAt: serverTimestamp(),
            });
          }
        }

        const uidMsgId = generateRecordId('msg');
        await setDoc(doc(db, 'support_chats', chatId, 'messages', uidMsgId), {
          chatId,
          id: uidMsgId,
          uid: rawUid,
          sender: 'user',
          text: uidAutoMessageText,
          attachmentUrl: '',
          attachmentName: '',
          createdAt: serverTimestamp(),
        });

        if (!existingSnap.exists()) {
          const sysMsgId = generateRecordId('sys');
          await setDoc(doc(db, 'support_chats', chatId, 'messages', sysMsgId), {
            chatId,
            id: sysMsgId,
            uid: rawUid,
            sender: 'system',
            text: 'Welcome to DMX CLUB Live Support. Your UID has been received. Please share your query and our customer service specialist will reply shortly.',
            attachmentUrl: '',
            attachmentName: '',
            createdAt: serverTimestamp(),
          });
        }

        const [chatSnap, msgsSnap] = await Promise.all([
          getDoc(chatRef),
          getDocs(
            query(
              collection(db, 'support_chats', chatId, 'messages'),
              where('chatId', '==', chatId),
              limit(150)
            )
          ),
        ]);

        const chatData = (chatSnap.data() as Record<string, unknown>) || {};
        const chat: SupportChatSession = {
          chatId,
          uid: rawUid,
          phone: typeof chatData.phone === 'string' ? chatData.phone : '',
          memberName: typeof chatData.memberName === 'string' ? chatData.memberName : '',
          status: (chatData.status as SupportChatSession['status']) || 'waiting_admin',
          lastMessage: typeof chatData.lastMessage === 'string' ? chatData.lastMessage : '',
          unreadAdminCount:
            typeof chatData.unreadAdminCount === 'number' ? chatData.unreadAdminCount : 0,
          createdAt: formatTimestampValue(chatData.createdAt),
          updatedAt: formatTimestampValue(chatData.updatedAt),
        };

        const sortedMsgs = [...msgsSnap.docs].sort(
          (a, b) => getTimestampMs(a.data().createdAt) - getTimestampMs(b.data().createdAt)
        );
        const messages: SupportChatMessage[] = sortedMsgs.map((m) => {
          const md = m.data() as Record<string, unknown>;
          return {
            id: String(md.id || m.id),
            chatId,
            uid: rawUid,
            sender: (md.sender as SupportChatMessage['sender']) || 'user',
            text: typeof md.text === 'string' ? md.text : '',
            attachmentUrl:
              typeof md.attachmentUrl === 'string' && SAFE_SUPPORT_UPLOAD_URL_REGEX.test(md.attachmentUrl)
                ? md.attachmentUrl
                : '',
            attachmentName: typeof md.attachmentName === 'string' ? md.attachmentName : '',
            createdAt: formatTimestampValue(md.createdAt),
          };
        });

        res.json({ chat, messages });
      } catch (err) {
        console.error('Start support chat error:', err);
        res.status(500).json({ error: 'Unable to start support chat right now. Please try again.' });
      }
    }
  );

  app.get('/api/support/chats/:uid/messages', async (req, res) => {
    try {
      const authPhone = await getOptionalAuthPhone(req);
      if (!authPhone) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const rawUid = String(req.params.uid || '').replace(/\D/g, '');
      if (!/^[0-9]{6,12}$/.test(rawUid)) {
        res.status(400).json({ error: 'Invalid UID' });
        return;
      }

      const acctSnap = await getDoc(doc(db, 'accounts', authPhone));
      const acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};
      const ownUid =
        typeof acctData.uid === 'string' && acctData.uid
          ? acctData.uid.replace(/\D/g, '')
          : derivePlayerUid(authPhone);
      if (rawUid !== ownUid) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const chatId = `chat_${rawUid}`;
      const chatRef = doc(db, 'support_chats', chatId);
      const chatSnap = await getDoc(chatRef);
      if (!chatSnap.exists()) {
        res.json({ chat: null, messages: [] });
        return;
      }

      const msgsSnap = await getDocs(
        query(
          collection(db, 'support_chats', chatId, 'messages'),
          where('chatId', '==', chatId),
          limit(150)
        )
      );

      const chatData = chatSnap.data() as Record<string, unknown>;
      const chat: SupportChatSession = {
        chatId,
        uid: rawUid,
        phone: typeof chatData.phone === 'string' ? chatData.phone : '',
        memberName: typeof chatData.memberName === 'string' ? chatData.memberName : '',
        status: (chatData.status as SupportChatSession['status']) || 'waiting_admin',
        lastMessage: typeof chatData.lastMessage === 'string' ? chatData.lastMessage : '',
        unreadAdminCount:
          typeof chatData.unreadAdminCount === 'number' ? chatData.unreadAdminCount : 0,
        createdAt: formatTimestampValue(chatData.createdAt),
        updatedAt: formatTimestampValue(chatData.updatedAt),
      };

      const sortedMsgs = [...msgsSnap.docs].sort(
        (a, b) => getTimestampMs(a.data().createdAt) - getTimestampMs(b.data().createdAt)
      );
      const messages: SupportChatMessage[] = sortedMsgs.map((m) => {
        const md = m.data() as Record<string, unknown>;
        return {
          id: String(md.id || m.id),
          chatId,
          uid: rawUid,
          sender: (md.sender as SupportChatMessage['sender']) || 'user',
          text: typeof md.text === 'string' ? md.text : '',
          attachmentUrl:
            typeof md.attachmentUrl === 'string' && SAFE_SUPPORT_UPLOAD_URL_REGEX.test(md.attachmentUrl)
              ? md.attachmentUrl
              : '',
          attachmentName: typeof md.attachmentName === 'string' ? md.attachmentName : '',
          createdAt: formatTimestampValue(md.createdAt),
        };
      });

      res.json({ chat, messages });
    } catch (err) {
      console.error('Get support chat messages error:', err);
      res.status(500).json({ error: 'Failed to load chat messages' });
    }
  });

  app.post(
    '/api/support/chats/:uid/messages',
    requireAuth,
    rateLimit('support-chat-send', 40, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const authPhone = req.authPhone!;
        const rawUid = String(req.params.uid || '').replace(/\D/g, '');
        if (!/^[0-9]{6,12}$/.test(rawUid)) {
          res.status(400).json({ error: 'Invalid UID' });
          return;
        }

        const acctSnap = await getDoc(doc(db, 'accounts', authPhone));
        const acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};
        const ownUid =
          typeof acctData.uid === 'string' && acctData.uid
            ? acctData.uid.replace(/\D/g, '')
            : derivePlayerUid(authPhone);
        if (rawUid !== ownUid) {
          res.status(403).json({ error: 'Forbidden' });
          return;
        }

        const text = String(req.body?.text || '').trim().slice(0, 1000);
        const rawAttachmentUrl = String(req.body?.attachmentUrl || '').trim().slice(0, 200);
        const attachmentUrl = SAFE_SUPPORT_UPLOAD_URL_REGEX.test(rawAttachmentUrl)
          ? rawAttachmentUrl
          : '';
        const attachmentName = String(req.body?.attachmentName || '').trim().slice(0, 120);

        if (!text && !attachmentUrl) {
          res.status(400).json({ error: 'Please enter a message or attach a valid image' });
          return;
        }

        const chatId = `chat_${rawUid}`;
        const chatRef = doc(db, 'support_chats', chatId);
        const chatSnap = await getDoc(chatRef);
        if (!chatSnap.exists()) {
          res.status(404).json({ error: 'Chat session not found. Please start chat again.' });
          return;
        }

        const prev = chatSnap.data() as Record<string, unknown>;
        const prevUnread = typeof prev.unreadAdminCount === 'number' ? prev.unreadAdminCount : 0;

        const msgId = generateRecordId('msg');
        await setDoc(doc(db, 'support_chats', chatId, 'messages', msgId), {
          chatId,
          id: msgId,
          uid: rawUid,
          sender: 'user',
          text,
          attachmentUrl,
          attachmentName,
          createdAt: serverTimestamp(),
        });

        if (prev.status !== 'resolved') {
          await updateDoc(chatRef, {
            status: 'waiting_admin',
            lastMessage: text || (attachmentName ? `[Attachment: ${attachmentName}]` : '[Attachment]'),
            unreadAdminCount: Math.min(9999, prevUnread + 1),
            updatedAt: serverTimestamp(),
          });
        }

        const createdSnap = await getDoc(doc(db, 'support_chats', chatId, 'messages', msgId));
        const md = (createdSnap.data() as Record<string, unknown>) || {};
        const message: SupportChatMessage = {
          id: msgId,
          chatId,
          uid: rawUid,
          sender: 'user',
          text,
          attachmentUrl,
          attachmentName,
          createdAt: formatTimestampValue(md.createdAt),
        };

        res.status(201).json({ message });
      } catch (err) {
        console.error('Send support chat message error:', err);
        res.status(500).json({ error: 'Failed to send message' });
      }
    }
  );

  // Ensure any existing Spin / Invite Wheel referrals are also present in Promotion subordinates
  // so Subordinate Data & Commission Details always include both Spin URL and Invitation URL referrals.
  const syncLegacyWheelReferralsToSubordinates = async (inviterPhone: string): Promise<void> => {
    try {
      const [wheelRefSnap, existingSubSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'accounts', inviterPhone, 'wheel_referrals'),
            where('inviterPhone', '==', inviterPhone),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(db, 'accounts', inviterPhone, 'subordinates'),
            where('inviterPhone', '==', inviterPhone),
            limit(500)
          )
        ),
      ]);

      if (wheelRefSnap.empty) return;
      const existingSubUids = new Set(existingSubSnap.docs.map((d) => d.id));

      for (const wDoc of wheelRefSnap.docs) {
        const wd = wDoc.data() as Record<string, unknown>;
        const subUid = String(wd.subUid || wDoc.id);
        if (!subUid || existingSubUids.has(subUid)) continue;

        const subPhone = typeof wd.subPhone === 'string' ? wd.subPhone : '';
        const subMemberName = String(wd.subMemberName || 'MEMBER');
        const maskedSubPhone =
          subPhone.length >= 6
            ? `${subPhone.slice(0, 2)}****${subPhone.slice(-4)}`
            : subPhone.length >= 2
              ? `${subPhone.slice(0, 1)}***${subPhone.slice(-1)}`
              : '';

        let depositCount = 0;
        let depositAmount = typeof wd.depositTotal === 'number' ? round2(wd.depositTotal) : 0;
        let firstDepositAmount = depositAmount;
        let firstDepositDateKey = '';
        let totalBet = typeof wd.betTotal === 'number' ? round2(wd.betTotal) : 0;
        const createdMs = getTimestampMs(wd.createdAt);
        const registeredDateKey = createdMs
          ? getIstDateKey(new Date(createdMs + 5.5 * 3600 * 1000))
          : getIstDateKey();
        let lastActivityDateKey = registeredDateKey;

        if (subPhone && /^[0-9]{5,20}$/.test(subPhone)) {
          try {
            const [subDepSnap, subAcctSnap] = await Promise.all([
              getDocs(
                query(
                  collection(db, 'accounts', subPhone, 'deposits'),
                  where('phone', '==', subPhone),
                  limit(200)
                )
              ),
              getDoc(doc(db, 'accounts', subPhone)),
            ]);

            const completedDeps = subDepSnap.docs
              .map((d) => d.data() as Record<string, unknown>)
              .filter((d) => String(d.status || '') === 'Completed')
              .sort((a, b) => getTimestampMs(a.createdAt) - getTimestampMs(b.createdAt));

            if (completedDeps.length > 0) {
              depositCount = completedDeps.length;
              depositAmount = round2(
                completedDeps.reduce(
                  (sum, d) => sum + (typeof d.amount === 'number' ? d.amount : 0),
                  0
                )
              );
              const firstDep = completedDeps[0];
              firstDepositAmount =
                typeof firstDep.amount === 'number' ? round2(firstDep.amount) : 0;
              const firstDepMs = getTimestampMs(firstDep.createdAt);
              firstDepositDateKey = firstDepMs
                ? getIstDateKey(new Date(firstDepMs + 5.5 * 3600 * 1000))
                : registeredDateKey;
              const latestDep = completedDeps[completedDeps.length - 1];
              const latestDepMs = getTimestampMs(latestDep.updatedAt || latestDep.createdAt);
              if (latestDepMs) {
                lastActivityDateKey = getIstDateKey(new Date(latestDepMs + 5.5 * 3600 * 1000));
              }
            } else {
              depositCount = 0;
              depositAmount = 0;
              firstDepositAmount = 0;
            }

            if (subAcctSnap.exists()) {
              const subAcct = subAcctSnap.data() as Record<string, unknown>;
              if (typeof subAcct.vipExp === 'number' && Number.isFinite(subAcct.vipExp)) {
                totalBet = Math.max(totalBet, round2(subAcct.vipExp));
              }
              if (!subAcct.referrerPhone) {
                await updateDoc(doc(db, 'accounts', subPhone), {
                  referrerPhone: inviterPhone,
                  updatedAt: serverTimestamp(),
                });
              }
            }
          } catch {
            // keep best-effort stats from wheel_referrals
          }
        }

        const commissionEarned = totalBet > 0 ? round2(totalBet * 0.006) : 0;
        await setDoc(doc(db, 'accounts', inviterPhone, 'subordinates', subUid), {
          inviterPhone,
          subUid,
          subPhoneMasked: maskedSubPhone,
          subMemberName,
          level: 1,
          registeredDateKey,
          depositCount,
          depositAmount,
          firstDepositAmount,
          firstDepositDateKey,
          totalBet,
          commissionEarned,
          lastActivityDateKey,
          createdAt: wd.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        existingSubUids.add(subUid);
      }
    } catch (syncErr) {
      console.warn('Legacy wheel referral subordinate sync skipped:', syncErr);
    }
  };

  // =========================================================================
  // PROMOTION (AGENCY): LIVE SUBORDINATES, STATS & INVITATION BONUS CLAIMS
  // =========================================================================
  app.get('/api/promotion/summary', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const acctSnap = await getDoc(doc(db, 'accounts', phone));
      if (!acctSnap.exists()) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }
      const acctData = acctSnap.data() as Record<string, unknown>;
      const uid =
        typeof acctData.uid === 'string' && acctData.uid ? acctData.uid : derivePlayerUid(phone);
      const agencyInviteCode =
        typeof acctData.agencyInviteCode === 'string' && acctData.agencyInviteCode
          ? acctData.agencyInviteCode
          : deriveAgencyInviteCode(uid);

      // Ensure user's unique invite code is indexed
      if (/^[0-9]{8,20}$/.test(agencyInviteCode)) {
        try {
          const codeRef = doc(db, 'invite_codes', agencyInviteCode);
          const codeSnap = await getDoc(codeRef);
          if (!codeSnap.exists()) {
            await setDoc(codeRef, {
              code: agencyInviteCode,
              ownerPhone: phone,
              ownerUid: uid,
              createdAt: serverTimestamp(),
            });
          }
        } catch {
          // ignore if already indexed
        }
      }

      await syncLegacyWheelReferralsToSubordinates(phone);

      const subSnap = await getDocs(
        query(
          collection(db, 'accounts', phone, 'subordinates'),
          where('inviterPhone', '==', phone),
          limit(500)
        )
      );

      const sortedDocs = [...subSnap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      const emptyBucket = (): PromotionStatsBucket => ({
        registerCount: 0,
        depositCount: 0,
        depositAmount: 0,
        firstDepositCount: 0,
        firstDepositAmount: 0,
        bettorsCount: 0,
        totalBet: 0,
      });

      const direct = emptyBucket();
      const team = emptyBucket();

      const nowIst = getIstNow();
      const yesterdayIst = new Date(nowIst.getTime() - 86400000);
      const yesterdayKey = getIstDateKey(yesterdayIst);
      const weekAgoIst = new Date(nowIst.getTime() - 7 * 86400000);
      const weekAgoKey = getIstDateKey(weekAgoIst);

      let yesterdayCommission = 0;
      let thisWeekCommission = 0;
      let totalRebateCommission = 0;
      let directRegisteredCount = 0;
      let depositQualifiedCount = 0;
      let fullyQualifiedCount = 0;
      const tierDepositCounts: Record<number, number> = {};
      for (const tierDef of INVITATION_BONUS_TIERS) {
        tierDepositCounts[tierDef.tier] = 0;
      }

      const subordinates: SubordinateItem[] = sortedDocs.map((d) => {
        const sd = d.data() as Record<string, unknown>;
        const level = typeof sd.level === 'number' ? sd.level : 1;
        const depositCount = typeof sd.depositCount === 'number' ? sd.depositCount : 0;
        const depositAmount = typeof sd.depositAmount === 'number' ? round2(sd.depositAmount) : 0;
        const firstDepositAmount =
          typeof sd.firstDepositAmount === 'number' ? round2(sd.firstDepositAmount) : 0;
        const totalBet = typeof sd.totalBet === 'number' ? round2(sd.totalBet) : 0;
        const commissionEarned =
          typeof sd.commissionEarned === 'number' ? round2(sd.commissionEarned) : 0;
        const lastActivityDateKey =
          typeof sd.lastActivityDateKey === 'string' ? sd.lastActivityDateKey : '';

        // Accumulate Team stats (levels 1..6)
        team.registerCount += 1;
        team.depositCount += depositCount;
        team.depositAmount = round2(team.depositAmount + depositAmount);
        if (firstDepositAmount > 0) {
          team.firstDepositCount += 1;
          team.firstDepositAmount = round2(team.firstDepositAmount + firstDepositAmount);
        }
        if (totalBet > 0) {
          team.bettorsCount += 1;
          team.totalBet = round2(team.totalBet + totalBet);
        }

        // Accumulate Direct stats (level 1 only)
        if (level === 1) {
          direct.registerCount += 1;
          direct.depositCount += depositCount;
          direct.depositAmount = round2(direct.depositAmount + depositAmount);
          if (firstDepositAmount > 0) {
            direct.firstDepositCount += 1;
            direct.firstDepositAmount = round2(direct.firstDepositAmount + firstDepositAmount);
          }
          if (totalBet > 0) {
            direct.bettorsCount += 1;
            direct.totalBet = round2(direct.totalBet + totalBet);
          }

          directRegisteredCount += 1;
          const qualifyingRecharge = Math.max(firstDepositAmount, depositAmount);
          if (qualifyingRecharge >= 300) {
            depositQualifiedCount += 1;
            fullyQualifiedCount += 1;
          }
          for (const tierDef of INVITATION_BONUS_TIERS) {
            if (qualifyingRecharge >= tierDef.minFirstDeposit) {
              tierDepositCounts[tierDef.tier] = (tierDepositCounts[tierDef.tier] || 0) + 1;
            }
          }
        }

        totalRebateCommission = round2(totalRebateCommission + commissionEarned);
        if (lastActivityDateKey === yesterdayKey) {
          yesterdayCommission = round2(yesterdayCommission + commissionEarned);
        }
        if (lastActivityDateKey && lastActivityDateKey >= weekAgoKey) {
          thisWeekCommission = round2(thisWeekCommission + commissionEarned);
        }

        return {
          subUid: String(sd.subUid || d.id),
          subPhoneMasked: String(sd.subPhoneMasked || ''),
          subMemberName: String(sd.subMemberName || 'MEMBER'),
          level,
          registeredDateKey: String(sd.registeredDateKey || ''),
          depositCount,
          depositAmount,
          firstDepositAmount,
          firstDepositDateKey: String(sd.firstDepositDateKey || ''),
          totalBet,
          commissionEarned,
          lastActivityDateKey,
          createdAt: formatTimestampValue(sd.createdAt),
        };
      });

      const claimedTiers = Array.isArray(acctData.claimedInvitationTiers)
        ? acctData.claimedInvitationTiers.filter((x): x is number => typeof x === 'number')
        : [];
      const totalInvitationBonusClaimed = INVITATION_BONUS_TIERS.reduce(
        (sum, t) => (claimedTiers.includes(t.tier) ? sum + t.bonus : sum),
        0
      );

      const response: PromotionSummaryResponse = {
        agencyInviteCode,
        yesterdayCommission,
        thisWeekCommission: round2(thisWeekCommission + totalInvitationBonusClaimed),
        totalCommission: round2(totalRebateCommission + totalInvitationBonusClaimed),
        direct,
        team,
        invitationProgress: {
          registeredCount: directRegisteredCount,
          depositQualifiedCount,
          fullyQualifiedCount,
          tierDepositCounts,
          claimedTiers,
          totalInvitationBonusClaimed,
        },
        subordinates,
      };

      res.json(response);
    } catch (err) {
      console.error('Promotion summary error:', err);
      res.status(500).json({ error: 'Failed to load promotion data' });
    }
  });

  app.post(
    '/api/promotion/claim-invitation-bonus',
    requireAuth,
    rateLimit('claim-invite-bonus', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const requestedTier = Number(req.body?.tier);
        const tierConfig = INVITATION_BONUS_TIERS.find((t) => t.tier === requestedTier);
        if (!tierConfig) {
          res.status(400).json({ error: 'Invalid invitation bonus tier' });
          return;
        }

        // Ensure any Spin / Invite Wheel referrals are synced into subordinates before verifying claim
        await syncLegacyWheelReferralsToSubordinates(phone);

        // Verify live direct invitees & per-tier recharge qualification from Firestore
        const subSnap = await getDocs(
          query(
            collection(db, 'accounts', phone, 'subordinates'),
            where('inviterPhone', '==', phone),
            limit(500)
          )
        );
        let registeredCount = 0;
        let qualifiedDepositCount = 0;
        for (const d of subSnap.docs) {
          const sd = d.data() as Record<string, unknown>;
          const level = typeof sd.level === 'number' ? sd.level : 1;
          if (level !== 1) continue;
          registeredCount += 1;
          const firstDep = typeof sd.firstDepositAmount === 'number' ? sd.firstDepositAmount : 0;
          const totalDep = typeof sd.depositAmount === 'number' ? sd.depositAmount : 0;
          if (Math.max(firstDep, totalDep) >= tierConfig.minFirstDeposit) {
            qualifiedDepositCount += 1;
          }
        }

        if (registeredCount < tierConfig.requiredUsers || qualifiedDepositCount < tierConfig.requiredUsers) {
          res.status(400).json({
            error: `Requires ${tierConfig.requiredUsers} invitee(s) with ₹${tierConfig.minFirstDeposit.toFixed(2)} recharge per person (currently ${qualifiedDepositCount}/${tierConfig.requiredUsers})`,
          });
          return;
        }

        const accountRef = doc(db, 'accounts', phone);
        let updatedClaimedTiers: number[] = [];

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const data = acctSnap.data() as Record<string, unknown>;
          const claimed = Array.isArray(data.claimedInvitationTiers)
            ? data.claimedInvitationTiers.filter((x): x is number => typeof x === 'number')
            : [];
          if (claimed.includes(tierConfig.tier)) {
            throw new Error('ALREADY_CLAIMED');
          }

          const currentBal = typeof data.balance === 'number' ? round2(data.balance) : 0;
          const nextBal = round2(currentBal + tierConfig.bonus);
          updatedClaimedTiers = [...claimed, tierConfig.tier];

          tx.update(accountRef, {
            balance: nextBal,
            claimedInvitationTiers: updatedClaimedTiers,
            updatedAt: serverTimestamp(),
          });

          const txId = `tx_inv_${tierConfig.tier}_${Date.now()}`;
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'Invitation Bonus',
            detail: `${tierConfig.title} Reward`,
            amount: tierConfig.bonus,
            direction: 'credit',
            remark: `Qualified ${tierConfig.requiredUsers} invitee(s) (₹${tierConfig.minFirstDeposit} recharge per person)`,
            createdAt: serverTimestamp(),
          });
        });

        const updatedAcctSnap = await getDoc(accountRef);
        const summary = buildAccountSummary(
          phone,
          (updatedAcctSnap.data() as Record<string, unknown>) || {}
        );

        res.json({
          message: `Received ₹${tierConfig.bonus.toFixed(2)} invitation bonus`,
          bonusAmount: tierConfig.bonus,
          account: summary,
          claimedTiers: updatedClaimedTiers,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ALREADY_CLAIMED') {
          res.status(409).json({ error: 'Invitation bonus already received' });
          return;
        }
        console.error('Claim invitation bonus error:', err);
        res.status(500).json({ error: 'Failed to claim invitation bonus' });
      }
    }
  );

  // =========================================================================
  // ACTIVITY: ATTENDANCE BONUS, RULES, HISTORY & BONUS DETAILS (SERVER-VERIFIED)
  // =========================================================================
  async function loadAttendanceSummaryForPhone(phone: string): Promise<AttendanceSummaryResponse> {
    const [acctSnap, depositsSnap, historySnap] = await Promise.all([
      getDoc(doc(db, 'accounts', phone)),
      getDocs(
        query(
          collection(db, 'accounts', phone, 'deposits'),
          where('phone', '==', phone),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(db, 'accounts', phone, 'attendance_history'),
          where('phone', '==', phone),
          limit(100)
        )
      ),
    ]);

    const acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};
    const istNow = getIstNow();
    const todayKey = getIstDateKey(istNow);
    const yesterdayKey = getIstDateKey(new Date(istNow.getTime() - 24 * 60 * 60 * 1000));

    let accumulatedDeposit = 0;
    for (const d of depositsSnap.docs) {
      const dd = d.data() as Record<string, unknown>;
      if (dd.status === 'Completed' && typeof dd.amount === 'number' && Number.isFinite(dd.amount)) {
        accumulatedDeposit = round2(accumulatedDeposit + dd.amount);
      }
    }

    const rawStreak =
      typeof acctData.attendanceStreak === 'number' && Number.isFinite(acctData.attendanceStreak)
        ? Math.max(0, Math.min(7, Math.floor(acctData.attendanceStreak)))
        : 0;
    const lastAttendanceDate =
      typeof acctData.lastAttendanceDate === 'string' ? acctData.lastAttendanceDate : '';
    const totalAttendanceBonus =
      typeof acctData.attendanceTotalBonus === 'number' &&
      Number.isFinite(acctData.attendanceTotalBonus)
        ? round2(acctData.attendanceTotalBonus)
        : 0;

    const checkedInToday = lastAttendanceDate === todayKey;
    const isConsecutive = checkedInToday || lastAttendanceDate === yesterdayKey;
    const streak = isConsecutive ? rawStreak : 0;
    const nextDay = checkedInToday
      ? Math.min(7, streak >= 7 ? 7 : streak + 1)
      : streak >= 7
      ? 1
      : streak + 1;

    const sortedHistoryDocs = [...historySnap.docs].sort(
      (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
    );
    const history: AttendanceHistoryRecord[] = sortedHistoryDocs.map((d) => {
      const hd = d.data() as Record<string, unknown>;
      return {
        id: String(hd.id || d.id),
        day: typeof hd.day === 'number' ? hd.day : 1,
        amount: typeof hd.amount === 'number' ? round2(hd.amount) : 0,
        dateKey: typeof hd.dateKey === 'string' ? hd.dateKey : '',
        createdAt: formatTimestampValue(hd.createdAt),
      };
    });

    return {
      streak,
      checkedInToday,
      accumulatedDeposit,
      totalAttendanceBonus,
      nextDay,
      history,
    };
  }

  app.get('/api/activity/attendance', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const summary = await loadAttendanceSummaryForPhone(phone);
      res.json(summary);
    } catch (err) {
      console.error('Get attendance summary error:', err);
      res.status(500).json({ error: 'Failed to load attendance data' });
    }
  });

  app.post(
    '/api/activity/attendance/check-in',
    requireAuth,
    rateLimit('attendance-checkin', 15, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const istNow = getIstNow();
        const todayKey = getIstDateKey(istNow);
        const yesterdayKey = getIstDateKey(new Date(istNow.getTime() - 24 * 60 * 60 * 1000));

        // Verify real completed deposit history from Firestore
        const depositsSnap = await getDocs(
          query(
            collection(db, 'accounts', phone, 'deposits'),
            where('phone', '==', phone),
            limit(500)
          )
        );

        let completedDepositCount = 0;
        let accumulatedDeposit = 0;
        for (const d of depositsSnap.docs) {
          const dd = d.data() as Record<string, unknown>;
          if (dd.status === 'Completed' && typeof dd.amount === 'number' && Number.isFinite(dd.amount) && dd.amount > 0) {
            completedDepositCount += 1;
            accumulatedDeposit = round2(accumulatedDeposit + dd.amount);
          }
        }

        const accountRef = doc(db, 'accounts', phone);
        let claimedDay = 1;
        let claimedBonus = 0;

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const data = acctSnap.data() as Record<string, unknown>;

          const lastDate =
            typeof data.lastAttendanceDate === 'string' ? data.lastAttendanceDate : '';
          if (lastDate === todayKey) {
            throw new Error('ALREADY_CHECKED_IN');
          }

          const rawStreak =
            typeof data.attendanceStreak === 'number' && Number.isFinite(data.attendanceStreak)
              ? Math.max(0, Math.min(7, Math.floor(data.attendanceStreak)))
              : 0;

          // Consecutive days: continues only if checked in yesterday; otherwise starts at Day 1
          const nextDay = lastDate === yesterdayKey ? (rawStreak >= 7 ? 1 : rawStreak + 1) : 1;
          const tier = ATTENDANCE_TIERS.find((t) => t.day === nextDay);
          if (!tier) {
            throw new Error('CONDITIONS_NOT_MET');
          }

          // Rule: Players with no deposit history cannot claim; deposit requirements must be met from day one
          if (completedDepositCount <= 0 || accumulatedDeposit < tier.requiredDeposit) {
            throw new Error('CONDITIONS_NOT_MET');
          }

          const currentBal = typeof data.balance === 'number' ? round2(data.balance) : 0;
          const prevTotalBonus =
            typeof data.attendanceTotalBonus === 'number' &&
            Number.isFinite(data.attendanceTotalBonus)
              ? round2(data.attendanceTotalBonus)
              : 0;

          claimedDay = nextDay;
          claimedBonus = tier.bonus;

          tx.update(accountRef, {
            balance: round2(currentBal + tier.bonus),
            attendanceStreak: nextDay,
            lastAttendanceDate: todayKey,
            attendanceTotalBonus: round2(prevTotalBonus + tier.bonus),
            updatedAt: serverTimestamp(),
          });

          const attId = generateRecordId('att');
          tx.set(doc(db, 'accounts', phone, 'attendance_history', attId), {
            phone,
            id: attId,
            day: nextDay,
            amount: tier.bonus,
            dateKey: todayKey,
            createdAt: serverTimestamp(),
          });

          const txId = generateRecordId('tx_att');
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'Attendance Bonus',
            detail: `Continuous attendance ${nextDay} Day`,
            amount: tier.bonus,
            direction: 'credit',
            remark: `Day ${nextDay} consecutive attendance reward`,
            createdAt: serverTimestamp(),
          });
        });

        const [updatedAcctSnap, attendance] = await Promise.all([
          getDoc(accountRef),
          loadAttendanceSummaryForPhone(phone),
        ]);
        const summary = buildAccountSummary(
          phone,
          (updatedAcctSnap.data() as Record<string, unknown>) || {}
        );

        res.json({
          message: `Attendance successful! Received ₹${claimedBonus.toFixed(2)}`,
          day: claimedDay,
          bonusAmount: claimedBonus,
          account: summary,
          attendance,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'CONDITIONS_NOT_MET') {
          res.status(400).json({
            code: 502,
            error: 'Error 502\nConditions not met',
          });
          return;
        }
        if (msg === 'ALREADY_CHECKED_IN') {
          res.status(409).json({
            error: 'Already checked in today',
          });
          return;
        }
        console.error('Attendance check-in error:', err);
        res.status(500).json({ error: 'Unable to complete attendance check-in' });
      }
    }
  );

  app.get('/api/activity/bonus-summary', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const istNow = getIstNow();
      const todayKey = getIstDateKey(istNow);
      const currentMonthKey = getIstMonthKey(istNow);

      await syncLegacyWheelReferralsToSubordinates(phone);

      const [acctSnap, txSnap, subSnap] = await Promise.all([
        getDoc(doc(db, 'accounts', phone)),
        getDocs(
          query(
            collection(db, 'accounts', phone, 'transactions'),
            where('phone', '==', phone),
            limit(300)
          )
        ),
        getDocs(
          query(
            collection(db, 'accounts', phone, 'subordinates'),
            where('inviterPhone', '==', phone),
            limit(500)
          )
        ),
      ]);

      const acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};
      const BONUS_TX_TYPES = new Set([
        'Attendance Bonus',
        'Invitation Bonus',
        'VIP Level Reward',
        'VIP Monthly Reward',
        'Deposit Gift',
        'One-Click rebate',
        'First Deposit Bonus',
        'Agent Salary',
      ]);

      const sortedTxDocs = [...txSnap.docs].sort(
        (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
      );

      let todayBonus = 0;
      let totalBonus = 0;
      const receivedBonuses: ReceivedBonusRecord[] = [];

      for (const d of sortedTxDocs) {
        const td = d.data() as Record<string, unknown>;
        const txType = String(td.type || '');
        const direction = String(td.direction || '');
        const amount = typeof td.amount === 'number' && Number.isFinite(td.amount) ? round2(td.amount) : 0;
        if (!BONUS_TX_TYPES.has(txType) || direction !== 'credit' || amount <= 0) continue;

        const createdAtStr = formatTimestampValue(td.createdAt);
        const dateKey = createdAtStr.slice(0, 10);

        totalBonus = round2(totalBonus + amount);
        if (dateKey === todayKey) {
          todayBonus = round2(todayBonus + amount);
        }

        receivedBonuses.push({
          id: String(td.id || d.id),
          type: txType,
          detail: String(td.detail || txType),
          amount,
          dateKey,
          createdAt: createdAtStr,
        });
      }

      // Build unified server-verified claimable bonuses list (synced 1:1 with Commission Details & VIP)
      const claimableBonuses: ClaimableBonusItem[] = [];

      // 1. Invitation Bonus Tiers (strictly excludes any tier already claimed on Commission Details OR here)
      const claimedInvitationTiers = Array.isArray(acctData.claimedInvitationTiers)
        ? acctData.claimedInvitationTiers.filter((x): x is number => typeof x === 'number')
        : [];

      let directRegisteredCount = 0;
      const tierDepositCounts: Record<number, number> = {};
      for (const tierDef of INVITATION_BONUS_TIERS) {
        tierDepositCounts[tierDef.tier] = 0;
      }

      for (const d of subSnap.docs) {
        const sd = d.data() as Record<string, unknown>;
        const level = typeof sd.level === 'number' ? sd.level : 1;
        if (level !== 1) continue;
        directRegisteredCount += 1;
        const firstDep = typeof sd.firstDepositAmount === 'number' ? sd.firstDepositAmount : 0;
        const totalDep = typeof sd.depositAmount === 'number' ? sd.depositAmount : 0;
        const qualifyingRecharge = Math.max(firstDep, totalDep);
        for (const tierDef of INVITATION_BONUS_TIERS) {
          if (qualifyingRecharge >= tierDef.minFirstDeposit) {
            tierDepositCounts[tierDef.tier] = (tierDepositCounts[tierDef.tier] || 0) + 1;
          }
        }
      }

      for (const tierDef of INVITATION_BONUS_TIERS) {
        if (claimedInvitationTiers.includes(tierDef.tier)) continue;
        const qualifiedCount = tierDepositCounts[tierDef.tier] || 0;
        if (
          directRegisteredCount >= tierDef.requiredUsers &&
          qualifiedCount >= tierDef.requiredUsers
        ) {
          claimableBonuses.push({
            id: `inv_tier_${tierDef.tier}`,
            kind: 'invitation',
            type: 'Invitation Bonus',
            title: tierDef.title,
            amount: tierDef.bonus,
            tier: tierDef.tier,
            dateKey: todayKey,
          });
        }
      }

      // 2. VIP Level-Up Rewards (only unlocked & unclaimed)
      const vipLevel =
        typeof acctData.vipLevel === 'number' && Number.isFinite(acctData.vipLevel)
          ? Math.max(0, Math.min(10, Math.floor(acctData.vipLevel)))
          : 0;
      const claimedLevelRewards = Array.isArray(acctData.claimedLevelRewards)
        ? acctData.claimedLevelRewards.filter((x): x is number => typeof x === 'number')
        : [];
      for (let lvl = 1; lvl <= vipLevel; lvl++) {
        if (claimedLevelRewards.includes(lvl)) continue;
        const cfg = VIP_LEVELS.find((v) => v.level === lvl);
        if (cfg && cfg.levelUpReward > 0) {
          claimableBonuses.push({
            id: `vip_lvl_${lvl}`,
            kind: 'vip_level',
            type: 'VIP Level Reward',
            title: `VIP ${lvl} Level-Up Bonus`,
            amount: cfg.levelUpReward,
            level: lvl,
            dateKey: todayKey,
          });
        }
      }

      // 3. VIP Monthly Reward (only if VIP3+ & not yet claimed this month)
      const claimedMonthlyRewardMonth =
        typeof acctData.claimedMonthlyRewardMonth === 'string'
          ? acctData.claimedMonthlyRewardMonth
          : '';
      if (vipLevel >= 3 && claimedMonthlyRewardMonth !== currentMonthKey) {
        const cfg = VIP_LEVELS.find((v) => v.level === vipLevel);
        if (cfg && cfg.monthlyReward > 0) {
          claimableBonuses.push({
            id: `vip_mon_${currentMonthKey}`,
            kind: 'vip_monthly',
            type: 'VIP Monthly Reward',
            title: `VIP ${vipLevel} Monthly Reward`,
            amount: cfg.monthlyReward,
            level: vipLevel,
            dateKey: todayKey,
          });
        }
      }

      const payload: ActivityBonusSummaryResponse = {
        todayBonus,
        totalBonus,
        receivedBonuses,
        claimableBonuses,
      };
      res.json(payload);
    } catch (err) {
      console.error('Activity bonus summary error:', err);
      res.status(500).json({ error: 'Failed to load bonus details' });
    }
  });

  // =========================================================================
  // INVITE WHEEL (SPIN GAME) — SERVER-AUTHORITATIVE RNG, DEDICATED REFERRALS,
  // 7-FRIEND DEPOSIT (>=200) + 3x TURNOVER (>=600), 72h/24h RESET,
  // ADMIN APPROVAL -> 10-MIN PROCESSING -> AUTO SUCCESS + Rs 1200 REQUIRED BET
  // =========================================================================

  /**
   * Automatically finalizes any admin-approved Wheel Cashouts whose 10-minute
   * Processing timer has elapsed: atomically sets status='Success', credits +500
   * to wallet balance, adds +1200 to requiredBet (cannot withdraw directly!),
   * and writes an append-only ledger transaction.
   */
  async function finalizeReadyWheelCashouts(phone: string): Promise<void> {
    try {
      const nowMs = Date.now();
      const q = query(
        collection(db, 'accounts', phone, 'wheel_cashouts'),
        where('phone', '==', phone),
        limit(50)
      );
      const snap = await getDocs(q);

      for (const d of snap.docs) {
        const wd = d.data() as Record<string, unknown>;
        const status = String(wd.status || '');
        const credited = Boolean(wd.credited);
        const completeAfterMs =
          typeof wd.completeAfterMs === 'number' && Number.isFinite(wd.completeAfterMs)
            ? wd.completeAfterMs
            : 0;

        if (status === 'Processing' && !credited && completeAfterMs > 0 && nowMs >= completeAfterMs) {
          const orderId = String(wd.id || d.id);
          const accountRef = doc(db, 'accounts', phone);
          const userCashoutRef = doc(db, 'accounts', phone, 'wheel_cashouts', orderId);
          const globalCashoutRef = doc(db, 'wheel_cashouts', orderId);
          const txId = generateRecordId('tx_wheel');
          const txRef = doc(db, 'accounts', phone, 'transactions', txId);

          try {
            await runTransaction(db, async (tx) => {
              const [acctSnap, uCashSnap, gCashSnap] = await Promise.all([
                tx.get(accountRef),
                tx.get(userCashoutRef),
                tx.get(globalCashoutRef),
              ]);
              if (!acctSnap.exists() || !uCashSnap.exists()) return;
              const uData = uCashSnap.data() as Record<string, unknown>;
              if (uData.status !== 'Processing' || Boolean(uData.credited)) return;

              const acctData = acctSnap.data() as Record<string, unknown>;
              const currentBalance =
                typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
                  ? round2(acctData.balance)
                  : 0;
              const currentRequiredBet =
                typeof acctData.requiredBet === 'number' && Number.isFinite(acctData.requiredBet)
                  ? round2(Math.max(0, acctData.requiredBet))
                  : 0;

              const payoutAmount = INVITE_WHEEL_CONFIG.TARGET_AMOUNT;
              const addedRequiredBet = INVITE_WHEEL_CONFIG.CASHOUT_WITHDRAW_REQUIRED_BET;

              tx.update(accountRef, {
                balance: round2(currentBalance + payoutAmount),
                requiredBet: round2(currentRequiredBet + addedRequiredBet),
                updatedAt: serverTimestamp(),
              });

              tx.update(userCashoutRef, {
                status: 'Success',
                credited: true,
                updatedAt: serverTimestamp(),
              });

              if (gCashSnap.exists()) {
                tx.update(globalCashoutRef, {
                  status: 'Success',
                  credited: true,
                  updatedAt: serverTimestamp(),
                });
              }

              tx.set(txRef, {
                phone,
                id: txId,
                type: 'Wheel Cash Out',
                detail: 'Invite Wheel ₹500 Cash Out',
                amount: payoutAmount,
                direction: 'credit',
                remark: `Order ${orderId} (₹${addedRequiredBet} bet required to withdraw)`,
                createdAt: serverTimestamp(),
              });
            });
          } catch (txErr) {
            console.warn(`Wheel cashout auto-finalize skipped for ${orderId}:`, txErr);
          }
        }
      }
    } catch (err) {
      console.warn('finalizeReadyWheelCashouts skipped:', err);
    }
  }

  function generateWheelCycleId(): string {
    return `cyc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  }

  async function loadInviteWheelStateForPhone(phone: string): Promise<InviteWheelStateResponse> {
    await finalizeReadyWheelCashouts(phone);

    const accountRef = doc(db, 'accounts', phone);
    let acctSnap = await getDoc(accountRef);
    if (!acctSnap.exists()) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    let data = acctSnap.data() as Record<string, unknown>;
    const nowMs = Date.now();
    const todayKey = getIstDateKey();

    const uid = (typeof data.uid === 'string' && data.uid) || derivePlayerUid(phone);
    const memberName =
      (typeof data.memberName === 'string' && data.memberName) || deriveMemberName(phone);
    const avatarId =
      typeof data.avatarId === 'string' && /^[a-zA-Z0-9_-]{1,24}$/.test(data.avatarId)
        ? data.avatarId
        : 'avatar_1';
    const wheelInviteCode = deriveWheelInviteCode(uid);

    // Ensure dedicated wheel invite code is indexed
    if (/^W[0-9]{6,12}$/.test(wheelInviteCode)) {
      try {
        const codeRef = doc(db, 'wheel_invite_codes', wheelInviteCode);
        const codeSnap = await getDoc(codeRef);
        if (!codeSnap.exists()) {
          await setDoc(codeRef, {
            code: wheelInviteCode,
            ownerPhone: phone,
            ownerUid: uid,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // non-fatal
      }
    }

    let cycleId = typeof data.wheelCycleId === 'string' ? data.wheelCycleId : '';
    let boxOpened = Boolean(data.wheelBoxOpened);
    let selectedBoxIndex =
      typeof data.wheelSelectedBoxIndex === 'number' ? data.wheelSelectedBoxIndex : -1;
    let boxAmounts = Array.isArray(data.wheelBoxAmounts)
      ? data.wheelBoxAmounts.filter((n): n is number => typeof n === 'number').slice(0, 4)
      : [];
    let currentAmount =
      typeof data.wheelAmount === 'number' && Number.isFinite(data.wheelAmount)
        ? round2(Math.min(INVITE_WHEEL_CONFIG.TARGET_AMOUNT, Math.max(0, data.wheelAmount)))
        : 0;
    let spinsAvailable =
      typeof data.wheelSpinsAvailable === 'number' && Number.isFinite(data.wheelSpinsAvailable)
        ? Math.max(0, Math.floor(data.wheelSpinsAvailable))
        : 0;
    let freeSpinUsedToday =
      typeof data.wheelFreeSpinUsedToday === 'string' ? data.wheelFreeSpinUsedToday : '';
    let cycleStartedAtMs =
      typeof data.wheelCycleStartedAtMs === 'number' ? data.wheelCycleStartedAtMs : 0;
    let cycleExpiresAtMs =
      typeof data.wheelCycleExpiresAtMs === 'number' ? data.wheelCycleExpiresAtMs : 0;
    let lastActivityAtMs =
      typeof data.wheelLastActivityAtMs === 'number' ? data.wheelLastActivityAtMs : 0;
    let qualifiedInvites =
      typeof data.wheelQualifiedInvites === 'number' ? Math.max(0, Math.floor(data.wheelQualifiedInvites)) : 0;
    let spinsUsedInCycle =
      typeof data.wheelSpinsUsedInCycle === 'number' ? Math.max(0, Math.floor(data.wheelSpinsUsedInCycle)) : 0;

    // Check cycle initialization, 72-hour expiration, OR 24-hour non-completion restart
    const isTaskCompleted =
      currentAmount >= INVITE_WHEEL_CONFIG.TARGET_AMOUNT &&
      qualifiedInvites >= INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS;
    const is72hExpired = boxOpened && cycleExpiresAtMs > 0 && nowMs >= cycleExpiresAtMs && !isTaskCompleted;
    const is24hRestart =
      boxOpened &&
      lastActivityAtMs > 0 &&
      nowMs - lastActivityAtMs >= INVITE_WHEEL_CONFIG.INACTIVITY_RESET_MS &&
      !isTaskCompleted;

    if (!cycleId || is72hExpired || is24hRestart) {
      cycleId = generateWheelCycleId();
      boxOpened = false;
      selectedBoxIndex = -1;
      boxAmounts = [];
      currentAmount = 0;
      spinsAvailable = 0;
      cycleStartedAtMs = 0;
      cycleExpiresAtMs = 0;
      lastActivityAtMs = 0;
      qualifiedInvites = 0;
      spinsUsedInCycle = 0;

      await updateDoc(accountRef, {
        wheelCycleId: cycleId,
        wheelBoxOpened: false,
        wheelSelectedBoxIndex: -1,
        wheelBoxAmounts: [],
        wheelAmount: 0,
        wheelSpinsAvailable: 0,
        wheelCycleStartedAtMs: 0,
        wheelCycleExpiresAtMs: 0,
        wheelLastActivityAtMs: 0,
        wheelQualifiedInvites: 0,
        wheelSpinsUsedInCycle: 0,
        updatedAt: serverTimestamp(),
      });
    } else if (boxOpened && freeSpinUsedToday !== todayKey && !isTaskCompleted) {
      // Grant 1 daily free spin at 00:00 IST reset while cycle is active
      spinsAvailable = Math.min(50, spinsAvailable + 1);
      freeSpinUsedToday = todayKey;
      await updateDoc(accountRef, {
        wheelSpinsAvailable: spinsAvailable,
        wheelFreeSpinUsedToday: todayKey,
        updatedAt: serverTimestamp(),
      });
    }

    // Evaluate dedicated Invite Wheel referrals (Deposit >= 200 AND 3x turnover = >= 600 valid bets)
    const refSnap = await getDocs(
      query(
        collection(db, 'accounts', phone, 'wheel_referrals'),
        where('inviterPhone', '==', phone),
        limit(100)
      )
    );

    const referrals: WheelReferralItem[] = [];
    let newlyAwardedSpins = 0;

    for (const rDoc of refSnap.docs) {
      const rd = rDoc.data() as Record<string, unknown>;
      const subUid = String(rd.subUid || rDoc.id);
      const subPhone = String(rd.subPhone || '');
      const subMemberName = String(rd.subMemberName || 'MEMBER');
      const refCycleId = String(rd.cycleId || '');
      let depositTotal = typeof rd.depositTotal === 'number' ? round2(rd.depositTotal) : 0;
      let betTotal = typeof rd.betTotal === 'number' ? round2(rd.betTotal) : 0;
      let qualified = Boolean(rd.qualified);
      let spinAwarded = Boolean(rd.spinAwarded);

      // Recompute live deposit & valid bet turnover for un-awarded referrals in this cycle
      if (subPhone && !spinAwarded && boxOpened && (refCycleId === cycleId || refCycleId === 'cyc_initial')) {
        try {
          const [subDepSnap, subAcctSnap] = await Promise.all([
            getDocs(
              query(
                collection(db, 'accounts', subPhone, 'deposits'),
                where('phone', '==', subPhone),
                limit(100)
              )
            ),
            getDoc(doc(db, 'accounts', subPhone)),
          ]);

          let liveDepSum = 0;
          for (const depDoc of subDepSnap.docs) {
            const depData = depDoc.data() as Record<string, unknown>;
            if (depData.status === 'Completed' && typeof depData.amount === 'number') {
              liveDepSum = round2(liveDepSum + depData.amount);
            }
          }

          let liveBetSum = 0;
          if (subAcctSnap.exists()) {
            const subAcctData = subAcctSnap.data() as Record<string, unknown>;
            if (typeof subAcctData.vipExp === 'number' && Number.isFinite(subAcctData.vipExp)) {
              liveBetSum = round2(subAcctData.vipExp);
            }
          }

          const meetsDeposit = liveDepSum >= INVITE_WHEEL_CONFIG.FRIEND_MIN_DEPOSIT;
          const meetsTurnover = liveBetSum >= INVITE_WHEEL_CONFIG.FRIEND_MIN_BET;
          const nowQualified = meetsDeposit && meetsTurnover;

          if (
            liveDepSum !== depositTotal ||
            liveBetSum !== betTotal ||
            nowQualified !== qualified
          ) {
            depositTotal = liveDepSum;
            betTotal = liveBetSum;
            qualified = nowQualified;
            if (nowQualified && !spinAwarded) {
              spinAwarded = true;
              newlyAwardedSpins += 1;
            }
            await updateDoc(doc(db, 'accounts', phone, 'wheel_referrals', subUid), {
              depositTotal,
              betTotal,
              qualified,
              spinAwarded,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (evalErr) {
          console.warn(`Wheel referral evaluation skipped for ${subUid}:`, evalErr);
        }
      }

      if (refCycleId === cycleId || refCycleId === 'cyc_initial') {
        referrals.push({
          subUid,
          subMemberName,
          depositTotal,
          betTotal,
          qualified,
          spinAwarded,
          createdAt: formatTimestampValue(rd.createdAt),
        });
      }
    }

    if (newlyAwardedSpins > 0 && boxOpened) {
      qualifiedInvites += newlyAwardedSpins;
      spinsAvailable = Math.min(50, spinsAvailable + newlyAwardedSpins);
      lastActivityAtMs = nowMs;
      await updateDoc(accountRef, {
        wheelQualifiedInvites: qualifiedInvites,
        wheelSpinsAvailable: spinsAvailable,
        wheelLastActivityAtMs: lastActivityAtMs,
        updatedAt: serverTimestamp(),
      });
    }

    // Load wheel records for active cycle & cashout history
    const [recSnap, cashSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'accounts', phone, 'wheel_records'),
          where('phone', '==', phone),
          limit(60)
        )
      ),
      getDocs(
        query(
          collection(db, 'accounts', phone, 'wheel_cashouts'),
          where('phone', '==', phone),
          limit(50)
        )
      ),
    ]);

    const records: WheelRecordItem[] = [...recSnap.docs]
      .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
      .map((d) => {
        const rd = d.data() as Record<string, unknown>;
        return {
          id: String(rd.id || d.id),
          cycleId: String(rd.cycleId || ''),
          memberName: String(rd.memberName || memberName),
          amount: typeof rd.amount === 'number' ? round2(rd.amount) : 0,
          source: (rd.source as WheelRecordSource) || 'free_spin',
          createdAt: formatTimestampValue(rd.createdAt),
        };
      })
      .filter((r) => r.cycleId === cycleId);

    const cashouts: WheelCashoutRecord[] = [...cashSnap.docs]
      .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
      .map((d) => {
        const cd = d.data() as Record<string, unknown>;
        return {
          id: String(cd.id || d.id),
          cycleId: String(cd.cycleId || ''),
          amount: typeof cd.amount === 'number' ? round2(cd.amount) : 500,
          status: (cd.status as WheelCashoutStatus) || 'Pending',
          rejectReason: typeof cd.rejectReason === 'string' ? cd.rejectReason : '',
          approvedAtMs: typeof cd.approvedAtMs === 'number' ? cd.approvedAtMs : 0,
          completeAfterMs: typeof cd.completeAfterMs === 'number' ? cd.completeAfterMs : 0,
          credited: Boolean(cd.credited),
          createdAt: formatTimestampValue(cd.createdAt),
          updatedAt: formatTimestampValue(cd.updatedAt),
        };
      });

    const remainingTo500 = round2(Math.max(0, INVITE_WHEEL_CONFIG.TARGET_AMOUNT - currentAmount));
    const canCashOut =
      boxOpened &&
      currentAmount >= INVITE_WHEEL_CONFIG.TARGET_AMOUNT &&
      qualifiedInvites >= INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS;

    // Refresh latest acctSnap timestamp if needed
    acctSnap = await getDoc(accountRef);
    data = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : data;

    return {
      cycleId,
      wheelInviteCode,
      memberName,
      avatarId,
      boxOpened,
      selectedBoxIndex,
      boxAmounts,
      currentAmount,
      remainingTo500,
      spinsAvailable,
      qualifiedInvites,
      requiredInvites: INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS,
      cycleStartedAtMs,
      cycleExpiresAtMs,
      inactivityResetAtMs:
        lastActivityAtMs > 0 ? lastActivityAtMs + INVITE_WHEEL_CONFIG.INACTIVITY_RESET_MS : 0,
      serverNowMs: Date.now(),
      canCashOut,
      records,
      referrals,
      cashouts,
    };
  }

  app.get(
    '/api/wheel/state',
    requireAuth,
    rateLimit('wheel-state', 40, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const state = await loadInviteWheelStateForPhone(req.authPhone!);
        res.json(state);
      } catch (err) {
        console.error('Get wheel state error:', err);
        res.status(500).json({ error: 'Failed to load Invite Wheel' });
      }
    }
  );

  app.post(
    '/api/wheel/open-box',
    requireAuth,
    rateLimit('wheel-open-box', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const boxIndex = Math.floor(Number(req.body?.boxIndex));
        if (!Number.isInteger(boxIndex) || boxIndex < 0 || boxIndex > 3) {
          res.status(400).json({ error: 'Invalid gift box selection' });
          return;
        }

        // Ensure cycle exists / expired cycles are reset before opening
        await loadInviteWheelStateForPhone(phone);

        // Server-authoritative cryptographically secure RNG:
        // Chosen box: Rs 477.00 - Rs 481.00
        // Other 3 boxes: one 300-400, one 200-300, one 400-480 (shuffled)
        const chosenAmount = round2(crypto.randomInt(47700, 48101) / 100);
        const decoyAmounts = [
          round2(crypto.randomInt(30000, 40001) / 100),
          round2(crypto.randomInt(20000, 30001) / 100),
          round2(crypto.randomInt(40000, 48001) / 100),
        ];
        // Fisher-Yates shuffle on decoy amounts using crypto.randomInt
        for (let i = decoyAmounts.length - 1; i > 0; i--) {
          const j = crypto.randomInt(0, i + 1);
          [decoyAmounts[i], decoyAmounts[j]] = [decoyAmounts[j], decoyAmounts[i]];
        }

        const boxAmounts: number[] = [];
        let decoyCursor = 0;
        for (let idx = 0; idx < 4; idx++) {
          if (idx === boxIndex) {
            boxAmounts.push(chosenAmount);
          } else {
            boxAmounts.push(decoyAmounts[decoyCursor++]);
          }
        }

        const nowMs = Date.now();
        const expiresAtMs = nowMs + INVITE_WHEEL_CONFIG.CYCLE_DURATION_MS;
        const todayKey = getIstDateKey();
        const accountRef = doc(db, 'accounts', phone);
        const recId = generateRecordId('wrec_box');

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const d = acctSnap.data() as Record<string, unknown>;
          if (Boolean(d.wheelBoxOpened)) {
            throw new Error('BOX_ALREADY_OPENED');
          }

          const activeCycleId =
            typeof d.wheelCycleId === 'string' && d.wheelCycleId.length >= 4
              ? d.wheelCycleId
              : generateWheelCycleId();
          const memberName =
            (typeof d.memberName === 'string' && d.memberName) || deriveMemberName(phone);

          tx.update(accountRef, {
            wheelCycleId: activeCycleId,
            wheelBoxOpened: true,
            wheelSelectedBoxIndex: boxIndex,
            wheelBoxAmounts: boxAmounts,
            wheelAmount: chosenAmount,
            wheelSpinsAvailable: 1,
            wheelFreeSpinUsedToday: todayKey,
            wheelCycleStartedAtMs: nowMs,
            wheelCycleExpiresAtMs: expiresAtMs,
            wheelLastActivityAtMs: nowMs,
            wheelQualifiedInvites: 0,
            wheelSpinsUsedInCycle: 0,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'accounts', phone, 'wheel_records', recId), {
            phone,
            id: recId,
            cycleId: activeCycleId,
            memberName,
            amount: chosenAmount,
            source: 'gift_box',
            createdAt: serverTimestamp(),
          });
        });

        const state = await loadInviteWheelStateForPhone(phone);
        res.json({
          chosenAmount,
          boxAmounts,
          selectedBoxIndex: boxIndex,
          state,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'BOX_ALREADY_OPENED') {
          res.status(409).json({ error: 'Gift box already opened for this round' });
          return;
        }
        console.error('Open wheel gift box error:', err);
        res.status(500).json({ error: 'Unable to open gift box' });
      }
    }
  );

  app.post(
    '/api/wheel/spin',
    requireAuth,
    rateLimit('wheel-spin', 15, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        await loadInviteWheelStateForPhone(phone);

        const accountRef = doc(db, 'accounts', phone);
        const recId = generateRecordId('wrec_spin');
        let rewardAmount = 0;
        let newTotal = 0;
        let spinSource: WheelRecordSource = 'free_spin';

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const d = acctSnap.data() as Record<string, unknown>;

          if (!Boolean(d.wheelBoxOpened)) {
            throw new Error('OPEN_BOX_FIRST');
          }

          const spinsAvailable =
            typeof d.wheelSpinsAvailable === 'number' ? Math.floor(d.wheelSpinsAvailable) : 0;
          if (spinsAvailable <= 0) {
            throw new Error('NO_SPINS_LEFT');
          }

          const currentAmount =
            typeof d.wheelAmount === 'number' && Number.isFinite(d.wheelAmount)
              ? round2(d.wheelAmount)
              : 0;
          const qualifiedInvites =
            typeof d.wheelQualifiedInvites === 'number'
              ? Math.max(0, Math.floor(d.wheelQualifiedInvites))
              : 0;
          const spinsUsedInCycle =
            typeof d.wheelSpinsUsedInCycle === 'number'
              ? Math.max(0, Math.floor(d.wheelSpinsUsedInCycle))
              : 0;
          const cycleId =
            typeof d.wheelCycleId === 'string' && d.wheelCycleId.length >= 4
              ? d.wheelCycleId
              : generateWheelCycleId();
          const memberName =
            (typeof d.memberName === 'string' && d.memberName) || deriveMemberName(phone);

          const remaining = round2(Math.max(0, INVITE_WHEEL_CONFIG.TARGET_AMOUNT - currentAmount));

          if (remaining <= 0) {
            throw new Error('ALREADY_REACHED_500');
          }

          // Server-authoritative RNG:
          // - Initial / Free spin (no qualified invites yet OR first spin): Rs 0.20 to Rs 0.30
          // - Qualified invite spins: smoothly progresses so Rs 500.00 is ONLY reached once 7 qualified friends complete deposit 200 + 3x turnover!
          if (spinsUsedInCycle === 0 || qualifiedInvites === 0) {
            spinSource = 'free_spin';
            const rawFree = round2(crypto.randomInt(20, 31) / 100);
            // Strictly never allow free spins alone to hit 500
            const maxAllowedWithoutFriends = round2(Math.max(0, 499.0 - currentAmount));
            rewardAmount = round2(Math.min(rawFree, maxAllowedWithoutFriends));
          } else {
            spinSource = 'invite_spin';
            if (
              qualifiedInvites >= INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS &&
              spinsAvailable <= 1
            ) {
              // 7th qualified friend's final spin hits exact Rs 500.00!
              rewardAmount = remaining;
            } else {
              const friendsLeft = Math.max(
                1,
                INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS - qualifiedInvites + (spinsAvailable - 1)
              );
              const avgChunk = remaining / (friendsLeft + 1);
              const minPaise = Math.max(50, Math.floor(avgChunk * 70));
              const maxPaise = Math.max(minPaise + 10, Math.floor(avgChunk * 115));
              const rawInvite = round2(crypto.randomInt(minPaise, maxPaise + 1) / 100);
              // Keep strictly below 500 until all 7 qualified friends complete
              const cap =
                qualifiedInvites >= INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS
                  ? remaining
                  : round2(Math.max(0.2, remaining - 0.5));
              rewardAmount = round2(Math.min(rawInvite, cap));
            }
          }

          newTotal = round2(
            Math.min(INVITE_WHEEL_CONFIG.TARGET_AMOUNT, currentAmount + rewardAmount)
          );

          tx.update(accountRef, {
            wheelAmount: newTotal,
            wheelSpinsAvailable: Math.max(0, spinsAvailable - 1),
            wheelSpinsUsedInCycle: spinsUsedInCycle + 1,
            wheelLastActivityAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'accounts', phone, 'wheel_records', recId), {
            phone,
            id: recId,
            cycleId,
            memberName,
            amount: rewardAmount,
            source: spinSource,
            createdAt: serverTimestamp(),
          });
        });

        // Map reward to wheel visual segment index:
        // 0: ₹500, 1: ₹80, 2: ₹20, 3: ₹30, 4: ₹50, 5: ₹0-10, 6: ₹5, 7: ₹10
        let targetSegmentIndex = 5; // ₹0-10 for 0.20–0.30 and small invite rewards
        if (rewardAmount >= 15) targetSegmentIndex = 2; // ₹20
        else if (rewardAmount >= 8) targetSegmentIndex = 7; // ₹10
        else if (rewardAmount >= 4) targetSegmentIndex = 6; // ₹5

        const state = await loadInviteWheelStateForPhone(phone);
        res.json({
          rewardAmount,
          newTotal,
          targetSegmentIndex,
          state,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'OPEN_BOX_FIRST') {
          res.status(400).json({ error: 'Please open a gift box first' });
          return;
        }
        if (msg === 'NO_SPINS_LEFT') {
          res.status(400).json({ error: 'No spins remaining. Invite friends to get more spins!' });
          return;
        }
        if (msg === 'ALREADY_REACHED_500') {
          res.status(400).json({ error: 'Target ₹500.00 already reached! Click CASH OUT.' });
          return;
        }
        console.error('Wheel spin error:', err);
        res.status(500).json({ error: 'Unable to complete spin' });
      }
    }
  );

  app.post(
    '/api/wheel/cashout',
    requireAuth,
    rateLimit('wheel-cashout', 6, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        await loadInviteWheelStateForPhone(phone);

        const accountRef = doc(db, 'accounts', phone);
        const orderId = generateRecordId('wco');
        const userCashoutRef = doc(db, 'accounts', phone, 'wheel_cashouts', orderId);
        const globalCashoutRef = doc(db, 'wheel_cashouts', orderId);
        const nextCycleId = generateWheelCycleId();

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          const d = acctSnap.data() as Record<string, unknown>;

          const currentAmount =
            typeof d.wheelAmount === 'number' && Number.isFinite(d.wheelAmount)
              ? round2(d.wheelAmount)
              : 0;
          const qualifiedInvites =
            typeof d.wheelQualifiedInvites === 'number'
              ? Math.floor(d.wheelQualifiedInvites)
              : 0;

          if (currentAmount < INVITE_WHEEL_CONFIG.TARGET_AMOUNT) {
            throw new Error(
              `NEED_MORE:${round2(INVITE_WHEEL_CONFIG.TARGET_AMOUNT - currentAmount).toFixed(2)}`
            );
          }
          if (qualifiedInvites < INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS) {
            throw new Error(
              `NEED_FRIENDS:${INVITE_WHEEL_CONFIG.REQUIRED_FRIENDS - qualifiedInvites}`
            );
          }

          const uid = (typeof d.uid === 'string' && d.uid) || derivePlayerUid(phone);
          const memberName =
            (typeof d.memberName === 'string' && d.memberName) || deriveMemberName(phone);
          const completedCycleId =
            typeof d.wheelCycleId === 'string' && d.wheelCycleId.length >= 4
              ? d.wheelCycleId
              : 'cyc_completed';

          const cashoutPayload = {
            id: orderId,
            phone,
            uid,
            memberName,
            cycleId: completedCycleId,
            amount: INVITE_WHEEL_CONFIG.TARGET_AMOUNT,
            status: 'Pending',
            rejectReason: '',
            approvedAtMs: 0,
            completeAfterMs: 0,
            credited: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };

          tx.set(userCashoutRef, cashoutPayload);
          tx.set(globalCashoutRef, cashoutPayload);

          // Reset wheel cycle cleanly so user starts a fresh round next time
          tx.update(accountRef, {
            wheelCycleId: nextCycleId,
            wheelBoxOpened: false,
            wheelSelectedBoxIndex: -1,
            wheelBoxAmounts: [],
            wheelAmount: 0,
            wheelSpinsAvailable: 0,
            wheelCycleStartedAtMs: 0,
            wheelCycleExpiresAtMs: 0,
            wheelLastActivityAtMs: 0,
            wheelQualifiedInvites: 0,
            wheelSpinsUsedInCycle: 0,
            updatedAt: serverTimestamp(),
          });
        });

        const state = await loadInviteWheelStateForPhone(phone);
        res.status(201).json({
          message: 'Cash out submitted! Status is Pending admin approval.',
          orderId,
          state,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.startsWith('NEED_MORE:')) {
          const left = msg.split(':')[1];
          res.status(400).json({ error: `Only ₹${left} left to reach ₹500.00 cash out` });
          return;
        }
        if (msg.startsWith('NEED_FRIENDS:')) {
          const left = msg.split(':')[1];
          res.status(400).json({
            error: `Invite ${left} more qualified friend(s) (₹200 deposit + 3x bet) to cash out`,
          });
          return;
        }
        console.error('Wheel cashout error:', err);
        res.status(500).json({ error: 'Unable to submit cash out request' });
      }
    }
  );

  // Server-only Admin Review route for Wheel Cash Out Approval / Rejection
  // Protected by X-Internal-Secret (browser clients CANNOT invoke this)
  app.post('/api/internal/wheel-cashout/review', async (req, res) => {
    if (!(await hasValidInternalOrAdminAuth(req))) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    try {
      const phone = String(req.body?.phone || '').replace(/\D/g, '');
      const orderId = String(req.body?.orderId || '').trim();
      const action = String(req.body?.action || '').toLowerCase();
      const rejectReason = String(req.body?.rejectReason || '')
        .trim()
        .slice(0, 200);

      if (!/^[0-9]{5,20}$/.test(phone) || !/^[a-zA-Z0-9_-]{8,64}$/.test(orderId)) {
        res.status(400).json({ error: 'Invalid phone or orderId' });
        return;
      }
      if (action !== 'approve' && action !== 'reject') {
        res.status(400).json({ error: 'Action must be approve or reject' });
        return;
      }
      if (action === 'reject' && rejectReason.length < 3) {
        res.status(400).json({ error: 'Reject reason is required (min 3 characters)' });
        return;
      }

      const userCashoutRef = doc(db, 'accounts', phone, 'wheel_cashouts', orderId);
      const globalCashoutRef = doc(db, 'wheel_cashouts', orderId);
      const nowMs = Date.now();
      const completeAfterMs = nowMs + INVITE_WHEEL_CONFIG.APPROVAL_PROCESSING_MS;

      await runTransaction(db, async (tx) => {
        const [uSnap, gSnap] = await Promise.all([
          tx.get(userCashoutRef),
          tx.get(globalCashoutRef),
        ]);
        if (!uSnap.exists()) throw new Error('ORDER_NOT_FOUND');
        const uData = uSnap.data() as Record<string, unknown>;
        const currentStatus = String(uData.status || '');
        if (currentStatus === 'Success' || currentStatus === 'Rejected') {
          throw new Error('ORDER_ALREADY_FINAL');
        }

        const updates =
          action === 'approve'
            ? {
                status: 'Processing',
                rejectReason: '',
                approvedAtMs: nowMs,
                completeAfterMs,
                updatedAt: serverTimestamp(),
              }
            : {
                status: 'Rejected',
                rejectReason,
                updatedAt: serverTimestamp(),
              };

        tx.update(userCashoutRef, updates);
        if (gSnap.exists()) {
          tx.update(globalCashoutRef, updates);
        }
      });

      res.json({
        ok: true,
        orderId,
        status: action === 'approve' ? 'Processing' : 'Rejected',
        completeAfterMs: action === 'approve' ? completeAfterMs : 0,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ORDER_NOT_FOUND') {
        res.status(404).json({ error: 'Cashout order not found' });
        return;
      }
      if (msg === 'ORDER_ALREADY_FINAL') {
        res.status(409).json({ error: 'Cashout order is already finalized' });
        return;
      }
      console.error('Admin wheel cashout review error:', err);
      res.status(500).json({ error: 'Failed to update wheel cashout status' });
    }
  });

  // =========================================================================
  // DEPOSIT WHEEL SPIN (Server-Authoritative Deposit Tiers + 50/50 ₹5 / ₹20 RNG)
  // =========================================================================
  const depositWheelLocks = new Map<string, Promise<unknown>>();
  const withDepositWheelLock = <T,>(phone: string, fn: () => Promise<T>): Promise<T> => {
    const prev = depositWheelLocks.get(phone) || Promise.resolve();
    const next = prev.then(fn, fn);
    const tracked = next.then(
      () => {
        if (depositWheelLocks.get(phone) === tracked) depositWheelLocks.delete(phone);
      },
      () => {
        if (depositWheelLocks.get(phone) === tracked) depositWheelLocks.delete(phone);
      }
    );
    depositWheelLocks.set(phone, tracked);
    return next;
  };

  const loadDepositWheelStateForPhone = async (
    phone: string
  ): Promise<DepositWheelStateResponse> => {
    const todayKey = getIstDateKey();
    const accountRef = doc(db, 'accounts', phone);
    const [acctSnap, depSnap, recSnap] = await Promise.all([
      getDoc(accountRef),
      getDocs(
        query(
          collection(db, 'accounts', phone, 'deposits'),
          where('phone', '==', phone),
          limit(300)
        )
      ),
      getDocs(
        query(
          collection(db, 'accounts', phone, 'deposit_wheel_records'),
          where('phone', '==', phone),
          limit(200)
        )
      ),
    ]);

    const acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};

    let todayRechargeAmount = 0;
    for (const d of depSnap.docs) {
      const dd = d.data() as Record<string, unknown>;
      const status = String(dd.status || '');
      if (status !== 'Completed' && status !== 'Success') continue;
      const amt = typeof dd.amount === 'number' && Number.isFinite(dd.amount) ? round2(dd.amount) : 0;
      if (amt <= 0) continue;
      const depMs = getTimestampMs(dd.updatedAt || dd.createdAt);
      if (!depMs) continue;
      const depIstKey = getIstDateKey(new Date(depMs + 5.5 * 3600 * 1000));
      if (depIstKey === todayKey) {
        todayRechargeAmount = round2(todayRechargeAmount + amt);
      }
    }

    let spinsTotalToday = 0;
    for (const tier of DEPOSIT_WHEEL_TIERS) {
      if (todayRechargeAmount >= tier.depositAmount) {
        spinsTotalToday += tier.spins;
      }
    }

    const sortedRecs = [...recSnap.docs].sort(
      (a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt)
    );
    const history: DepositWheelRecordItem[] = sortedRecs.map((r) => {
      const rd = r.data() as Record<string, unknown>;
      return {
        id: String(rd.id || r.id),
        spinTime: formatTimestampValue(rd.createdAt),
        rewardType: String(rd.rewardType || 'Amount reward'),
        prizeAmount:
          typeof rd.prizeAmount === 'number' && Number.isFinite(rd.prizeAmount)
            ? round2(rd.prizeAmount)
            : 0,
        dateKey: String(rd.dateKey || ''),
      };
    });

    const recordsUsedToday = history.filter((h) => h.dateKey === todayKey).length;
    const acctDateKey =
      typeof acctData.depositWheelDateKey === 'string' ? acctData.depositWheelDateKey : '';
    const acctSpinsUsed =
      acctDateKey === todayKey && typeof acctData.depositWheelSpinsUsedToday === 'number'
        ? Math.max(0, Math.floor(acctData.depositWheelSpinsUsedToday))
        : 0;
    const spinsUsedToday = Math.max(recordsUsedToday, acctSpinsUsed);
    const spinsAvailable = Math.max(0, spinsTotalToday - spinsUsedToday);

    return {
      todayDateKey: todayKey,
      todayRechargeAmount,
      spinsAvailable,
      spinsTotalToday,
      spinsUsedToday,
      serverNowMs: Date.now(),
      history,
    };
  };

  app.get(
    '/api/deposit-wheel/state',
    requireAuth,
    rateLimit('deposit-wheel-state', 40, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const state = await loadDepositWheelStateForPhone(req.authPhone!);
        res.json(state);
      } catch (err) {
        console.error('Get deposit wheel state error:', err);
        res.status(500).json({ error: 'Failed to load Wheel Spin' });
      }
    }
  );

  app.post(
    '/api/deposit-wheel/spin',
    requireAuth,
    rateLimit('deposit-wheel-spin', 15, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const outcome = await withDepositWheelLock(phone, async () => {
          const preState = await loadDepositWheelStateForPhone(phone);
          const todayKey = preState.todayDateKey;
          if (preState.spinsAvailable <= 0) {
            throw new Error('NO_SPINS_LEFT');
          }

          const accountRef = doc(db, 'accounts', phone);
          const recId = generateRecordId('dwrec');
          const txId = generateRecordId('tx_dwheel');

          // Strict server-side cryptographic 50/50 RNG between ₹5 (index 0) and ₹20 (index 1)
          const isTwenty = crypto.randomInt(0, 2) === 1;
          const rewardAmount: 5 | 20 = isTwenty ? 20 : 5;
          const targetSegmentIndex = isTwenty ? 1 : 0;

          await runTransaction(db, async (tx) => {
            const acctSnap = await tx.get(accountRef);
            if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
            const d = acctSnap.data() as Record<string, unknown>;

            const acctDateKey =
              typeof d.depositWheelDateKey === 'string' ? d.depositWheelDateKey : '';
            const acctSpinsUsed =
              acctDateKey === todayKey && typeof d.depositWheelSpinsUsedToday === 'number'
                ? Math.max(0, Math.floor(d.depositWheelSpinsUsedToday))
                : 0;
            const spinsUsedToday = Math.max(preState.spinsUsedToday, acctSpinsUsed);
            if (spinsUsedToday >= preState.spinsTotalToday) {
              throw new Error('NO_SPINS_LEFT');
            }

            const currentBalance =
              typeof d.balance === 'number' && Number.isFinite(d.balance) ? round2(d.balance) : 0;
            const currentReqBet =
              typeof d.requiredBet === 'number' && Number.isFinite(d.requiredBet)
                ? round2(Math.max(0, d.requiredBet))
                : 0;

            tx.update(accountRef, {
              balance: round2(currentBalance + rewardAmount),
              requiredBet: round2(currentReqBet + rewardAmount),
              depositWheelDateKey: todayKey,
              depositWheelSpinsUsedToday: spinsUsedToday + 1,
              updatedAt: serverTimestamp(),
            });

            tx.set(doc(db, 'accounts', phone, 'deposit_wheel_records', recId), {
              id: recId,
              phone,
              dateKey: todayKey,
              rewardType: 'Amount reward',
              prizeAmount: rewardAmount,
              createdAt: serverTimestamp(),
            });

            tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
              phone,
              id: txId,
              type: 'Wheel Spin Reward',
              detail: 'Amount reward',
              amount: rewardAmount,
              direction: 'credit',
              remark: `Wheel Spin reward ₹${rewardAmount.toFixed(2)}`,
              createdAt: serverTimestamp(),
            });
          });

          const [freshAcctSnap, freshState] = await Promise.all([
            getDoc(accountRef),
            loadDepositWheelStateForPhone(phone),
          ]);
          const account = buildAccountSummary(
            phone,
            (freshAcctSnap.data() as Record<string, unknown>) || {}
          );

          return {
            rewardAmount,
            targetSegmentIndex,
            account,
            state: freshState,
          };
        });

        res.json(outcome);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'NO_SPINS_LEFT') {
          res.status(400).json({
            error: 'No spins remaining today. Deposit ₹500 or more to earn spins.',
          });
          return;
        }
        console.error('Deposit wheel spin error:', err);
        res.status(500).json({ error: 'Unable to spin right now' });
      }
    }
  );

  // =========================================================================
  // WINGO OFFICIAL LIVE RESULT SYNC ENGINE (30s, 1m, 3m, 5m — ZERO SIMULATION)
  // =========================================================================
  const IST_OFFSET_MS = 5.5 * 3600 * 1000;
  // Keep only the latest 2 pages (20 sessions) of WinGo history & DB records
  const LIVE_WINGO_MAX_HISTORY = 20;
  const WINGO_USER_DB_RETENTION_LIMIT = 20;
  const LIVE_WINGO_BG_REFRESH_MS = 25_000;
  const LIVE_WINGO_FETCH_TIMEOUT_MS = 7_500;

  interface LiveWinGoModeConfig {
    mode: WinGoInterval;
    gameCode: 'WinGo_30S' | 'WinGo_1M' | 'WinGo_3M' | 'WinGo_5M';
    durationSeconds: number;
    label: string;
  }

  interface LiveWinGoMeta {
    activePeriod: string;
    activeStartTime: number;
    activeEndTime: number;
    fetchedAtMs: number;
  }

  const LIVE_WINGO_MODES: Record<WinGoInterval, LiveWinGoModeConfig> = {
    '30s': { mode: '30s', gameCode: 'WinGo_30S', durationSeconds: 30, label: 'WinGo 30sec' },
    '1m': { mode: '1m', gameCode: 'WinGo_1M', durationSeconds: 60, label: 'WinGo 1 Min' },
    '3m': { mode: '3m', gameCode: 'WinGo_3M', durationSeconds: 180, label: 'WinGo 3 Min' },
    '5m': { mode: '5m', gameCode: 'WinGo_5M', durationSeconds: 300, label: 'WinGo 5 Min' },
  };

  const LIVE_WINGO_MODE_LIST: WinGoInterval[] = ['30s', '1m', '3m', '5m'];

  const liveWinGoHistoryMaps: Record<WinGoInterval, Map<string, WinGoLiveDraw>> = {
    '30s': new Map(),
    '1m': new Map(),
    '3m': new Map(),
    '5m': new Map(),
  };

  const liveWinGoMetaCache: Record<WinGoInterval, LiveWinGoMeta | null> = {
    '30s': null,
    '1m': null,
    '3m': null,
    '5m': null,
  };

  const liveWinGoInFlight = new Map<WinGoInterval, Promise<void>>();

  function parseLiveWinGoMode(raw: unknown): WinGoInterval | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim();
    if (
      cleaned === '30s' ||
      cleaned === '1m' ||
      cleaned === '3m' ||
      cleaned === '5m'
    ) {
      return cleaned;
    }
    return null;
  }

  function getWinGoIntervalConfig(raw: unknown) {
    const mode = parseLiveWinGoMode(raw) || '30s';
    return WINGO_INTERVALS.find((c) => c.id === mode) || WINGO_INTERVALS[0];
  }

  function formatIstDateTimeFromMs(ms: number): string {
    const ist = new Date(ms + IST_OFFSET_MS);
    const yyyy = ist.getUTCFullYear();
    const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const hh = String(ist.getUTCHours()).padStart(2, '0');
    const mi = String(ist.getUTCMinutes()).padStart(2, '0');
    const ss = String(ist.getUTCSeconds()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  }

  function formatIstCompactDateTime(ms: number): string {
    const ist = new Date(ms + IST_OFFSET_MS);
    const yyyy = ist.getUTCFullYear();
    const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const hh = String(ist.getUTCHours()).padStart(2, '0');
    const mi = String(ist.getUTCMinutes()).padStart(2, '0');
    const ss = String(ist.getUTCSeconds()).padStart(2, '0');
    return `${yyyy}${mm}${dd}${hh}${mi}${ss}`;
  }

  function compareIssueNumbersDesc(a: string, b: string): number {
    if (a.length !== b.length) return b.length - a.length;
    return b.localeCompare(a);
  }

  function deriveOfficialWinGoRules(num: number): {
    color: WinGoLiveColorLabel;
    colors: WinGoColorName[];
    size: WinGoSizeName;
  } {
    const size: WinGoSizeName = num >= 5 ? 'Big' : 'Small';
    if (num === 0) {
      return { color: 'Red-Violet', colors: ['Red', 'Violet'], size: 'Small' };
    }
    if (num === 5) {
      return { color: 'Green-Violet', colors: ['Green', 'Violet'], size: 'Big' };
    }
    if (num === 1 || num === 3 || num === 7 || num === 9) {
      return { color: 'Green', colors: ['Green'], size };
    }
    return { color: 'Red', colors: ['Red'], size };
  }

  function parseOfficialDrawEntry(
    entry: unknown,
    mode: WinGoInterval,
    observedAtMs: number
  ): WinGoLiveDraw | null {
    if (!entry || typeof entry !== 'object') return null;
    const raw = entry as Record<string, unknown>;
    const issueNumber = typeof raw.issueNumber === 'string' ? raw.issueNumber.trim() : '';
    if (!/^[0-9]{12,24}$/.test(issueNumber)) return null;

    const parsedNum = Number(raw.number);
    if (!Number.isInteger(parsedNum) || parsedNum < 0 || parsedNum > 9) return null;

    const { color, colors, size } = deriveOfficialWinGoRules(parsedNum);
    const rawColor = typeof raw.color === 'string' ? raw.color.trim() : '';
    const premium =
      typeof raw.premium === 'string' || typeof raw.premium === 'number'
        ? String(raw.premium).trim()
        : String(parsedNum);

    return {
      issueNumber,
      period: issueNumber,
      interval: mode,
      number: parsedNum,
      size,
      bigSmall: size,
      color,
      colors,
      rawColor,
      premium,
      settledAtMs: observedAtMs,
    };
  }

  function getSortedLiveWinGoHistory(mode: WinGoInterval): WinGoLiveDraw[] {
    const map = liveWinGoHistoryMaps[mode];
    return Array.from(map.values())
      .sort((a, b) => compareIssueNumbersDesc(a.issueNumber, b.issueNumber))
      .slice(0, LIVE_WINGO_MAX_HISTORY);
  }

  function upsertLiveWinGoDraws(mode: WinGoInterval, draws: WinGoLiveDraw[]): void {
    const map = liveWinGoHistoryMaps[mode];
    for (const draw of draws) {
      if (!map.has(draw.issueNumber)) {
        map.set(draw.issueNumber, draw);
      }
    }
    if (map.size > LIVE_WINGO_MAX_HISTORY) {
      const sorted = Array.from(map.values()).sort((a, b) =>
        compareIssueNumbersDesc(a.issueNumber, b.issueNumber)
      );
      map.clear();
      for (const item of sorted.slice(0, LIVE_WINGO_MAX_HISTORY)) {
        map.set(item.issueNumber, item);
      }
    }
  }

  async function syncLiveWinGoMode(mode: WinGoInterval, forceFresh = false): Promise<void> {
    const existingInFlight = liveWinGoInFlight.get(mode);
    if (existingInFlight && !forceFresh) {
      return existingInFlight;
    }

    const cfg = LIVE_WINGO_MODES[mode];
    const task = (async () => {
      const ts = Date.now();
      // Hardcoded trusted upstream host with strictly allowlisted gameCode (100% synced with official live draws)
      const metaUrl = `https://draw.ar-lottery01.com/WinGo/${cfg.gameCode}.json?ts=${ts}`;
      const historyUrl = `https://draw.ar-lottery01.com/WinGo/${cfg.gameCode}/GetHistoryIssuePage.json?ts=${ts}`;

      const fetchInit: RequestInit = {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(LIVE_WINGO_FETCH_TIMEOUT_MS),
      };

      const [metaRes, historyRes] = await Promise.all([
        fetch(metaUrl, fetchInit),
        fetch(historyUrl, fetchInit),
      ]);

      if (!metaRes.ok) {
        throw new Error(`Official metadata feed returned HTTP ${metaRes.status} for ${cfg.gameCode}`);
      }
      if (!historyRes.ok) {
        throw new Error(`Official history feed returned HTTP ${historyRes.status} for ${cfg.gameCode}`);
      }

      const [metaJson, historyJson] = (await Promise.all([
        metaRes.json(),
        historyRes.json(),
      ])) as [Record<string, unknown>, Record<string, unknown>];

      const nowMs = Date.now();

      // Parse official current issue & timer metadata
      const currentObj =
        metaJson && typeof metaJson.current === 'object' && metaJson.current !== null
          ? (metaJson.current as Record<string, unknown>)
          : null;

      if (currentObj) {
        const activePeriod =
          typeof currentObj.issueNumber === 'string' ? currentObj.issueNumber.trim() : '';
        const activeStartTime = Number(currentObj.startTime);
        const activeEndTime = Number(currentObj.endTime);

        if (
          /^[0-9]{12,24}$/.test(activePeriod) &&
          Number.isFinite(activeStartTime) &&
          Number.isFinite(activeEndTime) &&
          activeEndTime > activeStartTime
        ) {
          liveWinGoMetaCache[mode] = {
            activePeriod,
            activeStartTime,
            activeEndTime,
            fetchedAtMs: nowMs,
          };
        }
      }

      // Parse official completed draws from data.list
      const dataObj =
        historyJson && typeof historyJson.data === 'object' && historyJson.data !== null
          ? (historyJson.data as Record<string, unknown>)
          : null;
      const listRaw = Array.isArray(dataObj?.list) ? dataObj.list : [];
      const parsedDraws: WinGoLiveDraw[] = [];
      for (const entry of listRaw) {
        const parsed = parseOfficialDrawEntry(entry, mode, nowMs);
        if (parsed) parsedDraws.push(parsed);
      }

      if (parsedDraws.length > 0) {
        upsertLiveWinGoDraws(mode, parsedDraws);
      }
    })();

    liveWinGoInFlight.set(mode, task);
    try {
      await task;
    } finally {
      if (liveWinGoInFlight.get(mode) === task) {
        liveWinGoInFlight.delete(mode);
      }
    }
  }



  function computeWinGoChartStats(roundsNewestFirst: WinGoRoundResult[]): WinGoChartStats {
    const missing: number[] = Array(10).fill(0);
    const avgMissing: number[] = Array(10).fill(0);
    const frequency: number[] = Array(10).fill(0);
    const maxConsecutive: number[] = Array(10).fill(0);

    const total = roundsNewestFirst.length;
    for (let digit = 0; digit <= 9; digit++) {
      let currentMissing = total;
      for (let i = 0; i < total; i++) {
        if (roundsNewestFirst[i].number === digit) {
          currentMissing = i;
          break;
        }
      }
      missing[digit] = currentMissing;

      let freq = 0;
      let maxRun = 0;
      let curRun = 0;
      let gapSum = 0;
      let gapCount = 0;
      let curGap = 0;

      for (let i = total - 1; i >= 0; i--) {
        if (roundsNewestFirst[i].number === digit) {
          freq += 1;
          curRun += 1;
          if (curRun > maxRun) maxRun = curRun;
          gapSum += curGap;
          gapCount += 1;
          curGap = 0;
        } else {
          curRun = 0;
          curGap += 1;
        }
      }
      if (curGap > 0) {
        gapSum += curGap;
        gapCount += 1;
      }

      frequency[digit] = freq;
      maxConsecutive[digit] = maxRun;
      avgMissing[digit] = gapCount > 0 ? Math.round(gapSum / gapCount) : total;
    }

    return { missing, avgMissing, frequency, maxConsecutive };
  }

  function evaluateWinGoBetPayout(
    betType: WinGoBetType,
    selection: string,
    purchaseAmount: number,
    result: WinGoRoundResult
  ): { won: boolean; payout: number } {
    if (betType === 'number') {
      const targetNum = Number(selection);
      if (Number.isInteger(targetNum) && targetNum === result.number) {
        return { won: true, payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.NUMBER) };
      }
      return { won: false, payout: 0 };
    }

    if (betType === 'size') {
      if (selection === result.size) {
        return { won: true, payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.BIG_SMALL) };
      }
      return { won: false, payout: 0 };
    }

    if (selection === 'Violet') {
      if (result.colors.includes('Violet')) {
        return { won: true, payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.VIOLET) };
      }
      return { won: false, payout: 0 };
    }

    if (selection === 'Green') {
      if (result.number === 5) {
        return {
          won: true,
          payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.COLOR_VIOLET_SPLIT),
        };
      }
      if (result.colors.includes('Green')) {
        return { won: true, payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.COLOR) };
      }
      return { won: false, payout: 0 };
    }

    if (selection === 'Red') {
      if (result.number === 0) {
        return {
          won: true,
          payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.COLOR_VIOLET_SPLIT),
        };
      }
      if (result.colors.includes('Red')) {
        return { won: true, payout: round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.COLOR) };
      }
      return { won: false, payout: 0 };
    }

    return { won: false, payout: 0 };
  }

  function generateWinGoOrderNumber(nowMs: number): string {
    const compactTs = formatIstCompactDateTime(nowMs);
    let randDigits = '';
    for (let i = 0; i < 12; i++) {
      randDigits += String(crypto.randomInt(0, 10));
    }
    return `W${compactTs}${randDigits}`;
  }

  function mapDocToWinGoBetRecord(orderId: string, d: Record<string, unknown>): WinGoBetRecord {
    const resultNumRaw = typeof d.resultNumber === 'number' ? d.resultNumber : -1;
    const resultSizeRaw = typeof d.resultSize === 'string' ? d.resultSize : '';
    return {
      orderNumber: String(d.orderNumber || orderId),
      interval: getWinGoIntervalConfig(d.interval).id,
      intervalLabel: String(d.intervalLabel || getWinGoIntervalConfig(d.interval).label),
      period: String(d.period || ''),
      betType: (d.betType as WinGoBetType) || 'size',
      selection: String(d.selection || ''),
      unitAmount: typeof d.unitAmount === 'number' ? d.unitAmount : 1,
      quantity: typeof d.quantity === 'number' ? d.quantity : 1,
      purchaseAmount: typeof d.purchaseAmount === 'number' ? round2(d.purchaseAmount) : 0,
      tax: typeof d.tax === 'number' ? round2(d.tax) : 0,
      amountAfterTax: typeof d.amountAfterTax === 'number' ? round2(d.amountAfterTax) : 0,
      status: (d.status as WinGoBetRecord['status']) || 'Pending',
      resultNumber: resultNumRaw >= 0 && resultNumRaw <= 9 ? resultNumRaw : null,
      resultColors: Array.isArray(d.resultColors)
        ? d.resultColors.filter(
            (c): c is WinGoColorName => c === 'Green' || c === 'Red' || c === 'Violet'
          )
        : [],
      resultSize:
        resultSizeRaw === 'Big' || resultSizeRaw === 'Small' ? resultSizeRaw : null,
      payoutAmount: typeof d.payoutAmount === 'number' ? round2(d.payoutAmount) : 0,
      netProfit: typeof d.netProfit === 'number' ? round2(d.netProfit) : 0,
      orderTime: String(d.orderTime || formatTimestampValue(d.createdAt)),
      createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : getTimestampMs(d.createdAt),
    };
  }

  async function settlePendingWinGoBetsForPhone(phone: string): Promise<{
    allBets: WinGoBetRecord[];
    newlySettled: WinGoBetRecord[];
    account: AccountSummary | null;
  }> {
    const betsSnap = await getDocs(
      query(
        collection(db, 'accounts', phone, 'wingo_bets'),
        where('phone', '==', phone),
        limit(120)
      )
    );

    const parsedBets = betsSnap.docs
      .map((d) => mapDocToWinGoBetRecord(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);

    // Refresh any mode that has a pending bet not yet present in our live draw map
    const pendingModesToCheck = new Set<WinGoInterval>();
    for (const bet of parsedBets) {
      if (bet.status !== 'Pending') continue;
      if (!liveWinGoHistoryMaps[bet.interval].has(bet.period)) {
        pendingModesToCheck.add(bet.interval);
      }
    }
    if (pendingModesToCheck.size > 0) {
      await Promise.allSettled(
        Array.from(pendingModesToCheck).map((m) => syncLiveWinGoMode(m, false))
      );
    }

    // Settle against published official live draws
    const readyToSettle: Array<{ bet: WinGoBetRecord; officialDraw: WinGoLiveDraw }> = [];
    for (const bet of parsedBets) {
      if (bet.status !== 'Pending') continue;
      const officialDraw = liveWinGoHistoryMaps[bet.interval].get(bet.period);
      if (officialDraw) {
        readyToSettle.push({ bet, officialDraw });
      }
    }

    const newlySettled: WinGoBetRecord[] = [];
    const accountRef = doc(db, 'accounts', phone);

    if (readyToSettle.length > 0) {
      const grouped = new Map<
        string,
        { officialDraw: WinGoLiveDraw; bets: WinGoBetRecord[] }
      >();
      for (const item of readyToSettle) {
        const gKey = `${item.bet.interval}_${item.bet.period}`;
        const existing = grouped.get(gKey);
        if (existing) {
          existing.bets.push(item.bet);
        } else {
          grouped.set(gKey, { officialDraw: item.officialDraw, bets: [item.bet] });
        }
      }

      const todayKey = getIstDateKey();

      for (const [, group] of grouped.entries()) {
        const { officialDraw: roundResult, bets: groupBets } = group;

        const roundSelections = {
          hasBig: groupBets.some((b) => b.betType === 'size' && b.selection === 'Big'),
          hasSmall: groupBets.some((b) => b.betType === 'size' && b.selection === 'Small'),
          numbers: groupBets
            .filter((b) => b.betType === 'number')
            .map((b) => Number(b.selection))
            .filter((n) => Number.isInteger(n)),
          colors: groupBets.filter((b) => b.betType === 'color').map((b) => b.selection),
        };

        for (const bet of groupBets) {
          const { won, payout } = evaluateWinGoBetPayout(
            bet.betType,
            bet.selection,
            bet.purchaseAmount,
            roundResult
          );
          const nextStatus: WinGoBetRecord['status'] = won ? 'Success' : 'Lose';
          const netProfit = won ? payout : round2(-bet.purchaseAmount);

          const turnoverEval = evaluateSettledBet({
            gameType: 'wingo',
            betAmount: bet.purchaseAmount,
            wingoSelections: roundSelections,
          });

          const betDocRef = doc(db, 'accounts', phone, 'wingo_bets', bet.orderNumber);
          const settled = await runTransaction(db, async (tx) => {
            const [bSnap, aSnap] = await Promise.all([tx.get(betDocRef), tx.get(accountRef)]);
            if (!bSnap.exists() || !aSnap.exists()) return false;
            const bData = bSnap.data() as Record<string, unknown>;
            if (bData.status !== 'Pending') return false;

            const aData = aSnap.data() as Record<string, unknown>;
            const currentBalance =
              typeof aData.balance === 'number' && Number.isFinite(aData.balance)
                ? round2(aData.balance)
                : 0;
            const currentRequiredBet =
              typeof aData.requiredBet === 'number' && Number.isFinite(aData.requiredBet)
                ? round2(aData.requiredBet)
                : 0;
            const currentVipLevel =
              typeof aData.vipLevel === 'number' ? Math.max(0, Math.floor(aData.vipLevel)) : 0;
            const currentVipExp =
              typeof aData.vipExp === 'number' && Number.isFinite(aData.vipExp)
                ? Math.max(0, Math.floor(aData.vipExp))
                : 0;
            const currentVipMaintExp =
              typeof aData.vipMaintenanceExp === 'number' &&
              Number.isFinite(aData.vipMaintenanceExp)
                ? Math.max(0, Math.floor(aData.vipMaintenanceExp))
                : 0;
            const lastPromoDate =
              typeof aData.vipLastPromotionDate === 'string' ? aData.vipLastPromotionDate : null;
            const lastLevelChangeIso =
              typeof aData.vipLastLevelChangeIso === 'string' ? aData.vipLastLevelChangeIso : '';

            const nextBalance = round2(currentBalance + payout);
            const nextRequiredBet = round2(Math.max(0, currentRequiredBet - turnoverEval.validTurnover));
            const nextVipExp = currentVipExp + turnoverEval.validVipExp;
            const nextVipMaintExp = currentVipMaintExp + turnoverEval.validVipExp;

            const promo = evaluateVipPromotion({
              currentLevel: currentVipLevel,
              totalExp: nextVipExp,
              lastPromotionDate: lastPromoDate,
              todayDateKey: todayKey,
            });

            tx.update(betDocRef, {
              status: nextStatus,
              resultNumber: roundResult.number,
              resultColors: roundResult.colors,
              resultSize: roundResult.size,
              payoutAmount: payout,
              netProfit,
              updatedAt: serverTimestamp(),
            });

            const acctUpdates: Record<string, unknown> = {
              balance: nextBalance,
              requiredBet: nextRequiredBet,
              vipLevel: promo.nextLevel,
              vipExp: nextVipExp,
              vipMaintenanceExp: nextVipMaintExp,
              updatedAt: serverTimestamp(),
            };
            if (promo.promoted && promo.newPromotionDate) {
              acctUpdates.vipLastPromotionDate = promo.newPromotionDate;
              acctUpdates.vipLastLevelChangeIso = new Date().toISOString();
            } else if (!lastLevelChangeIso && promo.nextLevel > 0) {
              acctUpdates.vipLastLevelChangeIso = new Date().toISOString();
            }
            tx.update(accountRef, acctUpdates);

            return true;
          });

          if (settled) {
            const settledBet: WinGoBetRecord = {
              ...bet,
              status: nextStatus,
              resultNumber: roundResult.number,
              resultColors: roundResult.colors,
              resultSize: roundResult.size,
              payoutAmount: payout,
              netProfit,
            };
            newlySettled.push(settledBet);

            const idx = parsedBets.findIndex((b) => b.orderNumber === bet.orderNumber);
            if (idx >= 0) parsedBets[idx] = settledBet;

            const gameBetId = `bet_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            setDoc(doc(db, 'accounts', phone, 'bets', gameBetId), {
              phone,
              id: gameBetId,
              category: 'lottery',
              betTab: 'Lottery',
              gameName: 'Win Go',
              period: bet.period,
              betAmount: bet.purchaseAmount,
              payoutAmount: payout,
              netProfit: won ? round2(payout - bet.purchaseAmount) : round2(-bet.purchaseAmount),
              status: won ? 'Win' : 'Loss',
              dateKey: todayKey,
              createdAt: serverTimestamp(),
            }).catch(() => {});

            if (won && payout > 0) {
              const winTxId = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
              setDoc(doc(db, 'accounts', phone, 'transactions', winTxId), {
                phone,
                id: winTxId,
                type: 'Win',
                detail: `${bet.intervalLabel} Win`,
                amount: payout,
                direction: 'credit',
                remark: `Period ${bet.period} (${bet.selection})`,
                createdAt: serverTimestamp(),
              }).catch(() => {});
            }
          }
        }
      }
    }

    const acctSnap = await getDoc(accountRef);
    const account = acctSnap.exists()
      ? buildAccountSummary(phone, acctSnap.data() as Record<string, unknown>)
      : null;

    // Auto-prune settled WinGo bet records beyond the latest 2 pages (20 records) so DB never grows
    const settledBets = parsedBets.filter((b) => b.status !== 'Pending');
    if (settledBets.length > WINGO_USER_DB_RETENTION_LIMIT) {
      const toRemove = settledBets.slice(WINGO_USER_DB_RETENTION_LIMIT);
      const removeIds = toRemove.map((b) => b.orderNumber);
      void pruneUserWinGoBetsByIds(phone, removeIds);
    }

    const pendingBets = parsedBets.filter((b) => b.status === 'Pending');
    const keptSettled = settledBets.slice(0, WINGO_USER_DB_RETENTION_LIMIT);
    const trimmedAllBets = [...pendingBets, ...keptSettled].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );

    return {
      allBets: trimmedAllBets,
      newlySettled,
      account,
    };
  }

  async function pruneUserWinGoBetsByIds(phone: string, orderIds: string[]): Promise<void> {
    if (!orderIds.length) return;
    try {
      await Promise.all([
        pgDb
          .delete(appDocumentsTable)
          .where(
            and(
              eq(appDocumentsTable.collectionPath, `accounts/${phone}/wingo_bets`),
              inArray(appDocumentsTable.docId, orderIds)
            )
          ),
        pgDb
          .delete(gameBetsTable)
          .where(
            and(
              eq(gameBetsTable.phone, phone),
              eq(gameBetsTable.game, 'Win Go'),
              inArray(gameBetsTable.id, orderIds)
            )
          ),
      ]);
    } catch (pruneErr) {
      console.warn('WinGo user bet prune skipped:', pruneErr);
    }
  }

  // Warm up all 4 official Win-Go modes on startup and refresh every 25s in background
  const refreshAllLiveWinGoModes = () => {
    Promise.allSettled(LIVE_WINGO_MODE_LIST.map((m) => syncLiveWinGoMode(m, false))).catch(
      () => {}
    );
  };
  refreshAllLiveWinGoModes();
  setInterval(refreshAllLiveWinGoModes, LIVE_WINGO_BG_REFRESH_MS);

  // Official Live Sync Endpoint: GET /api/live-status?mode=30s|1m|3m|5m
  app.get('/api/live-status', rateLimit('wingo-live-status', 600, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const rawMode = req.query.mode === undefined ? '30s' : req.query.mode;
      const mode = parseLiveWinGoMode(rawMode);
      if (!mode) {
        res.status(400).json({ error: 'Invalid mode. Allowed values: 30s, 1m, 3m, 5m' });
        return;
      }

      const cfg = LIVE_WINGO_MODES[mode];
      try {
        await syncLiveWinGoMode(mode, true);
      } catch (fetchErr) {
        console.error(`Live WinGo feed sync failed for ${cfg.gameCode}:`, fetchErr);
        if (!liveWinGoMetaCache[mode]) {
          res.status(503).json({ error: 'Unable to reach official Win-Go live feed right now' });
          return;
        }
      }

      const meta = liveWinGoMetaCache[mode];
      if (!meta) {
        res.status(503).json({ error: 'Official Win-Go period metadata unavailable' });
        return;
      }

      const nowMs = Date.now();
      const secondsRemaining = Math.min(
        cfg.durationSeconds - 1,
        Math.max(0, Math.floor((meta.activeEndTime - nowMs) / 1000))
      );

      const history = getSortedLiveWinGoHistory(mode);
      const current = history[0] || null;
      const chartStats = computeWinGoChartStats(history);

      const authPhone = await getOptionalAuthPhone(req);
      let myBets: WinGoBetRecord[] = [];
      let newlySettledBets: WinGoBetRecord[] = [];
      let account: AccountSummary | null = null;

      if (authPhone) {
        const settled = await settlePendingWinGoBetsForPhone(authPhone);
        myBets = settled.allBets.filter((b) => b.interval === mode).slice(0, 30);
        newlySettledBets = settled.newlySettled;
        account = settled.account;
      }

      const payload: WinGoLiveStatusResponse = {
        mode,
        gameCode: cfg.gameCode,
        durationSeconds: cfg.durationSeconds,
        activePeriod: meta.activePeriod,
        activeStartTime: meta.activeStartTime,
        activeEndTime: meta.activeEndTime,
        serverNowMs: nowMs,
        secondsRemaining,
        current,
        history,
        chartStats,
        myBets,
        newlySettledBets,
        account,
      };

      res.json(payload);
    } catch (err) {
      console.error('GET /api/live-status error:', err);
      res.status(500).json({ error: 'Failed to sync official Win-Go status' });
    }
  });

  // Legacy-compatible state route backed strictly by the official live feed (zero simulation)
  app.get('/api/wingo/state', rateLimit('wingo-state', 300, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const mode = parseLiveWinGoMode(req.query.interval === undefined ? '30s' : req.query.interval);
      if (!mode) {
        res.status(400).json({ error: 'Invalid interval. Allowed values: 30s, 1m, 3m, 5m' });
        return;
      }
      const cfg = LIVE_WINGO_MODES[mode];
      try {
        await syncLiveWinGoMode(mode, true);
      } catch (fetchErr) {
        console.error(`Live WinGo state sync failed for ${cfg.gameCode}:`, fetchErr);
        if (!liveWinGoMetaCache[mode]) {
          res.status(503).json({ error: 'Unable to reach official Win-Go live feed right now' });
          return;
        }
      }

      const meta = liveWinGoMetaCache[mode];
      if (!meta) {
        res.status(503).json({ error: 'Official Win-Go period metadata unavailable' });
        return;
      }

      const realRounds = getSortedLiveWinGoHistory(mode);
      const totalHistoryPages = Math.max(1, Math.ceil(realRounds.length / 10));
      const rawPage = Number(req.query.page || 1);
      const page = Number.isFinite(rawPage)
        ? Math.min(totalHistoryPages, Math.max(1, Math.floor(rawPage)))
        : 1;

      const nowMs = Date.now();
      const remainingMs = Math.max(0, meta.activeEndTime - nowMs);
      const displayedSeconds = Math.floor(remainingMs / 1000);
      const isBettingLocked = displayedSeconds <= WINGO_PAYOUT_MULTIPLIERS.LOCK_SECONDS;

      const recentFive = realRounds.slice(0, 5);
      const chartStats = computeWinGoChartStats(realRounds);
      const history = realRounds.slice((page - 1) * 10, page * 10);

      const authPhone = await getOptionalAuthPhone(req);
      let myBets: WinGoBetRecord[] = [];
      let newlySettledBets: WinGoBetRecord[] = [];
      let account: AccountSummary | null = null;

      if (authPhone) {
        const settled = await settlePendingWinGoBetsForPhone(authPhone);
        myBets = settled.allBets.filter((b) => b.interval === mode).slice(0, 30);
        newlySettledBets = settled.newlySettled;
        account = settled.account;
      }

      const payload: WinGoStateResponse = {
        interval: mode,
        intervalLabel: cfg.label,
        durationSec: cfg.durationSeconds,
        currentPeriod: meta.activePeriod,
        periodStartMs: meta.activeStartTime,
        periodEndMs: meta.activeEndTime,
        serverNowMs: nowMs,
        remainingMs,
        isBettingLocked,
        recentFive,
        historyPage: page,
        totalHistoryPages,
        history,
        chartStats,
        myBets,
        newlySettledBets,
        account,
      };

      res.json(payload);
    } catch (err) {
      console.error('Get WinGo state error:', err);
      res.status(500).json({ error: 'Failed to load WinGo state' });
    }
  });

  // Place a WinGo bet (strict validation against official live active period + 5s lock guard)
  app.post(
    '/api/wingo/bet',
    requireAuth,
    rateLimit('wingo-bet', 30, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const mode = parseLiveWinGoMode(req.body?.interval);
        if (!mode) {
          res.status(400).json({ error: 'Invalid game interval' });
          return;
        }
        const cfg = getWinGoIntervalConfig(mode);
        const betType = String(req.body?.betType || '').trim() as WinGoBetType;
        const selection = String(req.body?.selection ?? '').trim();
        const unitAmount = Number(req.body?.unitAmount);
        const quantity = Math.floor(Number(req.body?.quantity));
        const requestedPeriod = String(req.body?.period || '').trim();

        if (!['color', 'number', 'size'].includes(betType)) {
          res.status(400).json({ error: 'Invalid bet type' });
          return;
        }
        if (betType === 'color' && !['Green', 'Violet', 'Red'].includes(selection)) {
          res.status(400).json({ error: 'Invalid color selection' });
          return;
        }
        if (betType === 'size' && !['Big', 'Small'].includes(selection)) {
          res.status(400).json({ error: 'Invalid size selection' });
          return;
        }
        if (betType === 'number' && !/^[0-9]$/.test(selection)) {
          res.status(400).json({ error: 'Invalid number selection (0-9)' });
          return;
        }
        if (![1, 10, 100, 1000].includes(unitAmount)) {
          res.status(400).json({ error: 'Invalid unit balance amount' });
          return;
        }
        if (!Number.isFinite(quantity) || quantity < 1 || quantity > 10000) {
          res.status(400).json({ error: 'Quantity must be between 1 and 10,000' });
          return;
        }

        const purchaseAmount = round2(unitAmount * quantity);
        if (purchaseAmount <= 0 || purchaseAmount > 10_000_000) {
          res.status(400).json({ error: 'Bet amount out of allowed range' });
          return;
        }

        const existingMeta = liveWinGoMetaCache[mode];
        if (!existingMeta || Date.now() >= existingMeta.activeEndTime) {
          await syncLiveWinGoMode(mode, true);
        }
        const liveMeta = liveWinGoMetaCache[mode];
        if (!liveMeta) {
          res.status(503).json({ error: 'Live Win-Go period is syncing. Please try again.' });
          return;
        }

        const nowMs = Date.now();
        const remainingMs = liveMeta.activeEndTime - nowMs;

        if (requestedPeriod && requestedPeriod !== liveMeta.activePeriod) {
          res.status(409).json({
            error: 'Period has refreshed. Please place your bet on the new period.',
          });
          return;
        }

        if (Math.floor(remainingMs / 1000) <= WINGO_PAYOUT_MULTIPLIERS.LOCK_SECONDS) {
          res.status(400).json({
            error: 'Betting is locked in the final 5 seconds of the round.',
          });
          return;
        }

        const tax = round2(purchaseAmount * WINGO_PAYOUT_MULTIPLIERS.TAX_RATE);
        const amountAfterTax = round2(purchaseAmount - tax);
        const orderNumber = generateWinGoOrderNumber(nowMs);
        const orderTime = formatIstDateTimeFromMs(nowMs);

        const accountRef = doc(db, 'accounts', phone);
        const betRef = doc(db, 'accounts', phone, 'wingo_bets', orderNumber);

        let updatedSummary: AccountSummary | null = null;

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }
          const acctData = acctSnap.data() as Record<string, unknown>;
          const currentBalance =
            typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
              ? round2(acctData.balance)
              : 0;

          if (currentBalance < purchaseAmount) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          const nextBalance = round2(currentBalance - purchaseAmount);
          const prevPendingLottery =
            typeof acctData.rebatePendingLotteryBet === 'number' &&
            Number.isFinite(acctData.rebatePendingLotteryBet)
              ? round2(Math.max(0, acctData.rebatePendingLotteryBet))
              : 0;
          const nextPendingLottery = round2(prevPendingLottery + purchaseAmount);

          tx.update(accountRef, {
            balance: nextBalance,
            rebatePendingLotteryBet: nextPendingLottery,
            updatedAt: serverTimestamp(),
          });

          tx.set(betRef, {
            orderNumber,
            phone,
            interval: cfg.id,
            intervalLabel: cfg.label,
            period: liveMeta.activePeriod,
            betType,
            selection,
            unitAmount,
            quantity,
            purchaseAmount,
            tax,
            amountAfterTax,
            status: 'Pending',
            resultNumber: -1,
            resultColors: [],
            resultSize: '',
            payoutAmount: 0,
            netProfit: 0,
            orderTime,
            createdAtMs: nowMs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          updatedSummary = buildAccountSummary(phone, {
            ...acctData,
            balance: nextBalance,
          });
        });

        const txId = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        setDoc(doc(db, 'accounts', phone, 'transactions', txId), {
          phone,
          id: txId,
          type: 'Bet',
          detail: `${cfg.label} Bet`,
          amount: purchaseAmount,
          direction: 'debit',
          remark: `Period ${liveMeta.activePeriod} (${selection})`,
          createdAt: serverTimestamp(),
        }).catch(() => {});

        const betRecord: WinGoBetRecord = {
          orderNumber,
          interval: cfg.id,
          intervalLabel: cfg.label,
          period: liveMeta.activePeriod,
          betType,
          selection,
          unitAmount,
          quantity,
          purchaseAmount,
          tax,
          amountAfterTax,
          status: 'Pending',
          resultNumber: null,
          resultColors: [],
          resultSize: null,
          payoutAmount: 0,
          netProfit: 0,
          orderTime,
          createdAtMs: nowMs,
        };

        res.status(201).json({
          message: 'Bet succeed',
          bet: betRecord,
          account: updatedSummary!,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'INSUFFICIENT_BALANCE') {
          res.status(400).json({ error: 'Insufficient wallet balance. Please deposit first.' });
          return;
        }
        if (msg === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        console.error('Place WinGo bet error:', err);
        res.status(500).json({ error: 'Unable to place WinGo bet right now' });
      }
    }
  );

  // Get full My History records for Detail page across any interval
  app.get(
    '/api/wingo/my-bets',
    requireAuth,
    rateLimit('wingo-my-bets', 60, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const rawInterval = req.query.interval;
        const intervalMode =
          rawInterval === undefined || rawInterval === ''
            ? null
            : parseLiveWinGoMode(rawInterval);
        if (rawInterval !== undefined && rawInterval !== '' && !intervalMode) {
          res.status(400).json({ error: 'Invalid interval filter' });
          return;
        }

        const settled = await settlePendingWinGoBetsForPhone(phone);
        const filtered = intervalMode
          ? settled.allBets.filter((b) => b.interval === intervalMode)
          : settled.allBets;

        res.json({
          bets: filtered,
          account: settled.account,
        });
      } catch (err) {
        console.error('Get WinGo my-bets error:', err);
        res.status(500).json({ error: 'Failed to load WinGo bet history' });
      }
    }
  );

  // =========================================================================
  // REAL-TIME BETTING REBATE ENGINE (0.05% RATE, MIN RS 0.10, ANTI-FRAUD)
  // =========================================================================
  const REBATE_CATEGORY_FIELD_MAP: Record<RebateGameCategory, string> = {
    Lottery: 'rebatePendingLotteryBet',
    Casino: 'rebatePendingCasinoBet',
    Rummy: 'rebatePendingRummyBet',
    Slots: 'rebatePendingSlotsBet',
  };
  const REBATE_GAME_CATEGORIES: RebateGameCategory[] = ['Lottery', 'Casino', 'Rummy', 'Slots'];

  function extractPendingRebateByCategory(
    acctData: Record<string, unknown>
  ): Record<RebateGameCategory, number> {
    const readVal = (key: string) =>
      typeof acctData[key] === 'number' && Number.isFinite(acctData[key] as number)
        ? round2(Math.max(0, acctData[key] as number))
        : 0;
    return {
      Lottery: readVal('rebatePendingLotteryBet'),
      Casino: readVal('rebatePendingCasinoBet'),
      Rummy: readVal('rebatePendingRummyBet'),
      Slots: readVal('rebatePendingSlotsBet'),
    };
  }

  async function buildBettingRebateStateForPhone(
    phone: string,
    acctDataOverride?: Record<string, unknown>
  ): Promise<BettingRebateStateResponse> {
    let acctData = acctDataOverride;
    if (!acctData) {
      const acctSnap = await getDoc(doc(db, 'accounts', phone));
      acctData = acctSnap.exists() ? (acctSnap.data() as Record<string, unknown>) : {};
    }

    const pendingByCategory = extractPendingRebateByCategory(acctData);
    const totalPendingBet = round2(
      pendingByCategory.Lottery +
        pendingByCategory.Casino +
        pendingByCategory.Rummy +
        pendingByCategory.Slots
    );

    const claimableByCategory: Record<RebateGameCategory, number> = {
      Lottery: round2(pendingByCategory.Lottery * BETTING_REBATE_CONFIG.RATE_DECIMAL),
      Casino: round2(pendingByCategory.Casino * BETTING_REBATE_CONFIG.RATE_DECIMAL),
      Rummy: round2(pendingByCategory.Rummy * BETTING_REBATE_CONFIG.RATE_DECIMAL),
      Slots: round2(pendingByCategory.Slots * BETTING_REBATE_CONFIG.RATE_DECIMAL),
    };
    const totalClaimableRebate = round2(totalPendingBet * BETTING_REBATE_CONFIG.RATE_DECIMAL);

    const todayKey = getIstDateKey();
    const storedTodayDate =
      typeof acctData.rebateTodayDate === 'string' ? acctData.rebateTodayDate : '';
    const todayRebate =
      storedTodayDate === todayKey &&
      typeof acctData.rebateTodayClaimed === 'number' &&
      Number.isFinite(acctData.rebateTodayClaimed)
        ? round2(Math.max(0, acctData.rebateTodayClaimed))
        : 0;
    const totalRebate =
      typeof acctData.rebateTotalClaimed === 'number' &&
      Number.isFinite(acctData.rebateTotalClaimed)
        ? round2(Math.max(0, acctData.rebateTotalClaimed))
        : 0;

    // Fetch append-only rebate claim history belonging strictly to this phone
    const histSnap = await getDocs(
      query(
        collection(db, 'accounts', phone, 'rebate_history'),
        where('phone', '==', phone),
        limit(100)
      )
    );
    const history: RebateHistoryRecord[] = [];
    histSnap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const cat = d.category as RebateGameCategory;
      if (!REBATE_GAME_CATEGORIES.includes(cat)) return;
      history.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        category: cat,
        bettingRebate: typeof d.bettingRebate === 'number' ? round2(d.bettingRebate) : 0,
        rebateRate: typeof d.rebateRate === 'number' ? d.rebateRate : BETTING_REBATE_CONFIG.RATE_PERCENT,
        rebateAmount: typeof d.rebateAmount === 'number' ? round2(d.rebateAmount) : 0,
        status: 'Completed',
        createdAtStr: typeof d.createdAtStr === 'string' ? d.createdAtStr : '',
        createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : 0,
      });
    });
    history.sort((a, b) => b.createdAtMs - a.createdAtMs);

    return {
      rebateRatePercent: BETTING_REBATE_CONFIG.RATE_PERCENT,
      minRebateAmount: BETTING_REBATE_CONFIG.MIN_REBATE_AMOUNT,
      pendingByCategory,
      totalPendingBet,
      claimableByCategory,
      totalClaimableRebate,
      todayRebate,
      totalRebate,
      history,
      account: Object.keys(acctData).length > 0 ? buildAccountSummary(phone, acctData) : null,
    };
  }

  app.get(
    '/api/rebate/state',
    requireAuth,
    rateLimit('rebate-state', 60, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const state = await buildBettingRebateStateForPhone(phone);
        res.json(state);
      } catch (err) {
        console.error('Get betting rebate state error:', err);
        res.status(500).json({ error: 'Unable to load betting rebate state' });
      }
    }
  );

  app.post(
    '/api/rebate/claim',
    requireAuth,
    rateLimit('rebate-claim', 15, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : 'All';
        const allowedTabs: RebateCategoryTab[] = ['All', 'Lottery', 'Casino', 'Rummy', 'Slots'];
        if (!allowedTabs.includes(rawCategory as RebateCategoryTab)) {
          res.status(400).json({ error: 'Invalid rebate category' });
          return;
        }
        const category = rawCategory as RebateCategoryTab;

        const nowMs = Date.now();
        const createdAtStr = formatIstDateTimeFromMs(nowMs);
        const todayKey = getIstDateKey();
        const accountRef = doc(db, 'accounts', phone);

        let claimedAmount = 0;
        let washedBetAmount = 0;
        let createdRecords: RebateHistoryRecord[] = [];
        let updatedAcctData: Record<string, unknown> = {};

        // Atomic Firestore transaction prevents race conditions and double-claim fraud
        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }
          const acctData = acctSnap.data() as Record<string, unknown>;
          const pendingByCat = extractPendingRebateByCategory(acctData);

          const targetCategories: RebateGameCategory[] =
            category === 'All' ? REBATE_GAME_CATEGORIES : [category];

          const nonZeroCats = targetCategories
            .map((cat) => ({ cat, bet: pendingByCat[cat] }))
            .filter((item) => item.bet > 0);

          const totalTargetBet = round2(nonZeroCats.reduce((sum, item) => sum + item.bet, 0));
          const computedRebate = round2(totalTargetBet * BETTING_REBATE_CONFIG.RATE_DECIMAL);

          if (totalTargetBet <= 0 || computedRebate < BETTING_REBATE_CONFIG.MIN_REBATE_AMOUNT) {
            throw new Error('MIN_REBATE_NOT_MET');
          }

          const currentBalance =
            typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
              ? round2(Math.max(0, acctData.balance))
              : 0;
          const nextBalance = round2(currentBalance + computedRebate);

          const prevTodayDate =
            typeof acctData.rebateTodayDate === 'string' ? acctData.rebateTodayDate : '';
          const prevTodayClaimed =
            prevTodayDate === todayKey &&
            typeof acctData.rebateTodayClaimed === 'number' &&
            Number.isFinite(acctData.rebateTodayClaimed)
              ? round2(Math.max(0, acctData.rebateTodayClaimed))
              : 0;
          const nextTodayClaimed = round2(prevTodayClaimed + computedRebate);

          const prevTotalClaimed =
            typeof acctData.rebateTotalClaimed === 'number' &&
            Number.isFinite(acctData.rebateTotalClaimed)
              ? round2(Math.max(0, acctData.rebateTotalClaimed))
              : 0;
          const nextTotalClaimed = round2(prevTotalClaimed + computedRebate);

          // Reset all claimed category pending bet counters back to 0 atomically
          const accountUpdates: Record<string, unknown> = {
            balance: nextBalance,
            rebateTodayDate: todayKey,
            rebateTodayClaimed: nextTodayClaimed,
            rebateTotalClaimed: nextTotalClaimed,
            updatedAt: serverTimestamp(),
          };
          for (const cat of targetCategories) {
            accountUpdates[REBATE_CATEGORY_FIELD_MAP[cat]] = 0;
          }
          tx.update(accountRef, accountUpdates);

          // Build immutable rebate_history record(s) with every record >= Rs 0.10
          const splitEligible = nonZeroCats.every(
            (item) => round2(item.bet * BETTING_REBATE_CONFIG.RATE_DECIMAL) >= BETTING_REBATE_CONFIG.MIN_REBATE_AMOUNT
          );

          const recordsToWrite: Array<{ cat: RebateGameCategory; bet: number; rebate: number }> = [];
          if (splitEligible && nonZeroCats.length > 1) {
            let allocated = 0;
            nonZeroCats.forEach((item, idx) => {
              const isLast = idx === nonZeroCats.length - 1;
              const partRebate = isLast
                ? round2(computedRebate - allocated)
                : round2(item.bet * BETTING_REBATE_CONFIG.RATE_DECIMAL);
              allocated = round2(allocated + partRebate);
              recordsToWrite.push({ cat: item.cat, bet: item.bet, rebate: partRebate });
            });
          } else {
            const primaryCat = [...nonZeroCats].sort((a, b) => b.bet - a.bet)[0].cat;
            recordsToWrite.push({
              cat: primaryCat,
              bet: totalTargetBet,
              rebate: computedRebate,
            });
          }

          createdRecords = [];
          for (const rec of recordsToWrite) {
            const recordId = `rb_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
            const recordRef = doc(db, 'accounts', phone, 'rebate_history', recordId);
            tx.set(recordRef, {
              id: recordId,
              phone,
              category: rec.cat,
              bettingRebate: rec.bet,
              rebateRate: BETTING_REBATE_CONFIG.RATE_PERCENT,
              rebateAmount: rec.rebate,
              status: 'Completed',
              createdAtStr,
              createdAtMs: nowMs,
              createdAt: serverTimestamp(),
            });
            createdRecords.push({
              id: recordId,
              category: rec.cat,
              bettingRebate: rec.bet,
              rebateRate: BETTING_REBATE_CONFIG.RATE_PERCENT,
              rebateAmount: rec.rebate,
              status: 'Completed',
              createdAtStr,
              createdAtMs: nowMs,
            });
          }

          claimedAmount = computedRebate;
          washedBetAmount = totalTargetBet;
          updatedAcctData = {
            ...acctData,
            ...accountUpdates,
          };
        });

        // Append ledger transaction entry asynchronously (visible in Transaction History & Activity Bonus totals)
        const txId = `tx_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
        const primaryCatLabel = createdRecords[0]?.category || 'Lottery';
        setDoc(doc(db, 'accounts', phone, 'transactions', txId), {
          phone,
          id: txId,
          type: 'One-Click rebate',
          detail: `${primaryCatLabel} Betting Rebate`,
          amount: claimedAmount,
          direction: 'credit',
          remark: `Betting rebate ${washedBetAmount.toFixed(2)} @ ${BETTING_REBATE_CONFIG.RATE_PERCENT.toFixed(2)}%`,
          createdAt: serverTimestamp(),
        }).catch(() => {});

        const freshState = await buildBettingRebateStateForPhone(phone, updatedAcctData);
        const updatedAccount = buildAccountSummary(phone, updatedAcctData);

        res.json({
          message: `Rebate ₹${claimedAmount.toFixed(2)} claimed successfully`,
          claimedAmount,
          washedBetAmount,
          records: createdRecords,
          state: freshState,
          account: updatedAccount,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'MIN_REBATE_NOT_MET') {
          res.status(400).json({
            error: `Minimum rebate is ₹${BETTING_REBATE_CONFIG.MIN_REBATE_AMOUNT.toFixed(2)} (place at least ₹${BETTING_REBATE_CONFIG.MIN_BET_FOR_CLAIM} in new valid bets at ${BETTING_REBATE_CONFIG.RATE_PERCENT.toFixed(2)}%)`,
          });
          return;
        }
        if (err instanceof Error && err.message === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        console.error('Claim betting rebate error:', err);
        res.status(500).json({ error: 'Unable to claim betting rebate right now' });
      }
    }
  );

  // =========================================================================
  // EXTRA FIRST DEPOSIT BONUS (EXACT SINGLE-DEPOSIT MATCH, STRICTLY ONE-TIME)
  // =========================================================================
  function buildFirstDepositBonusState(
    phone: string,
    acctData: Record<string, unknown>,
    depositDocsData: Array<Record<string, unknown>>
  ): FirstDepositBonusStateResponse {
    const claimed = acctData.firstDepositBonusClaimed === true;
    const claimedTier =
      typeof acctData.firstDepositBonusClaimedTier === 'number' &&
      Number.isFinite(acctData.firstDepositBonusClaimedTier)
        ? acctData.firstDepositBonusClaimedTier
        : 0;
    const claimedAmount =
      typeof acctData.firstDepositBonusClaimedAmount === 'number' &&
      Number.isFinite(acctData.firstDepositBonusClaimedAmount)
        ? round2(acctData.firstDepositBonusClaimedAmount)
        : 0;
    const claimedDate =
      typeof acctData.firstDepositBonusClaimedDate === 'string'
        ? acctData.firstDepositBonusClaimedDate
        : '';

    // Strictly collect EXACT single completed deposit amounts (in paise) — NEVER cumulative sum!
    const exactCompletedPaise = new Set<number>();
    for (const dep of depositDocsData) {
      if (String(dep.status || '') !== 'Completed') continue;
      const amt = typeof dep.amount === 'number' && Number.isFinite(dep.amount) ? dep.amount : 0;
      if (amt > 0) {
        exactCompletedPaise.add(Math.round(amt * 100));
      }
    }

    const tiers: FirstDepositBonusTierState[] = FIRST_DEPOSIT_BONUS_TIERS.map((tier) => {
      if (claimed) {
        const isClaimedTier = tier.depositAmount === claimedTier;
        const status: FirstDepositTierStatus = isClaimedTier ? 'claimed' : 'ended';
        return {
          depositAmount: tier.depositAmount,
          bonusAmount: tier.bonusAmount,
          progress: isClaimedTier ? tier.depositAmount : 0,
          status,
        };
      }

      const hasExactSingleMatch = exactCompletedPaise.has(Math.round(tier.depositAmount * 100));
      return {
        depositAmount: tier.depositAmount,
        bonusAmount: tier.bonusAmount,
        progress: hasExactSingleMatch ? tier.depositAmount : 0,
        status: hasExactSingleMatch ? 'claimable' : 'available',
      };
    });

    return {
      claimed,
      claimedTier,
      claimedAmount,
      claimedDate,
      tiers,
      account: buildAccountSummary(phone, acctData),
    };
  }

  app.get('/api/first-deposit-bonus/state', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const phone = req.authPhone!;
      const [acctSnap, depositsSnap] = await Promise.all([
        getDoc(doc(db, 'accounts', phone)),
        getDocs(
          query(
            collection(db, 'accounts', phone, 'deposits'),
            where('phone', '==', phone),
            limit(300)
          )
        ),
      ]);

      if (!acctSnap.exists()) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }

      const acctData = acctSnap.data() as Record<string, unknown>;
      const depositDocsData = depositsSnap.docs.map((d) => d.data() as Record<string, unknown>);
      res.json(buildFirstDepositBonusState(phone, acctData, depositDocsData));
    } catch (err) {
      console.error('First deposit bonus state error:', err);
      res.status(500).json({ error: 'Unable to load first deposit bonus status' });
    }
  });

  app.post(
    '/api/first-deposit-bonus/claim',
    requireAuth,
    rateLimit('claim-first-deposit-bonus', 10, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const requestedTierAmount = Number(req.body?.tierAmount);
        const tier = FIRST_DEPOSIT_BONUS_TIERS.find(
          (t) => Number.isFinite(requestedTierAmount) && t.depositAmount === requestedTierAmount
        );

        if (!tier) {
          res.status(400).json({ error: 'Invalid first deposit bonus tier' });
          return;
        }

        // Fetch completed deposits and verify EXACT single-deposit match (NO cumulative sum)
        const depositsSnap = await getDocs(
          query(
            collection(db, 'accounts', phone, 'deposits'),
            where('phone', '==', phone),
            limit(300)
          )
        );
        const depositDocsData = depositsSnap.docs.map((d) => d.data() as Record<string, unknown>);
        const targetPaise = Math.round(tier.depositAmount * 100);
        const hasExactMatch = depositDocsData.some((dep) => {
          if (String(dep.status || '') !== 'Completed') return false;
          const amt = typeof dep.amount === 'number' && Number.isFinite(dep.amount) ? dep.amount : 0;
          return Math.round(amt * 100) === targetPaise;
        });

        if (!hasExactMatch) {
          res.status(400).json({
            error: `Complete a single exact deposit of ₹${tier.depositAmount} to claim this bonus`,
          });
          return;
        }

        const todayKey = getIstDateKey(getIstNow());
        const turnoverAdded = round2(tier.bonusAmount * FIRST_DEPOSIT_BONUS_TURNOVER_MULTIPLIER);
        const accountRef = doc(db, 'accounts', phone);
        let updatedAcctData: Record<string, unknown> = {};

        await runTransaction(db, async (tx) => {
          const acctSnap = await tx.get(accountRef);
          if (!acctSnap.exists()) {
            throw new Error('ACCOUNT_NOT_FOUND');
          }
          const acctData = acctSnap.data() as Record<string, unknown>;
          if (acctData.firstDepositBonusClaimed === true) {
            throw new Error('ALREADY_CLAIMED');
          }

          const currentBal =
            typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
              ? round2(acctData.balance)
              : 0;
          const currentReqBet =
            typeof acctData.requiredBet === 'number' && Number.isFinite(acctData.requiredBet)
              ? round2(Math.max(0, acctData.requiredBet))
              : 0;

          const nextBalance = round2(currentBal + tier.bonusAmount);
          const nextReqBet = round2(currentReqBet + turnoverAdded);

          const accountUpdates = {
            balance: nextBalance,
            requiredBet: nextReqBet,
            firstDepositBonusClaimed: true,
            firstDepositBonusClaimedTier: tier.depositAmount,
            firstDepositBonusClaimedAmount: tier.bonusAmount,
            firstDepositBonusClaimedDate: todayKey,
            updatedAt: serverTimestamp(),
          };

          tx.update(accountRef, accountUpdates);

          const txId = `tx_fdb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'First Deposit Bonus',
            detail: `First deposit ${tier.depositAmount} bonus`,
            amount: tier.bonusAmount,
            direction: 'credit',
            remark: `One-time bonus for exact ₹${tier.depositAmount} deposit (3x turnover: ₹${turnoverAdded.toFixed(2)})`,
            createdAt: serverTimestamp(),
          });

          updatedAcctData = {
            ...acctData,
            ...accountUpdates,
          };
        });

        const freshState = buildFirstDepositBonusState(phone, updatedAcctData, depositDocsData);
        const updatedAccount = buildAccountSummary(phone, updatedAcctData);

        res.json({
          message: `First deposit bonus ₹${tier.bonusAmount.toFixed(2)} received!`,
          tierAmount: tier.depositAmount,
          bonusAmount: tier.bonusAmount,
          turnoverAdded,
          state: freshState,
          account: updatedAccount,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ALREADY_CLAIMED') {
          res.status(409).json({ error: 'Each account can only receive first deposit bonus once' });
          return;
        }
        if (msg === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        console.error('Claim first deposit bonus error:', err);
        res.status(500).json({ error: 'Unable to claim first deposit bonus right now' });
      }
    }
  );

  // =========================================================================
  // 24/7 SERVER-AUTHORITATIVE CSPRNG AVIATOR ENGINE & ANTI-TAMPER ROUTES
  // =========================================================================
  interface InternalAviatorRealBet {
    id: string;
    phone: string;
    maskedUser: string;
    panel: 1 | 2;
    roundId: string;
    amount: number;
    autoCashout: number | null;
    status: 'Active' | 'CashedOut' | 'Lost' | 'Cancelled';
    cashoutMultiplier: number | null;
    payoutAmount: number;
    timeStr: string;
    dateStr: string;
    createdAtMs: number;
  }

  interface InternalAviatorCrowdBet {
    id: string;
    maskedUser: string;
    avatarIndex: number;
    betAmount: number;
    targetCashout: number;
    joinOffsetMs: number;
  }

  interface InternalAviatorRound {
    roundId: string;
    phase: AviatorPhase;
    serverSeed: string; // Secret 40-char base62 seed — NEVER exposed before phase === 'crashed'
    serverSeedHash: string; // SHA-256(serverSeed) committed before betting starts
    clientSeed: string; // Concatenated 3-player client seed
    playerSeeds: ProvablyFairPlayerSeed[]; // Player N1, N2, N3 seeds
    nonce: string; // Round nonce (= roundId)
    combinedHash: string; // SHA-512(serverSeed + p1 + p2 + p3)
    hex13: string; // First 13 hex chars of combinedHash
    decimal: number; // parseInt(hex13, 16)
    rtp: number; // 0.97
    maxMultiplier: number; // 1000
    crashPoint: number; // Pre-committed via provably fair formula — NEVER exposed before crash
    waitingStartMs: number;
    waitingEndMs: number;
    flightStartMs: number;
    crashAtMs: number;
    crashedAtMs: number;
    nextRoundStartMs: number;
    targetTotalBets: number; // Strictly 80..185 demo users
    crowdBets: InternalAviatorCrowdBet[];
    realBets: Map<string, InternalAviatorRealBet>; // keyed by `${phone}:${panel}`
    pendingBetTxCount: number;
  }

  // Cryptographically secure server RNG helpers (zero Math.random)
  function csprngFloat01(): number {
    return crypto.randomBytes(6).readUIntBE(0, 6) / 0x1000000000000;
  }

  function csprngRange2(min: number, max: number): number {
    const minCents = Math.round(min * 100);
    const maxCents = Math.round(max * 100);
    if (maxCents <= minCents) return minCents / 100;
    return crypto.randomInt(minCents, maxCents + 1) / 100;
  }

  function computeAviatorMultiplier(elapsedMs: number): number {
    const elapsedSec = Math.max(0, elapsedMs / 1000);
    const mult = Math.exp(AVIATOR_CONFIG.GROWTH_RATE * elapsedSec);
    return Math.max(1.0, Math.floor(mult * 100) / 100);
  }

  function computeAviatorFlightDurationMs(crashPoint: number): number {
    if (crashPoint <= 1.0) return 220;
    return Math.max(280, Math.round((Math.log(crashPoint) / AVIATOR_CONFIG.GROWTH_RATE) * 1000));
  }

  function formatIstTimeHms(ms: number): string {
    const ist = new Date(ms + 5.5 * 60 * 60 * 1000);
    const hh = String(ist.getUTCHours()).padStart(2, '0');
    const mm = String(ist.getUTCMinutes()).padStart(2, '0');
    const ss = String(ist.getUTCSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function formatIstDateMmDd(ms: number): string {
    const ist = new Date(ms + 5.5 * 60 * 60 * 1000);
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
    const yy = String(ist.getUTCFullYear()).slice(-2);
    return `${dd}-${mm}-${yy}`;
  }

  function maskPhoneForAviator(phone: string): string {
    if (!phone || phone.length < 2) return '1***0';
    return `${phone[0]}***${phone[phone.length - 1]}`;
  }

  const CROWD_BET_AMOUNTS = [
    8000, 7000, 6000, 5000, 4000, 3200, 2500, 2000, 1500, 1200, 1000, 800, 600, 500, 400, 300, 250,
    200, 150, 100, 80, 50, 30, 20, 10,
  ];

  function buildRoundCrowdBets(roundId: string): {
    targetTotalBets: number;
    crowdBets: InternalAviatorCrowdBet[];
  } {
    // Strictly 80 to 185 demo users per round (never saved to DB or history)
    const targetTotalBets = crypto.randomInt(80, 186);
    const visibleCount = 20;
    const crowdBets: InternalAviatorCrowdBet[] = [];
    for (let i = 0; i < visibleCount; i++) {
      const firstDigit = crypto.randomInt(1, 10);
      const lastDigit = crypto.randomInt(0, 10);
      const betAmount = CROWD_BET_AMOUNTS[crypto.randomInt(0, CROWD_BET_AMOUNTS.length)];
      const tierRoll = csprngFloat01();
      const targetCashout =
        tierRoll < 0.62
          ? csprngRange2(1.15, 2.15)
          : tierRoll < 0.9
            ? csprngRange2(2.16, 5.5)
            : csprngRange2(5.51, 18.0);
      const joinOffsetMs = crypto.randomInt(0, Math.max(500, AVIATOR_CONFIG.WAITING_DURATION_MS - 600));
      crowdBets.push({
        id: `cb_${roundId}_${i}`,
        maskedUser: `${firstDigit}***${lastDigit}`,
        avatarIndex: i % 8,
        betAmount,
        targetCashout,
        joinOffsetMs,
      });
    }
    crowdBets.sort((a, b) => b.betAmount - a.betAmount);
    return { targetTotalBets, crowdBets };
  }

  const AVIATOR_MAX_HISTORY = 18;

  // Factory for independent 24/7 Aviator instances ('main' & 'spribe')
  function createAviatorEngine(
    channel: AviatorChannel,
    roundSeqBase: number,
    initialStartOffsetMs: number,
    fixedPattern?: readonly number[]
  ) {
    const historyDocRef = doc(db, 'aviator_history', channel);
    const patternSequencer =
      fixedPattern && fixedPattern.length > 0
        ? createAviatorPatternSequencer(fixedPattern, 0)
        : null;

    let roundSeq = roundSeqBase + Math.floor(Math.max(0, Date.now() - 1770000000000) / 10000);
    // Hydrated from Firestore and capped strictly at the last 18 completed provably fair rounds
    const history: AviatorRoundHistoryItem[] = [];
    const topWinsPool: AviatorTopWinRecord[] = [];
    const settlingBetIds = new Set<string>();
    let previousRound: AviatorPreviousRoundSummary | null = null;
    let historyLoaded = false;
    let historyLoadPromise: Promise<void> | null = null;
    let historyWriteChain: Promise<void> = Promise.resolve();

    function sanitizeHexString(value: unknown, maxLen = 128): string {
      if (typeof value !== 'string') return '';
      const trimmed = value.trim().toLowerCase();
      if (!trimmed || trimmed.length > maxLen) return '';
      return /^[0-9a-f]+$/.test(trimmed) ? trimmed : '';
    }

    function sanitizeSeedString(value: unknown, maxLen = 128): string {
      if (typeof value !== 'string') return '';
      const trimmed = value.trim();
      if (!trimmed || trimmed.length > maxLen) return '';
      return /^[A-Za-z0-9]+$/.test(trimmed) ? trimmed : '';
    }

    function sanitizePlayerSeeds(raw: unknown): ProvablyFairPlayerSeed[] {
      if (!Array.isArray(raw)) return [];
      const out: ProvablyFairPlayerSeed[] = [];
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const maskedUser = typeof r.maskedUser === 'string' ? r.maskedUser.trim().slice(0, 16) : '';
        const seed = sanitizeSeedString(r.seed, 48);
        const avatarIndex = typeof r.avatarIndex === 'number' && Number.isFinite(r.avatarIndex)
          ? Math.abs(Math.floor(r.avatarIndex)) % 8
          : out.length % 8;
        if (maskedUser && seed) {
          out.push({ maskedUser, avatarIndex, seed });
        }
        if (out.length === 3) break;
      }
      return out;
    }

    function sanitizeHistoryList(raw: unknown): AviatorRoundHistoryItem[] {
      if (!Array.isArray(raw)) return [];
      const byRoundId = new Map<string, AviatorRoundHistoryItem>();
      for (const entry of raw) {
        if (!entry || typeof entry !== 'object') continue;
        const e = entry as Record<string, unknown>;
        const roundId = typeof e.roundId === 'string' ? e.roundId.trim() : '';
        if (!/^[0-9]{4,24}$/.test(roundId)) continue;
        const rawCrash = typeof e.crashPoint === 'number' ? e.crashPoint : Number(e.crashPoint);
        if (!Number.isFinite(rawCrash) || rawCrash < 1 || rawCrash > 10000) continue;
        const crashPoint = round2(Math.max(1, Math.min(10000, rawCrash)));
        const rawTime = typeof e.timeStr === 'string' ? e.timeStr.trim() : '';
        const timeStr =
          rawTime.length >= 4 && rawTime.length <= 24 ? rawTime : formatIstTimeHms(Date.now());
        const rawMs = typeof e.crashedAtMs === 'number' ? e.crashedAtMs : Number(e.crashedAtMs);
        const crashedAtMs =
          Number.isFinite(rawMs) && rawMs >= 0 && rawMs <= 9999999999999 ? Math.floor(rawMs) : 0;

        let serverSeed = sanitizeSeedString(e.serverSeed, 128);
        let sha256Hash = sanitizeHexString(e.sha256Hash, 128);
        let clientSeed = sanitizeSeedString(e.clientSeed, 128);
        let playerSeeds = sanitizePlayerSeeds(e.playerSeeds);
        let combinedHash = sanitizeHexString(e.combinedHash, 128);
        let hex13 = sanitizeHexString(e.hex13, 16);
        let decimal = typeof e.decimal === 'number' && Number.isSafeInteger(e.decimal) && e.decimal >= 0
          ? e.decimal
          : hex13.length === 13
            ? Number.parseInt(hex13, 16)
            : 0;
        const rawNonce = typeof e.nonce === 'string' ? e.nonce.trim() : '';
        const nonce = rawNonce && rawNonce.length <= 32 ? rawNonce : roundId;
        const rawRtp = typeof e.rtp === 'number' ? e.rtp : Number(e.rtp);
        const rtp = Number.isFinite(rawRtp) && rawRtp > 0 && rawRtp < 1 ? rawRtp : CRASH_RTP;
        const rawMax = typeof e.maxMultiplier === 'number' ? e.maxMultiplier : Number(e.maxMultiplier);
        const maxMultiplier =
          Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 100000
            ? rawMax
            : CRASH_MAX_MULTIPLIER;

        // Upgrade any pre-SHA512 legacy history entry so every round chip has full SHA-512 proof
        if (!serverSeed || playerSeeds.length !== 3 || combinedHash.length !== 128 || hex13.length !== 13) {
          const upgraded = generateProvablyFairRound({
            nonce: roundId,
            rtp,
            maxMultiplier,
          });
          serverSeed = upgraded.serverSeed;
          sha256Hash = upgraded.serverSeedHash;
          clientSeed = upgraded.clientSeed;
          playerSeeds = upgraded.playerSeeds;
          combinedHash = upgraded.combinedHash;
          hex13 = upgraded.hex13;
          decimal = upgraded.decimal;
        }

        const prev = byRoundId.get(roundId);
        const prevHasSha512 = Boolean(prev?.combinedHash && prev.combinedHash.length === 128);
        const currHasSha512 = combinedHash.length === 128;
        if (!prev || crashedAtMs > prev.crashedAtMs || (currHasSha512 && !prevHasSha512)) {
          byRoundId.set(roundId, {
            roundId,
            crashPoint,
            serverSeed,
            sha256Hash,
            clientSeed,
            playerSeeds,
            combinedHash,
            hex13,
            decimal,
            nonce,
            digest: combinedHash,
            rtp,
            maxMultiplier,
            timeStr,
            crashedAtMs,
          });
        }
      }

      return Array.from(byRoundId.values())
        .sort((a, b) => {
          if (b.crashedAtMs !== a.crashedAtMs) return b.crashedAtMs - a.crashedAtMs;
          return Number(b.roundId) - Number(a.roundId);
        })
        .slice(0, AVIATOR_MAX_HISTORY);
    }

    function applyMergedHistory(
      primary: AviatorRoundHistoryItem[],
      secondary: AviatorRoundHistoryItem[]
    ): AviatorRoundHistoryItem[] {
      const merged = sanitizeHistoryList([...primary, ...secondary]);
      history.splice(0, history.length, ...merged);
      for (const item of merged) {
        const seqNum = Number(item.roundId);
        if (Number.isSafeInteger(seqNum) && seqNum >= roundSeq) {
          roundSeq = seqNum;
        }
      }
      return merged;
    }

    function toFirestoreHistoryEntries(items: AviatorRoundHistoryItem[]) {
      return items.slice(0, AVIATOR_MAX_HISTORY).map((item) => ({
        roundId: item.roundId,
        crashPoint: round2(Math.max(1, Math.min(10000, item.crashPoint))),
        serverSeed: item.serverSeed || '',
        sha256Hash: item.sha256Hash || '',
        clientSeed: item.clientSeed || '',
        playerSeeds: item.playerSeeds || [],
        combinedHash: item.combinedHash || '',
        hex13: item.hex13 || '',
        decimal: typeof item.decimal === 'number' ? item.decimal : 0,
        nonce: item.nonce || item.roundId,
        digest: item.combinedHash || item.digest || '',
        rtp: typeof item.rtp === 'number' && item.rtp > 0 && item.rtp < 1 ? item.rtp : CRASH_RTP,
        maxMultiplier:
          typeof item.maxMultiplier === 'number' && item.maxMultiplier >= 1
            ? item.maxMultiplier
            : CRASH_MAX_MULTIPLIER,
        timeStr:
          item.timeStr.length >= 4 && item.timeStr.length <= 24
            ? item.timeStr
            : formatIstTimeHms(item.crashedAtMs || Date.now()),
        crashedAtMs: Math.max(0, Math.min(9999999999999, Math.floor(item.crashedAtMs || Date.now()))),
      }));
    }

    function pushTopWinRecord(entry: AviatorTopWinRecord) {
      const existingIdx = topWinsPool.findIndex((t) => t.id === entry.id);
      if (existingIdx >= 0) {
        topWinsPool[existingIdx] = entry;
      } else {
        topWinsPool.push(entry);
      }
      // Keep highest cashout amounts at the top (real & crowd winners ranked by winAmount desc)
      topWinsPool.sort((a, b) => b.winAmount - a.winAmount);
      if (topWinsPool.length > 60) {
        topWinsPool.length = 60;
      }
    }

    function seedInitialTopWinsFromHistory() {
      if (topWinsPool.length >= 12) return;
      const now = Date.now();
      const timeframes: Array<'Day' | 'Month' | 'Year'> = ['Day', 'Month', 'Year'];
      const highStakes = [8000, 7000, 6000, 5000, 4000, 3200, 2500, 2000, 1500, 1000];
      for (let i = 0; i < history.length; i += 1) {
        const h = history[i];
        if (h.crashPoint < 1.25) continue;
        const betAmount = highStakes[crypto.randomInt(0, highStakes.length)];
        const cashoutRatio = 0.55 + csprngFloat01() * 0.4;
        const cashoutMult = round2(Math.max(1.12, Math.min(h.crashPoint - 0.02, 1 + (h.crashPoint - 1) * cashoutRatio)));
        const winAmount = round2(betAmount * cashoutMult);
        const firstDigit = crypto.randomInt(1, 10);
        const lastDigit = crypto.randomInt(0, 10);
        const ts = h.crashedAtMs || now - i * 20000;
        pushTopWinRecord({
          id: `top_seed_${h.roundId}_${i}`,
          maskedUser: `${firstDigit}***${lastDigit}`,
          avatarIndex: i % 8,
          dateLabel: formatIstDateMmDd(ts),
          betAmount,
          winAmount,
          resultMultiplier: cashoutMult,
          roundMaxMultiplier: h.crashPoint,
          timeframe: timeframes[i % 3],
        });
      }
    }

    let hasClientActivity = false;

    function backfillProvablyFairHistoryIfNeeded(): boolean {
      if (history.length >= AVIATOR_MAX_HISTORY) return false;
      const needed = AVIATOR_MAX_HISTORY - history.length;
      let earliestSeq =
        history.length > 0
          ? Math.min(...history.map((h) => Number(h.roundId)).filter((n) => Number.isSafeInteger(n)))
          : Number(currentRound.roundId);
      if (!Number.isSafeInteger(earliestSeq) || earliestSeq <= AVIATOR_MAX_HISTORY + 10) {
        earliestSeq = roundSeq;
      }
      let earliestMs =
        history.length > 0
          ? Math.min(...history.map((h) => h.crashedAtMs).filter((m) => m > 0))
          : Date.now() - 12000;
      if (!Number.isFinite(earliestMs) || earliestMs <= 0) {
        earliestMs = Date.now() - 12000;
      }

      const generated: AviatorRoundHistoryItem[] = [];
      const tailPatternValues = patternSequencer
        ? patternSequencer.getPreviousValues(needed, 0)
        : [];
      for (let i = 1; i <= needed; i++) {
        const rid = String(earliestSeq - i);
        const ts = Math.max(1000, earliestMs - i * 19500);
        const fair = generateProvablyFairRound({
          nonce: rid,
          rtp: CRASH_RTP,
          maxMultiplier: CRASH_MAX_MULTIPLIER,
        });
        const crashPoint = patternSequencer
          ? tailPatternValues[i - 1]
          : fair.crashPoint;
        generated.push({
          roundId: rid,
          crashPoint,
          serverSeed: fair.serverSeed,
          sha256Hash: fair.serverSeedHash,
          clientSeed: fair.clientSeed,
          playerSeeds: fair.playerSeeds,
          combinedHash: fair.combinedHash,
          hex13: fair.hex13,
          decimal: fair.decimal,
          nonce: fair.nonce,
          digest: fair.combinedHash,
          rtp: fair.rtp,
          maxMultiplier: fair.maxMultiplier,
          timeStr: formatIstTimeHms(ts),
          crashedAtMs: ts,
        });
      }
      applyMergedHistory(history, generated);
      return true;
    }

    function ensureHistoryHydrated(): Promise<void> {
      hasClientActivity = true;
      if (historyLoaded) return Promise.resolve();
      if (historyLoadPromise) return historyLoadPromise;
      historyLoadPromise = (async () => {
        try {
          const snap = await getDoc(historyDocRef);
          let patternChanged = false;
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            const storedPatternSig =
              typeof data.patternSignature === 'string' ? data.patternSignature : '';
            if (patternSequencer && storedPatternSig !== patternSequencer.signature) {
              patternChanged = true;
            } else {
              const dbRounds = sanitizeHistoryList(data.rounds);
              applyMergedHistory(history, dbRounds);
            }
          }
          const didBackfill = backfillProvablyFairHistoryIfNeeded();
          seedInitialTopWinsFromHistory();
          if ((didBackfill || patternChanged) && history.length > 0) {
            const dbPayloadRounds = toFirestoreHistoryEntries(history);
            await setDoc(historyDocRef, {
              id: channel,
              ...(patternSequencer ? { patternSignature: patternSequencer.signature } : {}),
              rounds: dbPayloadRounds,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
          historyLoaded = true;
        } catch (err) {
          console.error(`Aviator [${channel}] history hydration error:`, err);
          backfillProvablyFairHistoryIfNeeded();
          seedInitialTopWinsFromHistory();
          historyLoadPromise = null;
        }
      })();
      return historyLoadPromise;
    }

    function persistHistoryRound(newItem: AviatorRoundHistoryItem): void {
      applyMergedHistory([newItem], history);
      if (!hasClientActivity) return;
      historyWriteChain = historyWriteChain
        .then(async () => {
          const merged = await runTransaction(db, async (tx) => {
            const snap = await tx.get(historyDocRef);
            const existingDbRounds =
              snap.exists() &&
              (!patternSequencer ||
                (snap.data() as Record<string, unknown>).patternSignature ===
                  patternSequencer.signature)
                ? sanitizeHistoryList((snap.data() as Record<string, unknown>).rounds)
                : [];
            // Strictly keep newest 18 completed rounds; older records beyond 18 are automatically removed
            const nextRounds = sanitizeHistoryList([newItem, ...history, ...existingDbRounds]);
            const dbPayloadRounds = toFirestoreHistoryEntries(nextRounds);
            if (snap.exists()) {
              tx.update(historyDocRef, {
                ...(patternSequencer ? { patternSignature: patternSequencer.signature } : {}),
                rounds: dbPayloadRounds,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.set(historyDocRef, {
                id: channel,
                ...(patternSequencer ? { patternSignature: patternSequencer.signature } : {}),
                rounds: dbPayloadRounds,
                updatedAt: serverTimestamp(),
              });
            }
            return nextRounds;
          });
          applyMergedHistory(merged, history);
          historyLoaded = true;
        })
        .catch((err) => {
          console.error(`Aviator [${channel}] history persist error:`, err);
        });
    }

    function createNextRound(startNowMs: number): InternalAviatorRound {
      roundSeq += 1;
      const roundId = String(roundSeq);
      const waitingStartMs = startNowMs;
      const waitingEndMs = waitingStartMs + AVIATOR_CONFIG.WAITING_DURATION_MS;
      const flightStartMs = waitingEndMs;
      const { targetTotalBets, crowdBets } = buildRoundCrowdBets(roundId);
      const seedPlayers = crowdBets.slice(0, 3).map((cb) => ({
        maskedUser: cb.maskedUser,
        avatarIndex: cb.avatarIndex,
      }));
      const fair = generateProvablyFairRound({
        nonce: roundId,
        players: seedPlayers,
        rtp: CRASH_RTP,
        maxMultiplier: CRASH_MAX_MULTIPLIER,
      });
      const crashPoint = patternSequencer ? patternSequencer.next() : fair.crashPoint;
      return {
        roundId,
        phase: 'waiting',
        serverSeed: fair.serverSeed,
        serverSeedHash: fair.serverSeedHash,
        clientSeed: fair.clientSeed,
        playerSeeds: fair.playerSeeds,
        nonce: fair.nonce,
        combinedHash: fair.combinedHash,
        hex13: fair.hex13,
        decimal: fair.decimal,
        rtp: fair.rtp,
        maxMultiplier: fair.maxMultiplier,
        crashPoint,
        waitingStartMs,
        waitingEndMs,
        flightStartMs,
        crashAtMs: 0,
        crashedAtMs: 0,
        nextRoundStartMs: 0,
        targetTotalBets,
        crowdBets,
        realBets: new Map(),
        pendingBetTxCount: 0,
      };
    }

    let currentRound: InternalAviatorRound = createNextRound(Date.now() - initialStartOffsetMs);

    function recordRealTopWin(bet: InternalAviatorRealBet, multiplier: number, payoutAmount: number) {
      const now = Date.now();
      const entry: AviatorTopWinRecord = {
        id: `top_${bet.id}`,
        maskedUser: bet.maskedUser,
        avatarIndex: Math.abs(bet.phone.charCodeAt(bet.phone.length - 1)) % 8,
        dateLabel: formatIstDateMmDd(now),
        betAmount: bet.amount,
        winAmount: payoutAmount,
        resultMultiplier: multiplier,
        roundMaxMultiplier: multiplier,
        timeframe: 'Day',
      };
      pushTopWinRecord(entry);
    }

    function recordRoundTopCashouts(r: InternalAviatorRound, now: number) {
      const dateLabel = formatIstDateMmDd(now);
      // Record highest-cashout crowd players from this round alongside real player cashouts
      const winners = r.crowdBets
        .filter((cb) => cb.targetCashout < r.crashPoint)
        .map((cb) => ({
          cb,
          winAmount: round2(cb.betAmount * cb.targetCashout),
        }))
        .sort((a, b) => b.winAmount - a.winAmount)
        .slice(0, 3);

      for (const w of winners) {
        pushTopWinRecord({
          id: `top_cb_${r.roundId}_${w.cb.id}`,
          maskedUser: w.cb.maskedUser,
          avatarIndex: w.cb.avatarIndex,
          dateLabel,
          betAmount: w.cb.betAmount,
          winAmount: w.winAmount,
          resultMultiplier: w.cb.targetCashout,
          roundMaxMultiplier: r.crashPoint,
          timeframe: 'Day',
        });
      }
    }

    async function settleCashoutInFirestore(
      bet: InternalAviatorRealBet,
      multiplier: number
    ): Promise<{ payoutAmount: number; updatedAccount: AccountSummary }> {
      if (settlingBetIds.has(bet.id)) {
        throw new Error('BET_ALREADY_SETTLING');
      }
      settlingBetIds.add(bet.id);
      try {
        const payoutAmount = round2(bet.amount * multiplier);
        const netProfit = round2(payoutAmount - bet.amount);
        const accountRef = doc(db, 'accounts', bet.phone);
        const betRef = doc(db, 'accounts', bet.phone, 'aviator_bets', bet.id);
        const todayKey = getIstDateKey(getIstNow());
        let updatedAcctData: Record<string, unknown> = {};

        await runTransaction(db, async (tx) => {
          const [acctSnap, betSnap] = await Promise.all([tx.get(accountRef), tx.get(betRef)]);
          if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
          if (!betSnap.exists()) throw new Error('BET_NOT_FOUND');

          const betData = betSnap.data() as Record<string, unknown>;
          if (betData.status !== 'Active') {
            throw new Error('BET_NOT_ACTIVE');
          }

          const acctData = acctSnap.data() as Record<string, unknown>;
          const currentBal =
            typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
              ? round2(acctData.balance)
              : 0;
          const nextBalance = round2(currentBal + payoutAmount);

          tx.update(accountRef, {
            balance: nextBalance,
            updatedAt: serverTimestamp(),
          });

          tx.update(betRef, {
            status: 'CashedOut',
            cashoutMultiplier: multiplier,
            crashMultiplier: 0,
            payoutAmount,
            serverSeed: '',
            sha256Hash:
              currentRound.roundId === bet.roundId ? currentRound.serverSeedHash : '',
            updatedAt: serverTimestamp(),
          });

          const txId = `tx_avw_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
          tx.set(doc(db, 'accounts', bet.phone, 'transactions', txId), {
            phone: bet.phone,
            id: txId,
            type: 'Game moved out',
            detail: `Aviator ${multiplier.toFixed(2)}x Win`,
            amount: payoutAmount,
            direction: 'credit',
            remark: `Round ${bet.roundId} cash out at ${multiplier.toFixed(2)}x`,
            createdAt: serverTimestamp(),
          });

          const gameBetId = `gb_av_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
          tx.set(doc(db, 'accounts', bet.phone, 'bets', gameBetId), {
            phone: bet.phone,
            id: gameBetId,
            category: 'video',
            betTab: 'Original',
            gameName: 'Aviator',
            period: bet.roundId,
            betAmount: bet.amount,
            payoutAmount,
            netProfit,
            status: 'Win',
            dateKey: todayKey,
            createdAt: serverTimestamp(),
          });

          updatedAcctData = {
            ...acctData,
            balance: nextBalance,
          };
        });

        bet.status = 'CashedOut';
        bet.cashoutMultiplier = multiplier;
        bet.payoutAmount = payoutAmount;
        recordRealTopWin(bet, multiplier, payoutAmount);

        return {
          payoutAmount,
          updatedAccount: buildAccountSummary(bet.phone, updatedAcctData),
        };
      } finally {
        settlingBetIds.delete(bet.id);
      }
    }

    function settleLostBetsForRound(round: InternalAviatorRound) {
      const todayKey = getIstDateKey(getIstNow());
      for (const bet of round.realBets.values()) {
        const betRef = doc(db, 'accounts', bet.phone, 'aviator_bets', bet.id);
        if (bet.status === 'CashedOut') {
          updateDoc(betRef, {
            crashMultiplier: round.crashPoint,
            serverSeed: round.serverSeed,
            sha256Hash: round.serverSeedHash,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          continue;
        }
        if (bet.status !== 'Active' || settlingBetIds.has(bet.id)) continue;
        bet.status = 'Lost';
        bet.payoutAmount = 0;
        updateDoc(betRef, {
          status: 'Lost',
          cashoutMultiplier: 0,
          crashMultiplier: round.crashPoint,
          payoutAmount: 0,
          serverSeed: round.serverSeed,
          sha256Hash: round.serverSeedHash,
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        const gameBetId = `gb_avl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        setDoc(doc(db, 'accounts', bet.phone, 'bets', gameBetId), {
          phone: bet.phone,
          id: gameBetId,
          category: 'video',
          betTab: 'Original',
          gameName: 'Aviator',
          period: round.roundId,
          betAmount: bet.amount,
          payoutAmount: 0,
          netProfit: round2(-bet.amount),
          status: 'Loss',
          dateKey: todayKey,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    function buildPreviousRoundSnapshot(r: InternalAviatorRound): AviatorPreviousRoundSummary {
      const bets: AviatorLiveBetEntry[] = [];
      let totalWinAmount = 0;
      for (const rb of r.realBets.values()) {
        if (rb.status === 'Cancelled') continue;
        const cashedOut = rb.status === 'CashedOut';
        if (cashedOut) totalWinAmount = round2(totalWinAmount + rb.payoutAmount);
        bets.push({
          id: rb.id,
          maskedUser: rb.maskedUser,
          avatarIndex: 0,
          betAmount: rb.amount,
          cashoutMultiplier: cashedOut ? rb.cashoutMultiplier : null,
          cashoutAmount: cashedOut ? rb.payoutAmount : null,
        });
      }
      for (const cb of r.crowdBets) {
        const cashedOut = cb.targetCashout < r.crashPoint;
        const winAmt = cashedOut ? round2(cb.betAmount * cb.targetCashout) : null;
        if (winAmt !== null) totalWinAmount = round2(totalWinAmount + winAmt);
        bets.push({
          id: cb.id,
          maskedUser: cb.maskedUser,
          avatarIndex: cb.avatarIndex,
          betAmount: cb.betAmount,
          cashoutMultiplier: cashedOut ? cb.targetCashout : null,
          cashoutAmount: winAmt,
        });
      }
      return {
        roundId: r.roundId,
        crashPoint: r.crashPoint,
        totalWinAmount,
        bets: bets.slice(0, 24),
      };
    }

    // Continuous 24/7 independent background tick loop (100ms resolution)
    setInterval(() => {
      const now = Date.now();
      const r = currentRound;

      if (r.phase === 'waiting') {
        if (now >= r.waitingEndMs && (r.pendingBetTxCount === 0 || now >= r.waitingEndMs + 800)) {
          // Crash point was already cryptographically committed before betting opened
          r.flightStartMs = now;
          r.crashAtMs = now + computeAviatorFlightDurationMs(r.crashPoint);
          r.phase = 'flying';
        }
        return;
      }

      if (r.phase === 'flying') {
        if (now >= r.crashAtMs) {
          r.phase = 'crashed';
          r.crashedAtMs = now;
          r.nextRoundStartMs = now + AVIATOR_CONFIG.CRASHED_DURATION_MS;
          previousRound = buildPreviousRoundSnapshot(r);
          persistHistoryRound({
            roundId: r.roundId,
            crashPoint: r.crashPoint,
            serverSeed: r.serverSeed,
            sha256Hash: r.serverSeedHash,
            clientSeed: r.clientSeed,
            playerSeeds: r.playerSeeds,
            combinedHash: r.combinedHash,
            hex13: r.hex13,
            decimal: r.decimal,
            nonce: r.nonce,
            digest: r.combinedHash,
            rtp: r.rtp,
            maxMultiplier: r.maxMultiplier,
            timeStr: formatIstTimeHms(now),
            crashedAtMs: now,
          });
          for (const tw of topWinsPool) {
            if (tw.id.startsWith(`top_avb_${r.roundId}_`)) {
              tw.roundMaxMultiplier = r.crashPoint;
            }
          }
          recordRoundTopCashouts(r, now);
          settleLostBetsForRound(r);
          return;
        }

        const currentMult = computeAviatorMultiplier(now - r.flightStartMs);
        for (const bet of r.realBets.values()) {
          if (
            bet.status === 'Active' &&
            bet.autoCashout !== null &&
            bet.autoCashout >= AVIATOR_CONFIG.MIN_AUTO_CASHOUT &&
            bet.autoCashout < r.crashPoint &&
            currentMult >= bet.autoCashout &&
            !settlingBetIds.has(bet.id)
          ) {
            settleCashoutInFirestore(bet, bet.autoCashout).catch(() => {});
          }
        }
        return;
      }

      if (r.phase === 'crashed') {
        if (now >= r.nextRoundStartMs) {
          currentRound = createNextRound(now);
        }
      }
    }, 100);

    return {
      channel,
      getCurrentRound: () => currentRound,
      getHistory: () => history,
      getTopWinsPool: () => topWinsPool,
      getPreviousRound: () => previousRound,
      isHistoryLoaded: () => historyLoaded,
      ensureHistoryHydrated,
      settlingBetIds,
      settleCashoutInFirestore,
    };
  }

  // Two completely independent 24/7 Aviator engines ('main' Game 1 with fixed pattern + 'spribe' Game 2)
  const aviatorEngines: Record<AviatorChannel, ReturnType<typeof createAviatorEngine>> = {
    main: createAviatorEngine('main', 34480200, 0, AVIATOR_GAME_1_PATTERN),
    spribe: createAviatorEngine('spribe', 54480200, 2900),
  };

  function resolveAviatorChannel(raw: unknown): AviatorChannel {
    return raw === 'spribe' ? 'spribe' : 'main';
  }

  app.get('/api/aviator/state', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const channel = resolveAviatorChannel(req.query.channel);
      const engine = aviatorEngines[channel];
      if (!engine.isHistoryLoaded()) {
        await Promise.race([
          engine.ensureHistoryHydrated(),
          new Promise<void>((resolve) => setTimeout(resolve, 2500)),
        ]);
      }
      const phone = req.authPhone!;
      const now = Date.now();
      const r = engine.getCurrentRound();

      const currentMultiplier =
        r.phase === 'waiting'
          ? 1.0
          : r.phase === 'flying'
            ? Math.min(r.crashPoint, computeAviatorMultiplier(now - r.flightStartMs))
            : r.crashPoint;

      // Build All Bets count strictly 80..185 demo users + live real users
      let demoCount = r.targetTotalBets;
      if (r.phase === 'waiting') {
        const elapsedWait = Math.max(0, now - r.waitingStartMs);
        const progress = Math.min(1, elapsedWait / AVIATOR_CONFIG.WAITING_DURATION_MS);
        demoCount = Math.max(
          28,
          Math.min(r.targetTotalBets, Math.floor(r.targetTotalBets * (0.35 + 0.65 * progress)))
        );
      }

      const liveAllBets: AviatorLiveBetEntry[] = [];
      for (const rb of r.realBets.values()) {
        if (rb.status === 'Cancelled') continue;
        liveAllBets.push({
          id: rb.id,
          maskedUser: rb.maskedUser,
          avatarIndex: 0,
          betAmount: rb.amount,
          cashoutMultiplier: rb.status === 'CashedOut' ? rb.cashoutMultiplier : null,
          cashoutAmount: rb.status === 'CashedOut' ? rb.payoutAmount : null,
          isCurrentUser: rb.phone === phone,
        });
      }

      const elapsedWait = Math.max(0, now - r.waitingStartMs);
      for (const cb of r.crowdBets) {
        if (r.phase === 'waiting' && elapsedWait < cb.joinOffsetMs) continue;
        const cashedOut =
          (r.phase === 'flying' || r.phase === 'crashed') &&
          cb.targetCashout <= currentMultiplier &&
          cb.targetCashout < r.crashPoint;
        liveAllBets.push({
          id: cb.id,
          maskedUser: cb.maskedUser,
          avatarIndex: cb.avatarIndex,
          betAmount: cb.betAmount,
          cashoutMultiplier: cashedOut ? cb.targetCashout : null,
          cashoutAmount: cashedOut ? round2(cb.betAmount * cb.targetCashout) : null,
        });
      }

      const p1 = r.realBets.get(`${phone}:1`) || null;
      const p2 = r.realBets.get(`${phone}:2`) || null;
      const toActiveBetDto = (b: InternalAviatorRealBet | null): AviatorActiveBet | null =>
        b && b.status !== 'Cancelled'
          ? {
              id: b.id,
              panel: b.panel,
              roundId: b.roundId,
              amount: b.amount,
              autoCashout: b.autoCashout,
              status: b.status,
              cashoutMultiplier: b.cashoutMultiplier,
              payoutAmount: b.payoutAmount,
            }
          : null;

      // Load user's account + persisted My Bets from Firestore
      const includeMyBets = req.query.lite !== '1';
      const acctSnap = await getDoc(doc(db, 'accounts', phone));
      const account = acctSnap.exists()
        ? buildAccountSummary(phone, acctSnap.data() as Record<string, unknown>)
        : null;

      let myBets: AviatorMyBetRecord[] = [];
      if (includeMyBets) {
        const myBetsSnap = await getDocs(
          query(
            collection(db, 'accounts', phone, 'aviator_bets'),
            where('phone', '==', phone),
            limit(40)
          )
        );
        myBets = myBetsSnap.docs
          .map((d) => {
            const bd = d.data() as Record<string, unknown>;
            return {
              id: String(bd.id || d.id),
              roundId: String(bd.roundId || ''),
              panel: (bd.panel === 2 ? 2 : 1) as 1 | 2,
              betAmount: typeof bd.betAmount === 'number' ? round2(bd.betAmount) : 0,
              cashoutMultiplier:
                typeof bd.cashoutMultiplier === 'number' ? round2(bd.cashoutMultiplier) : 0,
              crashMultiplier:
                typeof bd.crashMultiplier === 'number' ? round2(bd.crashMultiplier) : 0,
              payoutAmount: typeof bd.payoutAmount === 'number' ? round2(bd.payoutAmount) : 0,
              status: String(bd.status || 'Lost') as AviatorMyBetRecord['status'],
              serverSeed: String(bd.serverSeed || ''),
              sha256Hash: String(bd.sha256Hash || ''),
              timeStr: String(bd.timeStr || ''),
              dateStr: String(bd.dateStr || ''),
              createdAtMs: typeof bd.createdAtMs === 'number' ? bd.createdAtMs : 0,
            };
          })
          .filter((b) => b.status !== 'Cancelled')
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 30);
      }

      let liveTotalWinAmount = 0;
      for (const entry of liveAllBets) {
        if (entry.cashoutAmount !== null) {
          liveTotalWinAmount = round2(liveTotalWinAmount + entry.cashoutAmount);
        }
      }

      // Never expose serverSeed or crashPoint before phase === 'crashed'
      res.json({
        channel,
        roundId: r.roundId,
        phase: r.phase,
        serverNowMs: now,
        waitingStartMs: r.waitingStartMs,
        waitingEndMs: r.waitingEndMs,
        flightStartMs: r.flightStartMs,
        crashedAtMs: r.crashedAtMs,
        nextRoundStartMs: r.nextRoundStartMs,
        currentMultiplier,
        crashPoint: r.phase === 'crashed' ? r.crashPoint : null,
        serverSeedHash: r.serverSeedHash,
        clientSeed: r.clientSeed,
        nonce: r.nonce,
        history: engine.getHistory().slice(0, AVIATOR_MAX_HISTORY),
        activeBets: {
          panel1: toActiveBetDto(p1),
          panel2: toActiveBetDto(p2),
        },
        myBets,
        allBetsCount: demoCount + r.realBets.size,
        allBetsTotalCount: r.targetTotalBets + r.realBets.size,
        totalWinAmount: liveTotalWinAmount,
        allBets: liveAllBets.slice(0, 24),
        previousRound: engine.getPreviousRound(),
        topWins: engine.getTopWinsPool().slice(0, 25),
        account,
      });
    } catch (err) {
      console.error('Aviator state error:', err);
      res.status(500).json({ error: 'Unable to sync Aviator game state' });
    }
  });

  app.post(
    '/api/aviator/bet',
    requireAuth,
    rateLimit('aviator-bet', 30, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const allowedKeys = new Set(['panel', 'amount', 'autoCashout', 'channel']);
        for (const k of Object.keys(body)) {
          if (!allowedKeys.has(k)) {
            res.status(400).json({ error: 'Invalid request payload' });
            return;
          }
        }

        const channel = resolveAviatorChannel(body.channel);
        const engine = aviatorEngines[channel];
        const panel = body.panel === 2 ? 2 : body.panel === 1 ? 1 : 0;
        const amount = round2(Number(body.amount));
        const rawAuto = body.autoCashout;
        const autoCashout =
          rawAuto !== null && rawAuto !== undefined && Number.isFinite(Number(rawAuto))
            ? round2(Number(rawAuto))
            : null;

        if (panel !== 1 && panel !== 2) {
          res.status(400).json({ error: 'Invalid bet panel' });
          return;
        }
        if (!Number.isFinite(amount) || amount < AVIATOR_CONFIG.MIN_BET || amount > AVIATOR_CONFIG.MAX_BET) {
          res.status(400).json({
            error: `Bet amount must be between ₹${AVIATOR_CONFIG.MIN_BET} and ₹${AVIATOR_CONFIG.MAX_BET.toLocaleString('en-IN')}`,
          });
          return;
        }
        if (
          autoCashout !== null &&
          (autoCashout < AVIATOR_CONFIG.MIN_AUTO_CASHOUT ||
            autoCashout > AVIATOR_CONFIG.MAX_AUTO_CASHOUT)
        ) {
          res.status(400).json({
            error: `Auto cash out must be between ${AVIATOR_CONFIG.MIN_AUTO_CASHOUT}x and ${AVIATOR_CONFIG.MAX_AUTO_CASHOUT}x`,
          });
          return;
        }

        const now = Date.now();
        const r = engine.getCurrentRound();
        // Strict cutoff 250ms before takeoff prevents late browser-forged bet races
        if (r.phase !== 'waiting' || now >= r.waitingEndMs - 250) {
          res.status(409).json({ error: 'Round already in flight — bet queued for next round' });
          return;
        }

        const betKey = `${phone}:${panel}`;
        const existingBet = r.realBets.get(betKey);
        if (existingBet && existingBet.status === 'Active') {
          res.status(409).json({ error: 'Bet already placed on this panel for current round' });
          return;
        }

        const betId = `avb_${r.roundId}_${panel}_${now}_${crypto.randomBytes(3).toString('hex')}`;
        const timeStr = formatIstTimeHms(now);
        const dateStr = formatIstDateMmDd(now);
        const accountRef = doc(db, 'accounts', phone);
        let updatedAcctData: Record<string, unknown> = {};

        r.pendingBetTxCount += 1;
        try {
          await runTransaction(db, async (tx) => {
            if (engine.getCurrentRound().roundId !== r.roundId || r.phase !== 'waiting') {
              throw new Error('ROUND_ALREADY_STARTED');
            }
            const acctSnap = await tx.get(accountRef);
            if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');

          const acctData = acctSnap.data() as Record<string, unknown>;
          const currentBal =
            typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
              ? round2(acctData.balance)
              : 0;

          if (currentBal < amount) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          const currentReqBet =
            typeof acctData.requiredBet === 'number' && Number.isFinite(acctData.requiredBet)
              ? round2(Math.max(0, acctData.requiredBet))
              : 0;
          const currentVipExp =
            typeof acctData.vipExp === 'number' && Number.isFinite(acctData.vipExp)
              ? acctData.vipExp
              : 0;
          const currentMaintExp =
            typeof acctData.vipMaintenanceExp === 'number' &&
            Number.isFinite(acctData.vipMaintenanceExp)
              ? acctData.vipMaintenanceExp
              : 0;
          const currentPendingCasino =
            typeof acctData.rebatePendingCasinoBet === 'number' &&
            Number.isFinite(acctData.rebatePendingCasinoBet)
              ? round2(acctData.rebatePendingCasinoBet)
              : 0;

          const nextBalance = round2(currentBal - amount);
          const nextReqBet = round2(Math.max(0, currentReqBet - amount));
          const nextVipExp = round2(currentVipExp + amount);
          const nextMaintExp = round2(currentMaintExp + amount);

          const accountUpdates = {
            balance: nextBalance,
            requiredBet: nextReqBet,
            vipExp: nextVipExp,
            vipMaintenanceExp: nextMaintExp,
            rebatePendingCasinoBet: round2(currentPendingCasino + amount),
            updatedAt: serverTimestamp(),
          };

          tx.update(accountRef, accountUpdates);

          tx.set(doc(db, 'accounts', phone, 'aviator_bets', betId), {
            id: betId,
            phone,
            roundId: r.roundId,
            panel,
            betAmount: amount,
            cashoutMultiplier: 0,
            crashMultiplier: 0,
            payoutAmount: 0,
            status: 'Active',
            serverSeed: '',
            sha256Hash: r.serverSeedHash,
            timeStr,
            dateStr,
            createdAtMs: now,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const txId = `tx_avb_${now}_${crypto.randomBytes(3).toString('hex')}`;
          tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
            phone,
            id: txId,
            type: 'Game moved in',
            detail: `Aviator Round ${r.roundId}`,
            amount,
            direction: 'debit',
            remark: `Aviator panel ${panel} stake`,
            createdAt: serverTimestamp(),
          });

            updatedAcctData = {
              ...acctData,
              ...accountUpdates,
            };
          });

          const realBet: InternalAviatorRealBet = {
            id: betId,
            phone,
            maskedUser: maskPhoneForAviator(phone),
            panel,
            roundId: r.roundId,
            amount,
            autoCashout,
            status: 'Active',
            cashoutMultiplier: null,
            payoutAmount: 0,
            timeStr,
            dateStr,
            createdAtMs: now,
          };
          r.realBets.set(betKey, realBet);

          res.json({
            message: 'Bet placed',
            bet: {
              id: realBet.id,
              panel: realBet.panel,
              roundId: realBet.roundId,
              amount: realBet.amount,
              autoCashout: realBet.autoCashout,
              status: realBet.status,
              cashoutMultiplier: null,
              payoutAmount: 0,
            },
            account: buildAccountSummary(phone, updatedAcctData),
          });
        } finally {
          r.pendingBetTxCount = Math.max(0, r.pendingBetTxCount - 1);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ROUND_ALREADY_STARTED') {
          res.status(409).json({ error: 'Round already in flight — bet queued for next round' });
          return;
        }
        if (msg === 'INSUFFICIENT_BALANCE') {
          res.status(400).json({
            error: 'Your balance is insufficient, please recharge in time.(Error:33)',
          });
          return;
        }
        if (msg === 'ACCOUNT_NOT_FOUND') {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        console.error('Aviator bet error:', err);
        res.status(500).json({ error: 'Unable to place Aviator bet' });
      }
    }
  );

  app.post(
    '/api/aviator/cancel',
    requireAuth,
    rateLimit('aviator-cancel', 30, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const allowedKeys = new Set(['panel', 'channel']);
        for (const k of Object.keys(body)) {
          if (!allowedKeys.has(k)) {
            res.status(400).json({ error: 'Invalid request payload' });
            return;
          }
        }

        const channel = resolveAviatorChannel(body.channel);
        const engine = aviatorEngines[channel];
        const panel = body.panel === 2 ? 2 : body.panel === 1 ? 1 : 0;
        if (panel !== 1 && panel !== 2) {
          res.status(400).json({ error: 'Invalid bet panel' });
          return;
        }

        const now = Date.now();
        const r = engine.getCurrentRound();
        if (r.phase !== 'waiting' || now >= r.waitingEndMs - 150) {
          res.status(409).json({ error: 'Cannot cancel bet after plane takeoff' });
          return;
        }

        const betKey = `${phone}:${panel}`;
        const bet = r.realBets.get(betKey);
        if (!bet || bet.status !== 'Active' || engine.settlingBetIds.has(bet.id)) {
          res.status(404).json({ error: 'No active bet to cancel on this panel' });
          return;
        }

        engine.settlingBetIds.add(bet.id);
        try {
          const accountRef = doc(db, 'accounts', phone);
          const betRef = doc(db, 'accounts', phone, 'aviator_bets', bet.id);
          let updatedAcctData: Record<string, unknown> = {};

          await runTransaction(db, async (tx) => {
            if (engine.getCurrentRound().roundId !== r.roundId || r.phase !== 'waiting') {
              throw new Error('ROUND_ALREADY_STARTED');
            }
            const [acctSnap, betSnap] = await Promise.all([tx.get(accountRef), tx.get(betRef)]);
            if (!acctSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
            if (!betSnap.exists() || betSnap.data()?.status !== 'Active') {
              throw new Error('BET_NOT_ACTIVE');
            }

            const acctData = acctSnap.data() as Record<string, unknown>;
            const currentBal =
              typeof acctData.balance === 'number' && Number.isFinite(acctData.balance)
                ? round2(acctData.balance)
                : 0;
            const nextBalance = round2(currentBal + bet.amount);

            tx.update(accountRef, {
              balance: nextBalance,
              updatedAt: serverTimestamp(),
            });

            tx.update(betRef, {
              status: 'Cancelled',
              cashoutMultiplier: 0,
              crashMultiplier: 0,
              payoutAmount: 0,
              serverSeed: '',
              sha256Hash: '',
              updatedAt: serverTimestamp(),
            });

            const txId = `tx_avc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
            tx.set(doc(db, 'accounts', phone, 'transactions', txId), {
              phone,
              id: txId,
              type: 'Game moved out',
              detail: `Aviator Bet Cancelled`,
              amount: bet.amount,
              direction: 'credit',
              remark: `Cancelled bet before takeoff (Round ${bet.roundId})`,
              createdAt: serverTimestamp(),
            });

            updatedAcctData = {
              ...acctData,
              balance: nextBalance,
            };
          });

          bet.status = 'Cancelled';
          r.realBets.delete(betKey);

          res.json({
            message: 'Bet cancelled',
            account: buildAccountSummary(phone, updatedAcctData),
          });
        } finally {
          engine.settlingBetIds.delete(bet.id);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'BET_NOT_ACTIVE' || msg === 'ROUND_ALREADY_STARTED') {
          res.status(409).json({ error: 'Cannot cancel bet after plane takeoff' });
          return;
        }
        console.error('Aviator cancel error:', err);
        res.status(500).json({ error: 'Unable to cancel bet' });
      }
    }
  );

  app.post(
    '/api/aviator/cashout',
    requireAuth,
    rateLimit('aviator-cashout', 30, 60_000),
    async (req: AuthenticatedRequest, res) => {
      try {
        const phone = req.authPhone!;
        const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        // Strict anti-tamper payload guard: reject any forged multiplier/crash/fly parameters
        const allowedKeys = new Set(['panel', 'channel']);
        for (const k of Object.keys(body)) {
          if (!allowedKeys.has(k)) {
            res.status(400).json({ error: 'Invalid cashout request' });
            return;
          }
        }

        const channel = resolveAviatorChannel(body.channel);
        const engine = aviatorEngines[channel];
        const panel = body.panel === 2 ? 2 : body.panel === 1 ? 1 : 0;
        if (panel !== 1 && panel !== 2) {
          res.status(400).json({ error: 'Invalid bet panel' });
          return;
        }

        const now = Date.now();
        const r = engine.getCurrentRound();
        // Strict server flight window check (prevents instant 1.00x exploit & post-crash races)
        if (
          r.phase !== 'flying' ||
          r.crashPoint <= 1.0 ||
          now < r.flightStartMs + 120 ||
          now >= r.crashAtMs - 80
        ) {
          res.status(409).json({ error: 'Plane already flew away!' });
          return;
        }

        const betKey = `${phone}:${panel}`;
        const bet = r.realBets.get(betKey);
        if (!bet || bet.status !== 'Active') {
          res.status(409).json({ error: 'No active bet to cash out on this panel' });
          return;
        }

        // Multiplier is strictly server-computed — never client-supplied
        const rawMult = computeAviatorMultiplier(now - r.flightStartMs);
        const safeMult = Math.max(
          1.01,
          Math.min(round2(r.crashPoint - 0.01), rawMult)
        );
        if (safeMult >= r.crashPoint) {
          res.status(409).json({ error: 'Plane already flew away!' });
          return;
        }

        const { payoutAmount, updatedAccount } = await engine.settleCashoutInFirestore(
          bet,
          safeMult
        );

        res.json({
          message: `You have cashed out at ${safeMult.toFixed(2)}x!`,
          bet: {
            id: bet.id,
            panel: bet.panel,
            roundId: bet.roundId,
            amount: bet.amount,
            autoCashout: bet.autoCashout,
            status: 'CashedOut',
            cashoutMultiplier: safeMult,
            payoutAmount,
          },
          multiplier: safeMult,
          payoutAmount,
          account: updatedAccount,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'BET_NOT_ACTIVE' || msg === 'BET_ALREADY_SETTLING') {
          res.status(409).json({ error: 'Bet already settled' });
          return;
        }
        console.error('Aviator cashout error:', err);
        res.status(500).json({ error: 'Unable to cash out right now' });
      }
    }
  );

  // Mount InOut Games launch proxy & seamless wallet webhook router
  const inOutDeps = {
    buildAccountSummary,
    requireAuth,
    rateLimit,
    getIstDateKey,
    generateRecordId,
  };
  app.use('/api/inout', createInOutRouter(inOutDeps));
  app.post('/api/callback/inout', (req, res) => {
    void handleInOutWebhook(req, res, inOutDeps);
  });

  // Firebase Auth user sync endpoint (backed by Cloud SQL PostgreSQL users table)
  app.post(
    '/api/auth/firebase-sync',
    requireFirebaseAuth,
    async (req: FirebaseAuthenticatedRequest, res) => {
      try {
        const fbUser = req.firebaseUser;
        if (!fbUser?.uid || !fbUser.email) {
          res.status(400).json({ error: 'Valid Firebase user profile with email is required' });
          return;
        }
        const user = await getOrCreateUser({
          uid: fbUser.uid,
          email: fbUser.email,
          name: fbUser.name ?? null,
          picture: fbUser.picture ?? null,
        });
        res.json({ user });
      } catch {
        res.status(500).json({ error: 'Unable to synchronize user profile' });
      }
    }
  );

  // Global sanitized error handler (never expose internal stack traces or SQL details)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const publicAssetsDir = path.join(__dirname, 'public', 'assets');
    if (fs.existsSync(publicAssetsDir)) {
      app.use(
        '/assets',
        express.static(publicAssetsDir, {
          maxAge: '7d',
          etag: true,
        })
      );
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '7d',
        etag: true,
      })
    );
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Periodic DB hygiene cleanup: prevents DB size bloat from stale sessions, noisy admin logs,
  // expired InOut tokens, and WinGo records older than the latest 2 pages (20 sessions).
  async function runDatabaseHygieneCleanup(): Promise<void> {
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    try {
      await Promise.allSettled([
        // 1. Purge login bloat logs
        pgDb.delete(loginLogsTable),
        // 2. Purge expired or revoked player sessions
        pgDb
          .delete(userSessionsTable)
          .where(or(lt(userSessionsTable.expiresAt, now), isNotNull(userSessionsTable.revokedAt))),
        // 3. Purge stale transient InOut auth tokens (>2h), sessions (>24h), webhook tx (>7d)
        pgDb
          .delete(appDocumentsTable)
          .where(
            and(
              eq(appDocumentsTable.collectionPath, 'inout_auth_tokens'),
              lt(appDocumentsTable.createdAt, twoHoursAgo)
            )
          ),
        pgDb
          .delete(appDocumentsTable)
          .where(
            and(
              eq(appDocumentsTable.collectionPath, 'inout_sessions'),
              lt(appDocumentsTable.updatedAt, oneDayAgo)
            )
          ),
        pgDb
          .delete(appDocumentsTable)
          .where(
            and(
              eq(appDocumentsTable.collectionPath, 'inout_webhook_tx'),
              lt(appDocumentsTable.createdAt, sevenDaysAgo)
            )
          ),
        // 4. Keep only latest 20 settled WinGo bet records per user in app_documents & game_bets
        pgDb.execute(sql`
          DELETE FROM app_documents
          WHERE (collection_path, doc_id) IN (
            SELECT collection_path, doc_id
            FROM (
              SELECT collection_path, doc_id,
                ROW_NUMBER() OVER (PARTITION BY collection_path ORDER BY created_at DESC) AS rn
              FROM app_documents
              WHERE collection_path LIKE 'accounts/%/wingo_bets'
                AND coalesce(data->>'status', '') <> 'Pending'
            ) ranked
            WHERE rn > ${WINGO_USER_DB_RETENTION_LIMIT}
          )
        `),
        pgDb.execute(sql`
          DELETE FROM game_bets
          WHERE id IN (
            SELECT id
            FROM (
              SELECT id,
                ROW_NUMBER() OVER (PARTITION BY phone ORDER BY created_at DESC) AS rn
              FROM game_bets
              WHERE game = 'Win Go' AND status <> 'Pending'
            ) ranked
            WHERE rn > ${WINGO_USER_DB_RETENTION_LIMIT}
          )
        `),
        // 5. Keep only latest 30 read notifications per user
        pgDb.execute(sql`
          DELETE FROM notifications
          WHERE id IN (
            SELECT id
            FROM (
              SELECT id,
                ROW_NUMBER() OVER (PARTITION BY phone ORDER BY created_at DESC) AS rn
              FROM notifications
              WHERE is_read = true
            ) ranked
            WHERE rn > 30
          )
        `),
      ]);
    } catch (err) {
      console.warn('[DB Hygiene] Cleanup warning:', err);
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`DMX CLUB server running at http://${HOST}:${PORT}`);
    // Synchronize any pre-existing accounts/app_documents into normalized Cloud SQL tables
    // without blocking container port binding during Cloud Run cold starts.
    syncLegacyDocumentsToNormalizedTables()
      .then((syncStats) => {
        console.log('[Cloud SQL] Normalized tables synced:', syncStats);
      })
      .catch((syncErr) => {
        console.warn('[Cloud SQL] Startup normalized table sync skipped:', syncErr);
      });
    // Run automatic DB hygiene shortly after startup and every 15 minutes
    setTimeout(() => {
      void runDatabaseHygieneCleanup();
    }, 10_000);
    setInterval(() => {
      void runDatabaseHygieneCleanup();
    }, 15 * 60 * 1000);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DMX CLUB server:', err);
  process.exit(1);
});
