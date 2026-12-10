import crypto from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  doc,
  getDoc,
  pgDocStore,
  runTransaction,
  serverTimestamp,
  setDoc,
} from '../src/db/pgDocStore.ts';
import { INOUT_ALL_GAMES } from '../src/shared/financeTypes.ts';
import type { AccountSummary } from '../src/shared/financeTypes.ts';
import { evaluateSettledBet, evaluateVipPromotion } from './betRules.ts';

type RawBodyRequest = Request & { rawBody?: string };

export interface AuthenticatedInOutRequest extends Request {
  authPhone?: string;
}

export interface InOutRouterDeps {
  buildAccountSummary: (phoneId: string, data: Record<string, unknown>) => AccountSummary;
  requireAuth: (
    req: AuthenticatedInOutRequest,
    res: Response,
    next: NextFunction
  ) => Promise<void> | void;
  rateLimit: (
    bucket: string,
    maxRequests: number,
    windowMs: number
  ) => (req: Request, res: Response, next: NextFunction) => void;
  getIstDateKey: () => string;
  generateRecordId: (prefix: string) => string;
}

const DEMO_OPERATOR_ID = 'ee2013ed-e1f0-4d6e-97d2-f36619e2eb52';
const DEFAULT_INOUT_API_BASE_URL = 'https://api.inout.games';
const AUTH_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

const CATALOG_BY_MODE = new Map(
  INOUT_ALL_GAMES.map((g) => [g.gameMode, g])
);

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const ALLOWED_INOUT_HOSTS = ['inout.games', 'inout-asia.com', 'inoutgames.dev'];

function isAllowedInOutHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  return ALLOWED_INOUT_HOSTS.some((base) => h === base || h.endsWith(`.${base}`));
}

function isSafeExternalGameUrl(rawUrl: string, ownHost?: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.ai.studio')
    ) {
      return false;
    }
    if (ownHost) {
      const normalizedOwn = ownHost.split(':')[0].trim().toLowerCase();
      if (normalizedOwn && host === normalizedOwn) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function getInOutConfig() {
  const operatorId = (process.env.INOUT_OPERATOR_ID || '').trim();
  const secretKey = (process.env.INOUT_SECRET_KEY || '').trim();
  const rawBase = (process.env.INOUT_API_BASE_URL || '').trim().replace(/\/+$/, '');
  let apiBaseUrl = DEFAULT_INOUT_API_BASE_URL;
  if (rawBase) {
    try {
      const parsed = new URL(rawBase);
      if (parsed.protocol === 'https:' && isAllowedInOutHost(parsed.hostname)) {
        apiBaseUrl = `${parsed.protocol}//${parsed.host}`;
      } else {
        console.warn(
          '[InOut] Ignoring non-InOut INOUT_API_BASE_URL and defaulting to https://api.inout.games'
        );
      }
    } catch {
      console.warn(
        '[InOut] Ignoring invalid INOUT_API_BASE_URL and defaulting to https://api.inout.games'
      );
    }
  }
  return {
    operatorId,
    secretKey,
    apiBaseUrl,
    configured: Boolean(operatorId && secretKey),
  };
}

export function isInOutConfigured(): boolean {
  return getInOutConfig().configured;
}

function verifyInOutWebhookSignature(
  rawBody: string,
  headers: Request['headers'],
  secretKey: string
): boolean {
  if (!secretKey) return false;

  const signHeader =
    (typeof headers['x-request-sign'] === 'string' && headers['x-request-sign']) ||
    (typeof headers['signature'] === 'string' && headers['signature']) ||
    '';
  const provided = signHeader.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(provided)) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secretKey)
    .update(rawBody, 'utf8')
    .digest('hex')
    .toLowerCase();

  try {
    return crypto.timingSafeEqual(
      Buffer.from(provided, 'hex'),
      Buffer.from(expected, 'hex')
    );
  } catch {
    return false;
  }
}

type ResolveLaunchResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

async function resolveInOutLaunchUrl(
  launchEndpoint: string,
  ownHost?: string
): Promise<ResolveLaunchResult> {
  try {
    const response = await fetch(launchEndpoint, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json, text/html, */*',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = (response.headers.get('location') || '').trim();
      if (location) {
        const resolved = new URL(location, launchEndpoint).toString();
        if (isSafeExternalGameUrl(resolved, ownHost)) {
          return { ok: true, url: resolved };
        }
        return { ok: false, error: 'Received invalid game redirect URL from provider' };
      }
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (response.ok && contentType.includes('application/json')) {
      const json = (await response.json()) as Record<string, unknown>;
      const rawUrl = typeof json.url === 'string' ? json.url.trim() : '';
      if (rawUrl && isSafeExternalGameUrl(rawUrl, ownHost)) {
        return { ok: true, url: rawUrl };
      }
      const errMsg =
        typeof json.message === 'string'
          ? json.message
          : typeof json.error === 'string'
            ? json.error
            : 'Provider did not return a valid game launch URL';
      return { ok: false, error: errMsg };
    }

    const bodyText = await response.text().catch(() => '');
    const errSpanMatch = bodyText.match(/class=['"]error['"][^>]*>([^<]+)</i);
    if (errSpanMatch?.[1]) {
      return { ok: false, error: errSpanMatch[1].trim() };
    }

    if (!response.ok) {
      return { ok: false, error: `Game provider returned HTTP ${response.status}` };
    }

    // Some InOut modes (crash, tower, cryptos) return a 200 HTML shell wrapping an inner <iframe src=...>
    const iframeSrcMatch = bodyText.match(
      /<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
    );
    const rawNestedSrc = (
      iframeSrcMatch?.[1] ||
      iframeSrcMatch?.[2] ||
      iframeSrcMatch?.[3] ||
      ''
    ).trim();
    if (rawNestedSrc) {
      const decodedNestedSrc = rawNestedSrc
        .replace(/&amp;/gi, '&')
        .replace(/&#x3d;|&#61;/gi, '=')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&#x27;/gi, "'");
      try {
        const resolvedNested = new URL(decodedNestedSrc, launchEndpoint).toString();
        if (isSafeExternalGameUrl(resolvedNested, ownHost)) {
          return { ok: true, url: resolvedNested };
        }
      } catch {
        // fall through to explicit error below
      }
    }

    if (/<title>\s*Error\s*<\/title>/i.test(bodyText)) {
      return { ok: false, error: 'This game mode is currently unavailable for your account' };
    }

    if (isSafeExternalGameUrl(launchEndpoint, ownHost)) {
      return { ok: true, url: launchEndpoint };
    }
    return { ok: false, error: 'Unable to resolve external game URL' };
  } catch {
    // Fall back to direct launch endpoint if server-side redirect pre-resolution times out
    if (isSafeExternalGameUrl(launchEndpoint, ownHost)) {
      return { ok: true, url: launchEndpoint };
    }
    return { ok: false, error: 'Unable to connect to InOut game server right now' };
  }
}

export async function handleInOutWebhook(
  req: Request,
  res: Response,
  deps: InOutRouterDeps
): Promise<void> {
  const cfg = getInOutConfig();
  if (!cfg.secretKey) {
    res.status(200).json({
      code: 'TEMPORARY_ERROR',
      message: 'Provider secret key is not configured',
    });
    return;
  }

  const rawBody = (req as RawBodyRequest).rawBody ?? JSON.stringify(req.body ?? {});

  if (!verifyInOutWebhookSignature(rawBody, req.headers, cfg.secretKey)) {
    res.status(200).json({
      code: 'CHECKS_FAIL',
      message: 'Invalid request signature',
    });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
    string,
    unknown
  >;
  const action = String(body.action || '').trim().toLowerCase();
  const token = String(body.token || '').trim();
  const topGameMode = String(body.gameMode || '').trim();
  const data = (
    body.data && typeof body.data === 'object' ? body.data : {}
  ) as Record<string, unknown>;

  try {
    if (action === 'init') {
      if (!token) {
        res.status(200).json({ code: 'INVALID_TOKEN', message: 'Missing auth token' });
        return;
      }

      const authSnap = await getDoc(doc(pgDocStore, 'inout_auth_tokens', token));
      if (!authSnap.exists()) {
        res.status(200).json({ code: 'INVALID_TOKEN', message: 'Invalid auth token' });
        return;
      }

      const authData = authSnap.data() as Record<string, unknown>;
      const expiresAtMs = Number(authData.expiresAtMs || 0);
      if (expiresAtMs > 0 && Date.now() > expiresAtMs) {
        res.status(200).json({ code: 'INVALID_TOKEN', message: 'Auth token expired' });
        return;
      }

      const reqOperator = String(data.operator || '').trim();
      if (cfg.operatorId && reqOperator && reqOperator !== cfg.operatorId) {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Operator mismatch' });
        return;
      }

      const reqCurrency = String(data.currency || '').trim().toUpperCase();
      if (reqCurrency && reqCurrency !== 'INR') {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Unsupported currency' });
        return;
      }

      const phone = String(authData.phone || '');
      if (!phone) {
        res.status(200).json({ code: 'ACCOUNT_INVALID', message: 'Account not found for token' });
        return;
      }

      const acctSnap = await getDoc(doc(pgDocStore, 'accounts', phone));
      if (!acctSnap.exists()) {
        res.status(200).json({ code: 'ACCOUNT_INVALID', message: 'Account not found' });
        return;
      }

      const acct = acctSnap.data() as Record<string, unknown>;
      if (acct.isLocked === true) {
        res.status(200).json({ code: 'ACCOUNT_LOCKED', message: 'Account is locked' });
        return;
      }

      const balance = round2(Number(acct.balance) || 0);
      const userId = String(acct.uid || authData.uid || phone);
      const nickname = String(acct.memberName || authData.memberName || userId);
      const gameMode = String(data.gameMode || topGameMode || authData.gameMode || 'chicken-road');
      const sessionToken = `ios_${crypto.randomBytes(24).toString('base64url')}`;

      await setDoc(doc(pgDocStore, 'inout_sessions', sessionToken), {
        sessionToken,
        authToken: token,
        phone,
        uid: userId,
        memberName: nickname,
        gameMode,
        currency: 'INR',
        createdAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });

      res.status(200).json({
        code: 'OK',
        userId,
        nickname,
        balance: balance.toFixed(2),
        currency: 'INR',
        operator: reqOperator || cfg.operatorId || '',
        token: sessionToken,
      });
      return;
    }

    if (action === 'bet') {
      const transactionId = String(data.transactionId || '').trim();
      if (!transactionId || transactionId.length > 128) {
        res.status(200).json({ code: 'UNKNOWN_ERROR', message: 'Missing transactionId' });
        return;
      }

      const reqOperator = String(data.operator || '').trim();
      if (cfg.operatorId && reqOperator && reqOperator !== cfg.operatorId) {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Operator mismatch' });
        return;
      }

      const reqCurrency = String(data.currency || '').trim().toUpperCase();
      if (reqCurrency && reqCurrency !== 'INR') {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Unsupported currency' });
        return;
      }

      const idemRef = doc(pgDocStore, 'inout_webhook_tx', `bet_${transactionId}`);
      const existingIdem = await getDoc(idemRef);
      if (existingIdem.exists()) {
        const cached = existingIdem.data() as Record<string, unknown>;
        if (cached.response && typeof cached.response === 'object') {
          res.status(200).json(cached.response);
          return;
        }
      }

      let session: Record<string, unknown> | null = null;
      if (token) {
        const sessionSnap = await getDoc(doc(pgDocStore, 'inout_sessions', token));
        if (sessionSnap.exists()) {
          session = sessionSnap.data() as Record<string, unknown>;
        } else {
          const authFallbackSnap = await getDoc(doc(pgDocStore, 'inout_auth_tokens', token));
          if (authFallbackSnap.exists()) {
            session = authFallbackSnap.data() as Record<string, unknown>;
          }
        }
      }
      if (!session) {
        res.status(200).json({ code: 'INVALID_TOKEN', message: 'Invalid session token' });
        return;
      }

      const phone = String(session.phone || '');
      const amount = round2(Number(data.amount));
      if (!Number.isFinite(amount) || amount <= 0) {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Invalid bet amount' });
        return;
      }

      const gameMode = String(topGameMode || data.gameMode || session.gameMode || 'chicken-road');
      const catalogItem = CATALOG_BY_MODE.get(gameMode);
      const gameTitle = catalogItem?.title || gameMode;
      const gameId = String(data.gameId || transactionId);

      const resultPayload = await runTransaction(pgDocStore, async (tx) => {
        const txIdemSnap = await tx.get(idemRef);
        if (txIdemSnap.exists()) {
          const cached = txIdemSnap.data() as Record<string, unknown>;
          if (cached.response && typeof cached.response === 'object') {
            return cached.response as Record<string, unknown>;
          }
        }

        const acctRef = doc(pgDocStore, 'accounts', phone);
        const acctSnap = await tx.get(acctRef);
        if (!acctSnap.exists()) {
          throw new Error('ACCOUNT_INVALID');
        }
        const acctData = acctSnap.data() as Record<string, unknown>;
        if (acctData.isLocked === true) {
          throw new Error('ACCOUNT_LOCKED');
        }

        const currentBal = round2(Number(acctData.balance) || 0);
        if (currentBal < amount) {
          throw new Error('INSUFFICIENT_FUNDS');
        }

        const nextBal = round2(currentBal - amount);

        tx.update(acctRef, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });

        const walletTxId = deps.generateRecordId('tx_iobet');
        tx.set(doc(pgDocStore, 'accounts', phone, 'transactions', walletTxId), {
          phone,
          id: walletTxId,
          type: 'Game moved in',
          detail: `${gameTitle} Bet`,
          amount,
          direction: 'debit',
          remark: `${gameTitle} round ${gameId}`,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(pgDocStore, 'inout_bets', transactionId), {
          transactionId,
          phone,
          uid: String(session.uid || acctData.uid || ''),
          gameMode,
          gameTitle,
          gameId,
          amount,
          status: 'open',
          createdAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });

        const payload = {
          code: 'OK',
          balance: nextBal.toFixed(2),
        };

        tx.set(idemRef, {
          action: 'bet',
          transactionId,
          phone,
          response: payload,
          createdAtMs: Date.now(),
        });

        return payload;
      });

      res.status(200).json(resultPayload);
      return;
    }

    if (action === 'withdraw') {
      const transactionId = String(data.transactionId || '').trim();
      if (!transactionId || transactionId.length > 128) {
        res.status(200).json({ code: 'UNKNOWN_ERROR', message: 'Missing transactionId' });
        return;
      }

      const reqOperator = String(data.operator || '').trim();
      if (cfg.operatorId && reqOperator && reqOperator !== cfg.operatorId) {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Operator mismatch' });
        return;
      }

      const idemRef = doc(pgDocStore, 'inout_webhook_tx', `wd_${transactionId}`);
      const existingIdem = await getDoc(idemRef);
      if (existingIdem.exists()) {
        const cached = existingIdem.data() as Record<string, unknown>;
        if (cached.response && typeof cached.response === 'object') {
          res.status(200).json(cached.response);
          return;
        }
      }

      const debitId = String(data.debitId || data.debitTransactionId || '').trim();
      const isFinished = data.isFinished !== false;
      let phone = '';
      let gameMode = String(topGameMode || data.gameMode || '');

      if (token) {
        const sessionSnap = await getDoc(doc(pgDocStore, 'inout_sessions', token));
        if (sessionSnap.exists()) {
          const s = sessionSnap.data() as Record<string, unknown>;
          phone = String(s.phone || '');
          if (!gameMode) gameMode = String(s.gameMode || '');
        } else {
          const authFallbackSnap = await getDoc(doc(pgDocStore, 'inout_auth_tokens', token));
          if (authFallbackSnap.exists()) {
            const a = authFallbackSnap.data() as Record<string, unknown>;
            phone = String(a.phone || '');
            if (!gameMode) gameMode = String(a.gameMode || '');
          }
        }
      }

      if (!phone && debitId) {
        const betSnap = await getDoc(doc(pgDocStore, 'inout_bets', debitId));
        if (betSnap.exists()) {
          const b = betSnap.data() as Record<string, unknown>;
          phone = String(b.phone || '');
          if (!gameMode) gameMode = String(b.gameMode || '');
        }
      }

      if (!phone) {
        res.status(200).json({
          code: debitId ? 'DEBIT_TRANSACTION_NOT_FOUND' : 'INVALID_TOKEN',
          message: 'Session or debit transaction not found',
        });
        return;
      }

      const payout = round2(Math.max(0, Number(data.result ?? 0)));
      const rawStake = round2(Math.max(0, Number(data.amount ?? 0)));
      const coefficient = round2(Math.max(0, Number(data.coefficient ?? 0)));
      const gameId = String(data.gameId || debitId || transactionId);

      const resultPayload = await runTransaction(pgDocStore, async (tx) => {
        const txIdemSnap = await tx.get(idemRef);
        if (txIdemSnap.exists()) {
          const cached = txIdemSnap.data() as Record<string, unknown>;
          if (cached.response && typeof cached.response === 'object') {
            return cached.response as Record<string, unknown>;
          }
        }

        const acctRef = doc(pgDocStore, 'accounts', phone);
        const acctSnap = await tx.get(acctRef);
        if (!acctSnap.exists()) {
          throw new Error('ACCOUNT_INVALID');
        }
        const acctData = acctSnap.data() as Record<string, unknown>;

        let betRecord: Record<string, unknown> | null = null;
        const betRef = debitId ? doc(pgDocStore, 'inout_bets', debitId) : null;
        if (betRef) {
          const betSnap = await tx.get(betRef);
          if (betSnap.exists()) {
            betRecord = betSnap.data() as Record<string, unknown>;
            if (betRecord.status === 'rolled_back') {
              throw new Error('ALREADY_ROLLED_BACK');
            }
          }
        }

        const resolvedMode = gameMode || String(betRecord?.gameMode || 'chicken-road');
        const catalogItem = CATALOG_BY_MODE.get(resolvedMode);
        const gameTitle = catalogItem?.title || String(betRecord?.gameTitle || resolvedMode);
        const betAmount =
          round2(Number(betRecord?.amount || rawStake || 0)) || rawStake;

        const currentBal = round2(Number(acctData.balance) || 0);
        const nextBal = round2(currentBal + payout);

        const currentReqBet =
          typeof acctData.requiredBet === 'number' && Number.isFinite(acctData.requiredBet)
            ? round2(Math.max(0, acctData.requiredBet))
            : 0;
        const currentVipExp =
          typeof acctData.vipExp === 'number' && Number.isFinite(acctData.vipExp)
            ? Math.max(0, Math.floor(acctData.vipExp))
            : 0;
        const currentMaintExp =
          typeof acctData.vipMaintenanceExp === 'number' &&
          Number.isFinite(acctData.vipMaintenanceExp)
            ? Math.max(0, Math.floor(acctData.vipMaintenanceExp))
            : 0;
        const currentVipLevel =
          typeof acctData.vipLevel === 'number' && Number.isFinite(acctData.vipLevel)
            ? Math.max(0, Math.min(10, Math.floor(acctData.vipLevel)))
            : 0;
        const lastPromoDate =
          typeof acctData.vipLastPromotionDate === 'string' && acctData.vipLastPromotionDate
            ? acctData.vipLastPromotionDate
            : null;
        const lastChangeIso =
          typeof acctData.vipLastLevelChangeIso === 'string' ? acctData.vipLastLevelChangeIso : '';
        const currentPendingCasino =
          typeof acctData.rebatePendingCasinoBet === 'number' &&
          Number.isFinite(acctData.rebatePendingCasinoBet)
            ? round2(Math.max(0, acctData.rebatePendingCasinoBet))
            : 0;

        const currentPendingSlots =
          typeof acctData.rebatePendingSlotsBet === 'number' &&
          Number.isFinite(acctData.rebatePendingSlotsBet)
            ? round2(Math.max(0, acctData.rebatePendingSlotsBet))
            : 0;
        const isSlotsCategory = catalogItem?.category === 'slots';

        const evalRes = evaluateSettledBet({
          gameType: 'crash',
          betAmount,
          cashoutMultiplier: coefficient > 0 ? coefficient : 0,
        });

        const nextVipExp = currentVipExp + evalRes.validVipExp;
        const nextMaintExp = currentMaintExp + evalRes.validVipExp;
        const promo = evaluateVipPromotion({
          currentLevel: currentVipLevel,
          totalExp: nextVipExp,
          lastPromotionDate: lastPromoDate,
          todayDateKey: deps.getIstDateKey(),
        });

        const txUpdates: Record<string, unknown> = {
          balance: nextBal,
          requiredBet: round2(Math.max(0, currentReqBet - evalRes.validTurnover)),
          vipExp: nextVipExp,
          vipMaintenanceExp: promo.promoted ? 0 : nextMaintExp,
          vipLevel: promo.nextLevel,
          vipLastPromotionDate: promo.newPromotionDate || '',
          vipLastLevelChangeIso: promo.promoted ? new Date().toISOString() : lastChangeIso,
          ...(isSlotsCategory
            ? { rebatePendingSlotsBet: round2(currentPendingSlots + evalRes.validTurnover) }
            : { rebatePendingCasinoBet: round2(currentPendingCasino + evalRes.validTurnover) }),
          updatedAt: serverTimestamp(),
        };
        tx.update(acctRef, txUpdates);

        if (payout > 0) {
          const walletTxId = deps.generateRecordId('tx_iowin');
          tx.set(doc(pgDocStore, 'accounts', phone, 'transactions', walletTxId), {
            phone,
            id: walletTxId,
            type: 'Game moved out',
            detail: `${gameTitle} Win`,
            amount: payout,
            direction: 'credit',
            remark: `${gameTitle} round ${gameId}${coefficient > 0 ? ` (${coefficient.toFixed(2)}x)` : ''}`,
            createdAt: serverTimestamp(),
          });
        }

        const betDocId = deps.generateRecordId('iobet');
        tx.set(doc(pgDocStore, 'accounts', phone, 'bets', betDocId), {
          phone,
          id: betDocId,
          category: isSlotsCategory ? 'Slot' : 'video',
          betTab: isSlotsCategory ? 'Slots' : 'Original',
          gameName: gameTitle,
          period: gameId,
          selection: coefficient > 0 ? `${coefficient.toFixed(2)}x` : resolvedMode,
          betAmount,
          payoutAmount: payout,
          netProfit: round2(payout - betAmount),
          status: payout > 0 ? 'Win' : 'Loss',
          dateKey: deps.getIstDateKey(),
          createdAt: serverTimestamp(),
        });

        if (betRef && betRecord) {
          tx.update(betRef, {
            status: isFinished ? 'settled' : 'open',
            isFinished,
            payoutAmount: round2((Number(betRecord.payoutAmount) || 0) + payout),
            settledTxId: transactionId,
            updatedAt: serverTimestamp(),
          });
        }

        const payload = {
          code: 'OK',
          balance: nextBal.toFixed(2),
        };

        tx.set(idemRef, {
          action: 'withdraw',
          transactionId,
          debitId,
          phone,
          response: payload,
          createdAtMs: Date.now(),
        });

        return payload;
      });

      res.status(200).json(resultPayload);
      return;
    }

    if (action === 'rollback') {
      const transactionId = String(data.transactionId || '').trim();
      const debitId = String(data.debitId || data.debitTransactionId || '').trim();
      if (!transactionId || !debitId) {
        res.status(200).json({
          code: 'DEBIT_TRANSACTION_NOT_FOUND',
          message: 'Missing transactionId or debitId',
        });
        return;
      }

      const reqOperator = String(data.operator || '').trim();
      if (cfg.operatorId && reqOperator && reqOperator !== cfg.operatorId) {
        res.status(200).json({ code: 'CHECKS_FAIL', message: 'Operator mismatch' });
        return;
      }

      const idemRef = doc(pgDocStore, 'inout_webhook_tx', `rb_${transactionId}`);
      const existingIdem = await getDoc(idemRef);
      if (existingIdem.exists()) {
        const cached = existingIdem.data() as Record<string, unknown>;
        if (cached.response && typeof cached.response === 'object') {
          res.status(200).json(cached.response);
          return;
        }
      }

      const resultPayload = await runTransaction(pgDocStore, async (tx) => {
        const txIdemSnap = await tx.get(idemRef);
        if (txIdemSnap.exists()) {
          const cached = txIdemSnap.data() as Record<string, unknown>;
          if (cached.response && typeof cached.response === 'object') {
            return cached.response as Record<string, unknown>;
          }
        }

        const betRef = doc(pgDocStore, 'inout_bets', debitId);
        const betSnap = await tx.get(betRef);
        if (!betSnap.exists()) {
          throw new Error('DEBIT_TRANSACTION_NOT_FOUND');
        }

        const betRecord = betSnap.data() as Record<string, unknown>;
        const phone = String(betRecord.phone || '');
        const acctRef = doc(pgDocStore, 'accounts', phone);
        const acctSnap = await tx.get(acctRef);
        if (!acctSnap.exists()) {
          throw new Error('ACCOUNT_INVALID');
        }
        const acctData = acctSnap.data() as Record<string, unknown>;
        const currentBal = round2(Number(acctData.balance) || 0);

        if (betRecord.status === 'rolled_back') {
          const payload = { code: 'OK', balance: currentBal.toFixed(2) };
          tx.set(idemRef, {
            action: 'rollback',
            transactionId,
            debitId,
            phone,
            response: payload,
            createdAtMs: Date.now(),
          });
          return payload;
        }

        if (betRecord.status === 'settled') {
          throw new Error('ALREADY_SETTLED');
        }

        const refundAmount = round2(
          Math.max(0, Number(data.amount ?? betRecord.amount ?? 0))
        );
        const nextBal = round2(currentBal + refundAmount);
        const gameTitle = String(betRecord.gameTitle || betRecord.gameMode || 'InOut Game');
        const gameId = String(data.gameId || betRecord.gameId || debitId);

        tx.update(acctRef, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });

        if (refundAmount > 0) {
          const walletTxId = deps.generateRecordId('tx_iorb');
          tx.set(doc(pgDocStore, 'accounts', phone, 'transactions', walletTxId), {
            phone,
            id: walletTxId,
            type: 'Game moved out',
            detail: `${gameTitle} Rollback`,
            amount: refundAmount,
            direction: 'credit',
            remark: `Rollback for ${gameTitle} round ${gameId}`,
            createdAt: serverTimestamp(),
          });
        }

        tx.update(betRef, {
          status: 'rolled_back',
          rollbackTxId: transactionId,
          updatedAt: serverTimestamp(),
        });

        const payload = {
          code: 'OK',
          balance: nextBal.toFixed(2),
        };

        tx.set(idemRef, {
          action: 'rollback',
          transactionId,
          debitId,
          phone,
          response: payload,
          createdAtMs: Date.now(),
        });

        return payload;
      });

      res.status(200).json(resultPayload);
      return;
    }

    res.status(200).json({ code: 'UNKNOWN_ERROR', message: 'Unsupported action' });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
    if (code === 'INSUFFICIENT_FUNDS') {
      res.status(200).json({ code: 'INSUFFICIENT_FUNDS', message: 'Insufficient funds' });
      return;
    }
    if (code === 'INVALID_TOKEN') {
      res.status(200).json({ code: 'INVALID_TOKEN', message: 'Invalid token' });
      return;
    }
    if (code === 'ACCOUNT_LOCKED') {
      res.status(200).json({ code: 'ACCOUNT_LOCKED', message: 'Account is locked' });
      return;
    }
    if (code === 'ACCOUNT_INVALID') {
      res.status(200).json({ code: 'ACCOUNT_INVALID', message: 'Account does not exist' });
      return;
    }
    if (code === 'CHECKS_FAIL') {
      res.status(200).json({ code: 'CHECKS_FAIL', message: 'Account verification failed' });
      return;
    }
    if (code === 'DEBIT_TRANSACTION_NOT_FOUND') {
      res.status(200).json({
        code: 'DEBIT_TRANSACTION_NOT_FOUND',
        message: 'Original debit transaction not found',
      });
      return;
    }
    if (code === 'ALREADY_ROLLED_BACK' || code === 'ALREADY_SETTLED') {
      res.status(200).json({ code: 'UNKNOWN_ERROR', message: 'Bet already finalized' });
      return;
    }
    console.error('InOut webhook error:', err);
    res.status(500).json({ code: 'TEMPORARY_ERROR', message: 'Temporary server error' });
  }
}

export function createInOutRouter(deps: InOutRouterDeps): express.Router {
  const router = express.Router();

  router.get(
    '/game-url',
    deps.requireAuth,
    deps.rateLimit('inout-launch', 60, 60_000),
    async (req: AuthenticatedInOutRequest, res) => {
      try {
        const phone = req.authPhone!;
        const gameMode = String(req.query.gameMode || '').trim();
        const catalogItem = CATALOG_BY_MODE.get(gameMode);
        if (!catalogItem) {
          res.status(400).json({ error: 'Unsupported InOut game mode' });
          return;
        }

        const acctSnap = await getDoc(doc(pgDocStore, 'accounts', phone));
        if (!acctSnap.exists()) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        const acctData = acctSnap.data() as Record<string, unknown>;
        const account = deps.buildAccountSummary(phone, acctData);
        const SUPPORTED_INOUT_LANGS = new Set([
          'az', 'bn', 'bd', 'en', 'es', 'hi', 'id', 'kk', 'kz',
          'mx', 'ch', 'pe', 'ec', 'co', 'pt', 'br', 'ru', 'tr',
          'uk', 'ua', 'uz', 'zh',
        ]);
        const rawLang = (
          (typeof req.query.lang === 'string' ? req.query.lang : '') ||
          String(account.language || '')
        )
          .trim()
          .toLowerCase();
        const lang = SUPPORTED_INOUT_LANGS.has(rawLang) ? rawLang : 'en';

        const cfg = getInOutConfig();
        const forceDemo =
          req.query.demo === '1' || String(req.query.demo || '').toLowerCase() === 'true';
        const rawHostHeader = (req.get('x-forwarded-host') || req.get('host') || '')
          .split(',')[0]
          .trim();
        const ownHost = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHostHeader) ? rawHostHeader : '';
        const configuredPublic = (process.env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
        let lobbyUrl = 'https://dmxclub.site';
        if (configuredPublic) {
          try {
            const parsedPublic = new URL(configuredPublic);
            if (parsedPublic.protocol === 'https:' || parsedPublic.protocol === 'http:') {
              lobbyUrl = `${parsedPublic.protocol}//${parsedPublic.host}`;
            }
          } catch {
            // keep https://dmxclub.site
          }
        }
        let launchEndpoint: string;
        let isDemo = false;

        if (cfg.configured && !forceDemo) {
          const authToken = `ioa_${crypto.randomBytes(24).toString('base64url')}`;
          await setDoc(doc(pgDocStore, 'inout_auth_tokens', authToken), {
            authToken,
            phone,
            uid: account.uid,
            memberName: account.memberName,
            gameMode,
            currency: 'INR',
            createdAtMs: Date.now(),
            expiresAtMs: Date.now() + AUTH_TOKEN_TTL_MS,
          });

          const params = new URLSearchParams({
            gameMode,
            operatorId: cfg.operatorId,
            authToken,
            currency: 'INR',
            lang,
            adaptive: 'true',
            userCountryCode: 'IN',
          });
          if (lobbyUrl) {
            params.set('lobbyUrl', lobbyUrl);
          }
          launchEndpoint = `${cfg.apiBaseUrl}/api/launch?${params.toString()}`;
        } else {
          isDemo = true;
          const params = new URLSearchParams({
            gameMode,
            operatorId: DEMO_OPERATOR_ID,
            currency: 'DEMO',
            lang,
            adaptive: 'true',
            userCountryCode: 'IN',
          });
          if (cfg.operatorId) {
            params.set('themeId', cfg.operatorId);
          }
          if (lobbyUrl) {
            params.set('lobbyUrl', lobbyUrl);
          }
          launchEndpoint = `${cfg.apiBaseUrl}/api/launch?${params.toString()}`;
        }

        const resolved = await resolveInOutLaunchUrl(launchEndpoint, ownHost);
        if (!resolved.ok) {
          res.status(422).json({
            error: `InOut provider error: ${resolved.error}`,
            canFallbackDemo: !isDemo,
          });
          return;
        }

        res.json({
          url: resolved.url,
          gameMode,
          title: catalogItem.title,
          isDemo,
          currency: isDemo ? 'DEMO' : 'INR',
          account,
        });
      } catch (err) {
        console.error('InOut game-url error:', err);
        res.status(500).json({ error: 'Unable to launch game right now' });
      }
    }
  );

  // Official InOut callback URL (/api/inout/callback) plus /api/inout/webhook alias
  router.post('/callback', (req, res) => {
    void handleInOutWebhook(req, res, deps);
  });

  router.post('/webhook', (req, res) => {
    void handleInOutWebhook(req, res, deps);
  });

  return router;
}
