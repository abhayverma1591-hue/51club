import { and, eq } from 'drizzle-orm';
import { pgDb } from './index.ts';
import {
  accounts,
  adminAuditLogs,
  appDocuments,
  deposits,
  feedbacks,
  gameBets,
  loginLogs,
  notifications,
  supportChatMessages,
  supportChats,
  supportWorkOrders,
  transactions,
  wheelCashouts,
  withdrawals,
} from './schema.ts';

const SERVER_TIMESTAMP_SENTINEL = '__PG_SERVER_TIMESTAMP__';
const ENCODED_TS_KEY = '__pgTs';

export class Timestamp {
  readonly seconds: number;
  readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds: number) {
    this.seconds = Math.floor(seconds);
    this.nanoseconds = Math.floor(nanoseconds);
  }

  toDate(): Date {
    return new Date(this.toMillis());
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000);
  }

  static now(): Timestamp {
    return Timestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): Timestamp {
    return Timestamp.fromMillis(date.getTime());
  }

  static fromMillis(ms: number): Timestamp {
    const safeMs = Number.isFinite(ms) ? Math.floor(ms) : Date.now();
    const seconds = Math.floor(safeMs / 1000);
    const nanoseconds = (safeMs - seconds * 1000) * 1_000_000;
    return new Timestamp(seconds, nanoseconds);
  }
}

export interface ServerTimestampToken {
  readonly __sentinel: typeof SERVER_TIMESTAMP_SENTINEL;
}

export function serverTimestamp(): ServerTimestampToken {
  return { __sentinel: SERVER_TIMESTAMP_SENTINEL };
}

export interface PgStoreHandle {
  readonly kind: 'pg-doc-store';
}

export const pgDocStore: PgStoreHandle = { kind: 'pg-doc-store' };

export interface DocRef {
  readonly kind: 'doc';
  readonly collectionPath: string;
  readonly id: string;
  readonly path: string;
}

export interface CollectionRef {
  readonly kind: 'collection';
  readonly collectionPath: string;
}

export type WhereOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | 'array-contains';

export interface WhereConstraint {
  readonly kind: 'where';
  readonly field: string;
  readonly op: WhereOp;
  readonly value: unknown;
}

export interface LimitConstraint {
  readonly kind: 'limit';
  readonly count: number;
}

export type QueryConstraint = WhereConstraint | LimitConstraint;

export interface QueryRef {
  readonly kind: 'query';
  readonly collectionPath: string;
  readonly constraints: QueryConstraint[];
}

export interface DocSnapshot {
  readonly id: string;
  readonly ref: DocRef;
  exists(): this is QueryDocSnapshot;
  data(): Record<string, unknown> | undefined;
}

export interface QueryDocSnapshot {
  readonly id: string;
  readonly ref: DocRef;
  exists(): true;
  data(): Record<string, unknown>;
}

export interface QuerySnapshot {
  readonly docs: QueryDocSnapshot[];
  readonly empty: boolean;
  readonly size: number;
  forEach(cb: (doc: QueryDocSnapshot) => void): void;
}

type DbExecutor = typeof pgDb | Parameters<Parameters<typeof pgDb.transaction>[0]>[0];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function encodeValue(val: unknown, nowMs: number): unknown {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (val instanceof Timestamp) {
    return { [ENCODED_TS_KEY]: val.toMillis() };
  }
  if (val instanceof Date) {
    return { [ENCODED_TS_KEY]: val.getTime() };
  }
  if (
    typeof val === 'object' &&
    '__sentinel' in (val as Record<string, unknown>) &&
    (val as ServerTimestampToken).__sentinel === SERVER_TIMESTAMP_SENTINEL
  ) {
    return { [ENCODED_TS_KEY]: nowMs };
  }
  if (Array.isArray(val)) {
    return val.map((item) => {
      const encoded = encodeValue(item, nowMs);
      return encoded === undefined ? null : encoded;
    });
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue;
      out[k] = encodeValue(v, nowMs);
    }
    return out;
  }
  return val;
}

function encodeDocument(data: Record<string, unknown>, nowMs: number): Record<string, unknown> {
  return encodeValue(data, nowMs) as Record<string, unknown>;
}

function decodeValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map((item) => decodeValue(item));
  }
  if (isPlainObject(val)) {
    const keys = Object.keys(val);
    if (keys.length === 1 && keys[0] === ENCODED_TS_KEY && typeof val[ENCODED_TS_KEY] === 'number') {
      return Timestamp.fromMillis(val[ENCODED_TS_KEY] as number);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return val;
}

function decodeDocument(raw: Record<string, unknown>): Record<string, unknown> {
  return decodeValue(raw) as Record<string, unknown>;
}

function applyFieldUpdate(
  target: Record<string, unknown>,
  patch: Record<string, unknown>,
  nowMs: number
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...target };
  for (const [key, rawVal] of Object.entries(patch)) {
    if (rawVal === undefined) continue;
    const encodedVal = encodeValue(rawVal, nowMs);
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor: Record<string, unknown> = next;
      for (let i = 0; i < parts.length - 1; i += 1) {
        const part = parts[i];
        const existing = cursor[part];
        const clone = isPlainObject(existing) ? { ...existing } : {};
        cursor[part] = clone;
        cursor = clone;
      }
      cursor[parts[parts.length - 1]] = encodedVal;
    } else {
      next[key] = encodedVal;
    }
  }
  return next;
}

function extractOwnerPhone(collectionPath: string): string | null {
  const segments = collectionPath.split('/');
  if (segments.length >= 2 && segments[0] === 'accounts') {
    return segments[1] || null;
  }
  return null;
}

function toDateFromEncoded(val: unknown, fallback: Date): Date {
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (val instanceof Timestamp) return val.toDate();
  if (val && typeof val === 'object') {
    const rec = val as Record<string, unknown>;
    if (typeof rec[ENCODED_TS_KEY] === 'number' && Number.isFinite(rec[ENCODED_TS_KEY])) {
      return new Date(rec[ENCODED_TS_KEY] as number);
    }
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return new Date(val);
  }
  if (typeof val === 'string' && val) {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return new Date(parsed);
  }
  return fallback;
}

function safeNum(v: unknown, def = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function safeStr(v: unknown, maxLen: number, def = ''): string {
  if (typeof v !== 'string') return def;
  return v.slice(0, maxLen);
}

function extractAccountColumns(phone: string, encodedData: Record<string, unknown>) {
  const now = new Date();
  const lastLoginRaw = encodedData.lastLoginAt;
  const lastLoginAt = lastLoginRaw ? toDateFromEncoded(lastLoginRaw, now) : null;
  return {
    phone,
    uid: safeStr(encodedData.uid, 32),
    memberName: safeStr(encodedData.memberName, 128),
    balance: safeNum(encodedData.balance, 0),
    requiredBet: Math.max(0, safeNum(encodedData.requiredBet, 0)),
    vipLevel: Math.floor(safeNum(encodedData.vipLevel, 0)),
    agencyInviteCode: safeStr(encodedData.agencyInviteCode, 64),
    inviterPhone: safeStr(encodedData.inviterPhone || encodedData.referrerPhone, 64),
    isLocked: encodedData.isLocked === true,
    lockedReason: safeStr(encodedData.lockedReason, 500),
    lastLoginIp: safeStr(encodedData.lastLoginIp, 64),
    loginCount: Math.max(0, Math.floor(safeNum(encodedData.loginCount, 0))),
    lastLoginAt,
    data: encodedData,
    updatedAt: now,
  };
}

/**
 * Mirrors writes to app_documents into dedicated normalized Cloud SQL relational tables
 * atomically inside the active transaction / connection so SQL queries, Admin Panel views,
 * and external SQL tools always have complete, strongly-typed relational data.
 */
async function syncNormalizedTableForDoc(
  executor: DbExecutor,
  collectionPath: string,
  docId: string,
  ownerPhone: string | null,
  encoded: Record<string, unknown>
): Promise<void> {
  const now = new Date();
  const createdAt = toDateFromEncoded(encoded.createdAt || encoded.createdAtMs, now);
  const updatedAt = toDateFromEncoded(encoded.updatedAt, now);
  const parts = collectionPath.split('/');

  // accounts/{phone}/{subcollection}
  if (parts.length === 3 && parts[0] === 'accounts') {
    const phone = parts[1] || ownerPhone || safeStr(encoded.phone, 64);
    const sub = parts[2];
    if (!phone) return;

    if (sub === 'deposits') {
      const orderNumber = safeStr(encoded.orderNumber || docId, 64);
      await executor
        .insert(deposits)
        .values({
          orderNumber,
          phone,
          amount: safeNum(encoded.amount, 0),
          channel: safeStr(encoded.channel, 64, 'UPI-QR'),
          channelDisplay: safeStr(encoded.channelDisplay || encoded.channel, 128, 'UPI-QR'),
          status: safeStr(encoded.status, 32, 'Pending'),
          adminRemark: safeStr(encoded.adminRemark, 500),
          reviewedBy: safeStr(encoded.reviewedBy, 64),
          createdAt,
          updatedAt,
        })
        .onConflictDoUpdate({
          target: deposits.orderNumber,
          set: {
            amount: safeNum(encoded.amount, 0),
            channel: safeStr(encoded.channel, 64, 'UPI-QR'),
            channelDisplay: safeStr(encoded.channelDisplay || encoded.channel, 128, 'UPI-QR'),
            status: safeStr(encoded.status, 32, 'Pending'),
            adminRemark: safeStr(encoded.adminRemark, 500),
            reviewedBy: safeStr(encoded.reviewedBy, 64),
            updatedAt,
          },
        });
      return;
    }

    if (sub === 'withdrawals') {
      const orderNumber = safeStr(encoded.orderNumber || docId, 64);
      await executor
        .insert(withdrawals)
        .values({
          orderNumber,
          phone,
          amount: safeNum(encoded.amount, 0),
          method: safeStr(encoded.method, 32, 'BANK_CARD'),
          methodDisplay: safeStr(encoded.methodDisplay || encoded.method, 64, 'BANK CARD'),
          destinationMasked: safeStr(encoded.destinationMasked, 255),
          status: safeStr(encoded.status, 32, 'Pending'),
          utr: safeStr(encoded.utr, 128),
          remarks: safeStr(encoded.remarks, 500),
          reviewedBy: safeStr(encoded.reviewedBy, 64),
          createdAt,
          updatedAt,
        })
        .onConflictDoUpdate({
          target: withdrawals.orderNumber,
          set: {
            status: safeStr(encoded.status, 32, 'Pending'),
            utr: safeStr(encoded.utr, 128),
            remarks: safeStr(encoded.remarks, 500),
            reviewedBy: safeStr(encoded.reviewedBy, 64),
            updatedAt,
          },
        });
      return;
    }

    if (sub === 'transactions') {
      const txId = safeStr(encoded.id || docId, 128);
      await executor
        .insert(transactions)
        .values({
          id: txId,
          phone,
          type: safeStr(encoded.type, 64),
          detail: safeStr(encoded.detail || encoded.type, 128),
          amount: safeNum(encoded.amount, 0),
          direction: encoded.direction === 'debit' ? 'debit' : 'credit',
          remark: safeStr(encoded.remark, 500),
          createdAt,
        })
        .onConflictDoUpdate({
          target: transactions.id,
          set: {
            detail: safeStr(encoded.detail || encoded.type, 128),
            amount: safeNum(encoded.amount, 0),
            direction: encoded.direction === 'debit' ? 'debit' : 'credit',
            remark: safeStr(encoded.remark, 500),
          },
        });
      return;
    }

    if (sub === 'bets' || sub === 'wingo_bets' || sub === 'aviator_bets') {
      const betId = safeStr(`${sub}_${encoded.id || encoded.orderNumber || docId}`, 128);
      const gameLabel =
        sub === 'wingo_bets'
          ? safeStr(encoded.gameName || `WinGo ${encoded.interval || ''}`.trim(), 64, 'WinGo')
          : sub === 'aviator_bets'
          ? 'Aviator'
          : safeStr(encoded.gameName || encoded.gameType, 64, 'Game');
      const selectionStr = safeStr(
        encoded.selection || encoded.betType || (encoded.cashoutMultiplier ? `${encoded.cashoutMultiplier}x` : ''),
        128
      );
      await executor
        .insert(gameBets)
        .values({
          id: betId,
          phone,
          game: gameLabel,
          roundId: safeStr(encoded.period || encoded.roundId || encoded.orderNumber, 128),
          selection: selectionStr,
          betAmount: safeNum(encoded.betAmount ?? encoded.amount, 0),
          payoutAmount: safeNum(encoded.winAmount ?? encoded.payoutAmount ?? encoded.payout, 0),
          status: safeStr(encoded.status || encoded.result, 32, 'Settled'),
          createdAt,
        })
        .onConflictDoUpdate({
          target: gameBets.id,
          set: {
            selection: selectionStr,
            payoutAmount: safeNum(encoded.winAmount ?? encoded.payoutAmount ?? encoded.payout, 0),
            status: safeStr(encoded.status || encoded.result, 32, 'Settled'),
          },
        });
      return;
    }

    if (sub === 'notifications') {
      const notifId = safeStr(encoded.id || docId, 128);
      await executor
        .insert(notifications)
        .values({
          id: notifId,
          phone,
          title: safeStr(encoded.title, 255),
          message: safeStr(encoded.message, 1000),
          dateKey: safeStr(encoded.dateKey, 16),
          isRead: encoded.read === true,
          createdAt,
        })
        .onConflictDoUpdate({
          target: notifications.id,
          set: {
            isRead: encoded.read === true,
          },
        });
      return;
    }
    return;
  }

  if (collectionPath === 'admin_login_logs') {
    const logId = safeStr(encoded.id || docId, 128);
    await executor
      .insert(loginLogs)
      .values({
        id: logId,
        phone: safeStr(encoded.phone, 64),
        uid: safeStr(encoded.uid, 32),
        memberName: safeStr(encoded.memberName, 128),
        ipAddress: safeStr(encoded.ip, 64),
        userAgent: safeStr(encoded.userAgent, 500),
        createdAt,
      })
      .onConflictDoNothing();
    return;
  }

  if (collectionPath === 'admin_audit_logs') {
    const auditId = safeStr(encoded.id || docId, 128);
    await executor
      .insert(adminAuditLogs)
      .values({
        id: auditId,
        adminMasked: safeStr(encoded.admin, 64),
        action: safeStr(encoded.action, 64),
        targetPhone: safeStr(encoded.targetPhone, 64),
        targetId: safeStr(encoded.targetId, 128),
        details: safeStr(encoded.details, 1000),
        createdAt,
      })
      .onConflictDoNothing();
    return;
  }

  if (collectionPath === 'support_work_orders') {
    const woId = safeStr(encoded.id || docId, 128);
    const formEntries = Array.isArray(encoded.formEntries)
      ? encoded.formEntries.filter((x): x is string => typeof x === 'string')
      : [];
    const attachmentUrls = Array.isArray(encoded.attachmentUrls)
      ? encoded.attachmentUrls.filter((x): x is string => typeof x === 'string')
      : [];
    await executor
      .insert(supportWorkOrders)
      .values({
        id: woId,
        phone: safeStr(encoded.phone, 64),
        uid: safeStr(encoded.uid, 32),
        category: safeStr(encoded.category, 64),
        categoryLabel: safeStr(encoded.categoryLabel, 128, 'Support Request'),
        status: safeStr(encoded.status, 32, 'Pending Review'),
        orderNumber: safeStr(encoded.orderNumber, 64),
        amount: safeNum(encoded.amount, 0),
        utr: safeStr(encoded.utr, 128),
        orderTime: safeStr(encoded.orderTime, 64),
        dateStr: safeStr(encoded.dateStr, 32),
        dayStr: safeStr(encoded.dayStr, 32),
        formEntries,
        attachmentUrls,
        adminRemark: safeStr(encoded.adminRemark, 1000),
        createdAt,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: supportWorkOrders.id,
        set: {
          status: safeStr(encoded.status, 32, 'Pending Review'),
          adminRemark: safeStr(encoded.adminRemark, 1000),
          updatedAt,
        },
      });
    return;
  }

  if (collectionPath === 'support_chats') {
    const chatId = safeStr(encoded.chatId || docId, 64);
    await executor
      .insert(supportChats)
      .values({
        chatId,
        uid: safeStr(encoded.uid, 32),
        phone: safeStr(encoded.phone, 64),
        memberName: safeStr(encoded.memberName, 128),
        status: safeStr(encoded.status, 32, 'waiting_admin'),
        lastMessage: safeStr(encoded.lastMessage, 500),
        unreadAdminCount: Math.max(0, Math.floor(safeNum(encoded.unreadAdminCount, 0))),
        createdAt,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: supportChats.chatId,
        set: {
          phone: safeStr(encoded.phone, 64),
          memberName: safeStr(encoded.memberName, 128),
          status: safeStr(encoded.status, 32, 'waiting_admin'),
          lastMessage: safeStr(encoded.lastMessage, 500),
          unreadAdminCount: Math.max(0, Math.floor(safeNum(encoded.unreadAdminCount, 0))),
          updatedAt,
        },
      });
    return;
  }

  if (parts.length === 3 && parts[0] === 'support_chats' && parts[2] === 'messages') {
    const chatId = safeStr(encoded.chatId || parts[1], 64);
    const msgId = safeStr(encoded.id || docId, 128);
    await executor
      .insert(supportChatMessages)
      .values({
        id: msgId,
        chatId,
        uid: safeStr(encoded.uid, 32),
        sender: safeStr(encoded.sender, 32, 'user'),
        text: safeStr(encoded.text, 2000),
        attachmentUrl: safeStr(encoded.attachmentUrl, 500),
        attachmentName: safeStr(encoded.attachmentName, 255),
        createdAt,
      })
      .onConflictDoNothing();
    return;
  }

  if (collectionPath === 'wheel_cashouts') {
    const orderId = safeStr(encoded.orderId || docId, 128);
    await executor
      .insert(wheelCashouts)
      .values({
        orderId,
        phone: safeStr(encoded.phone, 64),
        uid: safeStr(encoded.uid, 32),
        amount: safeNum(encoded.amount, 500),
        status: safeStr(encoded.status, 32, 'Pending'),
        rejectReason: safeStr(encoded.rejectReason, 500),
        qualifiedCount: Math.max(0, Math.floor(safeNum(encoded.qualifiedCount, 0))),
        createdAt,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: wheelCashouts.orderId,
        set: {
          status: safeStr(encoded.status, 32, 'Pending'),
          rejectReason: safeStr(encoded.rejectReason, 500),
          updatedAt,
        },
      });
    return;
  }

  if (collectionPath === 'feedbacks') {
    const fbId = safeStr(encoded.id || docId, 128);
    await executor
      .insert(feedbacks)
      .values({
        id: fbId,
        phone: safeStr(encoded.phone, 64),
        uid: safeStr(encoded.uid, 32),
        message: safeStr(encoded.message, 2000),
        createdAt,
      })
      .onConflictDoNothing();
  }
}

/**
 * Idempotent startup backfill: synchronizes any pre-existing records in `accounts`
 * and `app_documents` into the dedicated normalized Cloud SQL relational tables.
 */
export async function syncLegacyDocumentsToNormalizedTables(): Promise<void> {
  try {
    const acctRows = await pgDb.select().from(accounts);
    for (const row of acctRows) {
      const data = (row.data || {}) as Record<string, unknown>;
      const cols = extractAccountColumns(row.phone, data);
      await pgDb
        .update(accounts)
        .set({
          requiredBet: cols.requiredBet,
          isLocked: cols.isLocked,
          lockedReason: cols.lockedReason,
          lastLoginIp: cols.lastLoginIp,
          loginCount: cols.loginCount,
          lastLoginAt: cols.lastLoginAt,
        })
        .where(eq(accounts.phone, row.phone));
    }

    const docRows = await pgDb.select().from(appDocuments);
    for (const row of docRows) {
      try {
        await syncNormalizedTableForDoc(
          pgDb,
          row.collectionPath,
          row.docId,
          row.ownerPhone,
          (row.data || {}) as Record<string, unknown>
        );
      } catch (rowErr) {
        console.warn(`Backfill skipped for ${row.collectionPath}/${row.docId}:`, rowErr);
      }
    }
  } catch (err) {
    console.warn('Normalized Cloud SQL backfill skipped:', err);
  }
}

function getNestedField(obj: Record<string, unknown>, fieldPath: string): unknown {
  if (!fieldPath.includes('.')) return obj[fieldPath];
  const parts = fieldPath.split('.');
  let curr: unknown = obj;
  for (const p of parts) {
    if (curr === null || curr === undefined || typeof curr !== 'object') return undefined;
    curr = (curr as Record<string, unknown>)[p];
  }
  return curr;
}

function toComparable(v: unknown): number | string | boolean | null {
  if (v instanceof Timestamp) return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  return null;
}

function matchesWhere(docData: Record<string, unknown>, c: WhereConstraint): boolean {
  const fieldVal = getNestedField(docData, c.field);
  const lhs = toComparable(fieldVal);
  const rhs = toComparable(c.value);

  switch (c.op) {
    case '==':
      return lhs === rhs;
    case '!=':
      return lhs !== rhs;
    case '<':
      return lhs !== null && rhs !== null && lhs < rhs;
    case '<=':
      return lhs !== null && rhs !== null && lhs <= rhs;
    case '>':
      return lhs !== null && rhs !== null && lhs > rhs;
    case '>=':
      return lhs !== null && rhs !== null && lhs >= rhs;
    case 'in':
      return Array.isArray(c.value) && c.value.some((item) => toComparable(item) === lhs);
    case 'array-contains':
      return Array.isArray(fieldVal) && fieldVal.some((item) => toComparable(item) === rhs);
    default:
      return false;
  }
}

export function doc(_store: PgStoreHandle, ...segments: string[]): DocRef {
  const flat = segments
    .flatMap((s) => s.split('/'))
    .map((s) => s.trim())
    .filter(Boolean);
  if (flat.length < 2 || flat.length % 2 !== 0) {
    throw new Error('Invalid document path');
  }
  const id = flat[flat.length - 1];
  const collectionPath = flat.slice(0, -1).join('/');
  return {
    kind: 'doc',
    collectionPath,
    id,
    path: `${collectionPath}/${id}`,
  };
}

export function collection(_store: PgStoreHandle, ...segments: string[]): CollectionRef {
  const flat = segments
    .flatMap((s) => s.split('/'))
    .map((s) => s.trim())
    .filter(Boolean);
  if (flat.length < 1 || flat.length % 2 !== 1) {
    throw new Error('Invalid collection path');
  }
  return {
    kind: 'collection',
    collectionPath: flat.join('/'),
  };
}

export function where(field: string, op: WhereOp, value: unknown): WhereConstraint {
  return { kind: 'where', field, op, value };
}

export function limit(count: number): LimitConstraint {
  return { kind: 'limit', count: Math.max(0, Math.floor(count)) };
}

export function query(col: CollectionRef | QueryRef, ...constraints: QueryConstraint[]): QueryRef {
  const baseConstraints = col.kind === 'query' ? col.constraints : [];
  return {
    kind: 'query',
    collectionPath: col.collectionPath,
    constraints: [...baseConstraints, ...constraints],
  };
}

async function readDocRaw(
  executor: DbExecutor,
  ref: DocRef,
  forUpdate: boolean
): Promise<Record<string, unknown> | null> {
  if (ref.collectionPath === 'accounts') {
    const baseQuery = executor
      .select({ data: accounts.data })
      .from(accounts)
      .where(eq(accounts.phone, ref.id))
      .limit(1);
    const rows = forUpdate ? await baseQuery.for('update') : await baseQuery;
    return rows.length > 0 ? (rows[0].data as Record<string, unknown>) : null;
  }

  const baseQuery = executor
    .select({ data: appDocuments.data })
    .from(appDocuments)
    .where(and(eq(appDocuments.collectionPath, ref.collectionPath), eq(appDocuments.docId, ref.id)))
    .limit(1);
  const rows = forUpdate ? await baseQuery.for('update') : await baseQuery;
  return rows.length > 0 ? (rows[0].data as Record<string, unknown>) : null;
}

async function writeDocSet(
  executor: DbExecutor,
  ref: DocRef,
  data: Record<string, unknown>,
  options?: { merge?: boolean }
): Promise<void> {
  const nowMs = Date.now();
  let encoded: Record<string, unknown>;
  if (options?.merge) {
    const existing = await readDocRaw(executor, ref, false);
    encoded = existing ? applyFieldUpdate(existing, data, nowMs) : encodeDocument(data, nowMs);
  } else {
    encoded = encodeDocument(data, nowMs);
  }

  if (ref.collectionPath === 'accounts') {
    const cols = extractAccountColumns(ref.id, encoded);
    await executor
      .insert(accounts)
      .values(cols)
      .onConflictDoUpdate({
        target: accounts.phone,
        set: {
          uid: cols.uid,
          memberName: cols.memberName,
          balance: cols.balance,
          requiredBet: cols.requiredBet,
          vipLevel: cols.vipLevel,
          agencyInviteCode: cols.agencyInviteCode,
          inviterPhone: cols.inviterPhone,
          isLocked: cols.isLocked,
          lockedReason: cols.lockedReason,
          lastLoginIp: cols.lastLoginIp,
          loginCount: cols.loginCount,
          lastLoginAt: cols.lastLoginAt,
          data: cols.data,
          updatedAt: cols.updatedAt,
        },
      });
    return;
  }

  const ownerPhone = extractOwnerPhone(ref.collectionPath);
  const now = new Date();
  await executor
    .insert(appDocuments)
    .values({
      collectionPath: ref.collectionPath,
      docId: ref.id,
      ownerPhone,
      data: encoded,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [appDocuments.collectionPath, appDocuments.docId],
      set: {
        ownerPhone,
        data: encoded,
        updatedAt: now,
      },
    });

  await syncNormalizedTableForDoc(executor, ref.collectionPath, ref.id, ownerPhone, encoded);
}

async function writeDocUpdate(
  executor: DbExecutor,
  ref: DocRef,
  patch: Record<string, unknown>
): Promise<void> {
  const nowMs = Date.now();
  const existing = await readDocRaw(executor, ref, false);
  if (!existing) {
    throw new Error(`Document does not exist: ${ref.path}`);
  }
  const merged = applyFieldUpdate(existing, patch, nowMs);

  if (ref.collectionPath === 'accounts') {
    const cols = extractAccountColumns(ref.id, merged);
    await executor
      .update(accounts)
      .set({
        uid: cols.uid,
        memberName: cols.memberName,
        balance: cols.balance,
        requiredBet: cols.requiredBet,
        vipLevel: cols.vipLevel,
        agencyInviteCode: cols.agencyInviteCode,
        inviterPhone: cols.inviterPhone,
        isLocked: cols.isLocked,
        lockedReason: cols.lockedReason,
        lastLoginIp: cols.lastLoginIp,
        loginCount: cols.loginCount,
        lastLoginAt: cols.lastLoginAt,
        data: cols.data,
        updatedAt: cols.updatedAt,
      })
      .where(eq(accounts.phone, ref.id));
    return;
  }

  await executor
    .update(appDocuments)
    .set({
      data: merged,
      updatedAt: new Date(),
    })
    .where(and(eq(appDocuments.collectionPath, ref.collectionPath), eq(appDocuments.docId, ref.id)));

  const ownerPhone = extractOwnerPhone(ref.collectionPath);
  await syncNormalizedTableForDoc(executor, ref.collectionPath, ref.id, ownerPhone, merged);
}

async function writeDocDelete(executor: DbExecutor, ref: DocRef): Promise<void> {
  if (ref.collectionPath === 'accounts') {
    await executor.delete(accounts).where(eq(accounts.phone, ref.id));
    return;
  }
  await executor
    .delete(appDocuments)
    .where(and(eq(appDocuments.collectionPath, ref.collectionPath), eq(appDocuments.docId, ref.id)));
}

function makeDocSnapshot(ref: DocRef, raw: Record<string, unknown> | null): DocSnapshot {
  const decoded = raw ? decodeDocument(raw) : undefined;
  return {
    id: ref.id,
    ref,
    exists(): this is QueryDocSnapshot {
      return decoded !== undefined;
    },
    data: () => decoded,
  };
}

export async function getDoc(ref: DocRef): Promise<DocSnapshot> {
  try {
    const raw = await readDocRaw(pgDb, ref, false);
    return makeDocSnapshot(ref, raw);
  } catch (err) {
    console.error('Database read error:', err);
    throw new Error('Database read failed');
  }
}

export async function setDoc(
  ref: DocRef,
  data: Record<string, unknown>,
  options?: { merge?: boolean }
): Promise<void> {
  try {
    await writeDocSet(pgDb, ref, data, options);
  } catch (err) {
    console.error('Database write error:', err);
    throw new Error('Database write failed');
  }
}

export async function updateDoc(ref: DocRef, patch: Record<string, unknown>): Promise<void> {
  try {
    await writeDocUpdate(pgDb, ref, patch);
  } catch (err) {
    console.error('Database update error:', err);
    throw new Error('Database update failed');
  }
}

export async function deleteDoc(ref: DocRef): Promise<void> {
  try {
    await writeDocDelete(pgDb, ref);
  } catch (err) {
    console.error('Database delete error:', err);
    throw new Error('Database delete failed');
  }
}

export async function getDocs(target: CollectionRef | QueryRef): Promise<QuerySnapshot> {
  try {
    const collectionPath = target.collectionPath;
    const constraints = target.kind === 'query' ? target.constraints : [];
    const whereFilters = constraints.filter((c): c is WhereConstraint => c.kind === 'where');
    const limitConstraint = constraints.find((c): c is LimitConstraint => c.kind === 'limit');

    let rows: Array<{ id: string; data: Record<string, unknown> }>;

    if (collectionPath === 'accounts') {
      const eqInviter = whereFilters.find(
        (f) => f.field === 'inviterPhone' && f.op === '==' && typeof f.value === 'string'
      );
      const eqUid = whereFilters.find(
        (f) => f.field === 'uid' && f.op === '==' && typeof f.value === 'string'
      );
      const eqAgency = whereFilters.find(
        (f) => f.field === 'agencyInviteCode' && f.op === '==' && typeof f.value === 'string'
      );

      let resultRows: Array<{ phone: string; data: Record<string, unknown> }>;
      if (eqInviter) {
        resultRows = await pgDb
          .select({ phone: accounts.phone, data: accounts.data })
          .from(accounts)
          .where(eq(accounts.inviterPhone, eqInviter.value as string));
      } else if (eqUid) {
        resultRows = await pgDb
          .select({ phone: accounts.phone, data: accounts.data })
          .from(accounts)
          .where(eq(accounts.uid, eqUid.value as string));
      } else if (eqAgency) {
        resultRows = await pgDb
          .select({ phone: accounts.phone, data: accounts.data })
          .from(accounts)
          .where(eq(accounts.agencyInviteCode, eqAgency.value as string));
      } else {
        resultRows = await pgDb
          .select({ phone: accounts.phone, data: accounts.data })
          .from(accounts);
      }

      rows = resultRows.map((r) => ({ id: r.phone, data: r.data as Record<string, unknown> }));
    } else {
      const resultRows = await pgDb
        .select({ docId: appDocuments.docId, data: appDocuments.data })
        .from(appDocuments)
        .where(eq(appDocuments.collectionPath, collectionPath));
      rows = resultRows.map((r) => ({ id: r.docId, data: r.data as Record<string, unknown> }));
    }

    let matched: QueryDocSnapshot[] = [];
    for (const row of rows) {
      const decoded = decodeDocument(row.data);
      const passes = whereFilters.every((f) => matchesWhere(decoded, f));
      if (!passes) continue;
      const ref: DocRef = {
        kind: 'doc',
        collectionPath,
        id: row.id,
        path: `${collectionPath}/${row.id}`,
      };
      matched.push({
        id: row.id,
        ref,
        exists: () => true,
        data: () => decoded,
      });
    }

    if (limitConstraint !== undefined) {
      matched = matched.slice(0, limitConstraint.count);
    }

    return {
      docs: matched,
      empty: matched.length === 0,
      size: matched.length,
      forEach(cb) {
        matched.forEach(cb);
      },
    };
  } catch (err) {
    console.error('Database query error:', err);
    throw new Error('Database query failed');
  }
}

type PendingWrite =
  | { kind: 'set'; ref: DocRef; data: Record<string, unknown>; options?: { merge?: boolean } }
  | { kind: 'update'; ref: DocRef; patch: Record<string, unknown> }
  | { kind: 'delete'; ref: DocRef };

export interface PgTransaction {
  get(ref: DocRef): Promise<DocSnapshot>;
  set(ref: DocRef, data: Record<string, unknown>, options?: { merge?: boolean }): PgTransaction;
  update(ref: DocRef, patch: Record<string, unknown>): PgTransaction;
  delete(ref: DocRef): PgTransaction;
}

export async function runTransaction<T>(
  _store: PgStoreHandle,
  updateFunction: (tx: PgTransaction) => Promise<T>
): Promise<T> {
  return pgDb.transaction(async (pgTx) => {
    const pendingWrites: PendingWrite[] = [];

    const tx: PgTransaction = {
      async get(ref: DocRef): Promise<DocSnapshot> {
        const raw = await readDocRaw(pgTx, ref, true);
        return makeDocSnapshot(ref, raw);
      },
      set(ref: DocRef, data: Record<string, unknown>, options?: { merge?: boolean }) {
        pendingWrites.push({ kind: 'set', ref, data, options });
        return tx;
      },
      update(ref: DocRef, patch: Record<string, unknown>) {
        pendingWrites.push({ kind: 'update', ref, patch });
        return tx;
      },
      delete(ref: DocRef) {
        pendingWrites.push({ kind: 'delete', ref });
        return tx;
      },
    };

    const result = await updateFunction(tx);

    for (const op of pendingWrites) {
      if (op.kind === 'set') {
        await writeDocSet(pgTx, op.ref, op.data, op.options);
      } else if (op.kind === 'update') {
        await writeDocUpdate(pgTx, op.ref, op.patch);
      } else if (op.kind === 'delete') {
        await writeDocDelete(pgTx, op.ref);
      }
    }

    return result;
  });
}
