import {
  pgTable,
  varchar,
  text,
  doublePrecision,
  integer,
  boolean,
  jsonb,
  timestamp,
  primaryKey,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: varchar('id', { length: 128 }).primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }),
  picture: text('picture'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const accounts = pgTable(
  'accounts',
  {
    phone: varchar('phone', { length: 64 }).primaryKey(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    memberName: varchar('member_name', { length: 128 }).notNull().default(''),
    balance: doublePrecision('balance').notNull().default(0),
    requiredBet: doublePrecision('required_bet').notNull().default(0),
    vipLevel: integer('vip_level').notNull().default(0),
    agencyInviteCode: varchar('agency_invite_code', { length: 64 }).notNull().default(''),
    inviterPhone: varchar('inviter_phone', { length: 64 }).notNull().default(''),
    isLocked: boolean('is_locked').notNull().default(false),
    lockedReason: text('locked_reason').notNull().default(''),
    lastLoginIp: varchar('last_login_ip', { length: 64 }).notNull().default(''),
    loginCount: integer('login_count').notNull().default(0),
    lastLoginAt: timestamp('last_login_at'),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_accounts_uid').on(table.uid),
    index('idx_accounts_agency_invite_code').on(table.agencyInviteCode),
    index('idx_accounts_inviter_phone').on(table.inviterPhone),
    index('idx_accounts_is_locked').on(table.isLocked),
  ]
);

export const appDocuments = pgTable(
  'app_documents',
  {
    collectionPath: varchar('collection_path', { length: 255 }).notNull(),
    docId: varchar('doc_id', { length: 255 }).notNull(),
    ownerPhone: varchar('owner_phone', { length: 64 }),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.collectionPath, table.docId] }),
    index('idx_app_documents_collection').on(table.collectionPath),
    index('idx_app_documents_owner_collection').on(table.ownerPhone, table.collectionPath),
  ]
);

// Persistent server-side player sessions (zero localStorage sessions)
export const userSessions = pgTable(
  'user_sessions',
  {
    tokenHash: varchar('token_hash', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    memberName: varchar('member_name', { length: 128 }).notNull().default(''),
    ipAddress: varchar('ip_address', { length: 64 }).notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    revokedAt: timestamp('revoked_at'),
  },
  (table) => [
    index('idx_user_sessions_phone').on(table.phone),
    index('idx_user_sessions_last_seen').on(table.lastSeenAt),
    index('idx_user_sessions_expires').on(table.expiresAt),
  ]
);

// Persistent server-side admin sessions (zero localStorage sessions)
export const adminSessions = pgTable(
  'admin_sessions',
  {
    tokenHash: varchar('token_hash', { length: 128 }).primaryKey(),
    adminSub: varchar('admin_sub', { length: 64 }).notNull(),
    maskedPhone: varchar('masked_phone', { length: 64 }).notNull(),
    themePreference: varchar('theme_preference', { length: 16 }).notNull().default('light'),
    ipAddress: varchar('ip_address', { length: 64 }).notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    revokedAt: timestamp('revoked_at'),
  },
  (table) => [
    index('idx_admin_sessions_sub').on(table.adminSub),
    index('idx_admin_sessions_expires').on(table.expiresAt),
  ]
);

export const deposits = pgTable(
  'deposits',
  {
    orderNumber: varchar('order_number', { length: 64 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    amount: doublePrecision('amount').notNull().default(0),
    channel: varchar('channel', { length: 64 }).notNull().default('UPI-QR'),
    channelDisplay: varchar('channel_display', { length: 128 }).notNull().default('UPI-QR'),
    status: varchar('status', { length: 32 }).notNull().default('Pending'),
    adminRemark: text('admin_remark').notNull().default(''),
    reviewedBy: varchar('reviewed_by', { length: 64 }).notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_deposits_phone_created').on(table.phone, table.createdAt),
    index('idx_deposits_status_created').on(table.status, table.createdAt),
  ]
);

export const withdrawals = pgTable(
  'withdrawals',
  {
    orderNumber: varchar('order_number', { length: 64 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    amount: doublePrecision('amount').notNull().default(0),
    method: varchar('method', { length: 32 }).notNull().default('BANK_CARD'),
    methodDisplay: varchar('method_display', { length: 64 }).notNull().default('BANK CARD'),
    destinationMasked: text('destination_masked').notNull().default(''),
    status: varchar('status', { length: 32 }).notNull().default('Pending'),
    utr: varchar('utr', { length: 128 }).notNull().default(''),
    remarks: text('remarks').notNull().default(''),
    reviewedBy: varchar('reviewed_by', { length: 64 }).notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_withdrawals_phone_created').on(table.phone, table.createdAt),
    index('idx_withdrawals_status_created').on(table.status, table.createdAt),
  ]
);

export const transactions = pgTable(
  'transactions',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    type: varchar('type', { length: 64 }).notNull().default(''),
    detail: varchar('detail', { length: 128 }).notNull().default(''),
    amount: doublePrecision('amount').notNull().default(0),
    direction: varchar('direction', { length: 16 }).notNull().default('credit'),
    remark: text('remark').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_transactions_phone_created').on(table.phone, table.createdAt),
    index('idx_transactions_direction_created').on(table.direction, table.createdAt),
  ]
);

export const gameBets = pgTable(
  'game_bets',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    game: varchar('game', { length: 64 }).notNull().default('Game'),
    roundId: varchar('round_id', { length: 128 }).notNull().default(''),
    selection: varchar('selection', { length: 128 }).notNull().default(''),
    betAmount: doublePrecision('bet_amount').notNull().default(0),
    payoutAmount: doublePrecision('payout_amount').notNull().default(0),
    status: varchar('status', { length: 32 }).notNull().default('Settled'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_game_bets_phone_created').on(table.phone, table.createdAt),
    index('idx_game_bets_game_created').on(table.game, table.createdAt),
  ]
);

export const loginLogs = pgTable(
  'login_logs',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    memberName: varchar('member_name', { length: 128 }).notNull().default(''),
    ipAddress: varchar('ip_address', { length: 64 }).notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_login_logs_phone_created').on(table.phone, table.createdAt),
    index('idx_login_logs_created').on(table.createdAt),
  ]
);

export const adminAuditLogs = pgTable(
  'admin_audit_logs',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    adminMasked: varchar('admin_masked', { length: 64 }).notNull().default(''),
    action: varchar('action', { length: 64 }).notNull().default(''),
    targetPhone: varchar('target_phone', { length: 64 }).notNull().default(''),
    targetId: varchar('target_id', { length: 128 }).notNull().default(''),
    details: text('details').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_admin_audit_logs_created').on(table.createdAt),
    index('idx_admin_audit_logs_target_phone').on(table.targetPhone),
  ]
);

export const supportWorkOrders = pgTable(
  'support_work_orders',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull().default(''),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    category: varchar('category', { length: 64 }).notNull().default(''),
    categoryLabel: varchar('category_label', { length: 128 }).notNull().default('Support Request'),
    status: varchar('status', { length: 32 }).notNull().default('Pending Review'),
    orderNumber: varchar('order_number', { length: 64 }).notNull().default(''),
    amount: doublePrecision('amount').notNull().default(0),
    utr: varchar('utr', { length: 128 }).notNull().default(''),
    orderTime: varchar('order_time', { length: 64 }).notNull().default(''),
    dateStr: varchar('date_str', { length: 32 }).notNull().default(''),
    dayStr: varchar('day_str', { length: 32 }).notNull().default(''),
    formEntries: jsonb('form_entries').$type<string[]>().notNull().default([]),
    attachmentUrls: jsonb('attachment_urls').$type<string[]>().notNull().default([]),
    adminRemark: text('admin_remark').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_support_wo_phone').on(table.phone),
    index('idx_support_wo_status_created').on(table.status, table.createdAt),
  ]
);

export const supportChats = pgTable(
  'support_chats',
  {
    chatId: varchar('chat_id', { length: 64 }).primaryKey(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    phone: varchar('phone', { length: 64 }).notNull().default(''),
    memberName: varchar('member_name', { length: 128 }).notNull().default(''),
    status: varchar('status', { length: 32 }).notNull().default('waiting_admin'),
    lastMessage: text('last_message').notNull().default(''),
    unreadAdminCount: integer('unread_admin_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_support_chats_status_updated').on(table.status, table.updatedAt),
    index('idx_support_chats_phone').on(table.phone),
  ]
);

export const supportChatMessages = pgTable(
  'support_chat_messages',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    chatId: varchar('chat_id', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    sender: varchar('sender', { length: 32 }).notNull().default('user'),
    text: text('text').notNull().default(''),
    attachmentUrl: text('attachment_url').notNull().default(''),
    attachmentName: varchar('attachment_name', { length: 255 }).notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_support_chat_msgs_chat_created').on(table.chatId, table.createdAt)]
);

export const wheelCashouts = pgTable(
  'wheel_cashouts',
  {
    orderId: varchar('order_id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    amount: doublePrecision('amount').notNull().default(500),
    status: varchar('status', { length: 32 }).notNull().default('Pending'),
    rejectReason: text('reject_reason').notNull().default(''),
    qualifiedCount: integer('qualified_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_wheel_cashouts_phone').on(table.phone),
    index('idx_wheel_cashouts_status').on(table.status),
  ]
);

export const feedbacks = pgTable(
  'feedbacks',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    message: text('message').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_feedbacks_created').on(table.createdAt)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    phone: varchar('phone', { length: 64 }).notNull(),
    title: varchar('title', { length: 255 }).notNull().default(''),
    message: text('message').notNull().default(''),
    dateKey: varchar('date_key', { length: 16 }).notNull().default(''),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_phone_created').on(table.phone, table.createdAt)]
);


// Admin-created Gift Codes with optional validity, max users, specific users, upline link, min deposit, VIP & new-user rules
export const giftCodes = pgTable(
  'gift_codes',
  {
    code: varchar('code', { length: 64 }).primaryKey(),
    title: varchar('title', { length: 128 }).notNull().default('Gift Reward'),
    rewardAmount: doublePrecision('reward_amount').notNull(),
    turnoverMultiplier: doublePrecision('turnover_multiplier').notNull().default(1),
    maxClaims: integer('max_claims'),
    claimedCount: integer('claimed_count').notNull().default(0),
    validDays: integer('valid_days'),
    expiresAt: timestamp('expires_at'),
    allowedPhones: jsonb('allowed_phones').$type<string[]>().notNull().default([]),
    uplineRefCode: varchar('upline_ref_code', { length: 128 }).notNull().default(''),
    minDepositRequired: doublePrecision('min_deposit_required').notNull().default(0),
    minVipLevel: integer('min_vip_level').notNull().default(0),
    newUsersOnlyDays: integer('new_users_only_days'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: varchar('created_by', { length: 64 }).notNull().default('super_admin'),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_gift_codes_active_created').on(table.isActive, table.createdAt),
    index('idx_gift_codes_expires').on(table.expiresAt),
  ]
);

export const giftCodeClaims = pgTable(
  'gift_code_claims',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    code: varchar('code', { length: 64 }).notNull(),
    phone: varchar('phone', { length: 64 }).notNull(),
    uid: varchar('uid', { length: 32 }).notNull().default(''),
    memberName: varchar('member_name', { length: 128 }).notNull().default(''),
    amount: doublePrecision('amount').notNull(),
    claimedAt: timestamp('claimed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_gift_code_claims_code_phone').on(table.code, table.phone),
    index('idx_gift_code_claims_code').on(table.code),
    index('idx_gift_code_claims_phone_claimed').on(table.phone, table.claimedAt),
  ]
);

export const accountsRelations = relations(accounts, ({ many }) => ({
  deposits: many(deposits),
  withdrawals: many(withdrawals),
  transactions: many(transactions),
  gameBets: many(gameBets),
  sessions: many(userSessions),
}));

export const depositsRelations = relations(deposits, ({ one }) => ({
  account: one(accounts, {
    fields: [deposits.phone],
    references: [accounts.phone],
  }),
}));

export const withdrawalsRelations = relations(withdrawals, ({ one }) => ({
  account: one(accounts, {
    fields: [withdrawals.phone],
    references: [accounts.phone],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  account: one(accounts, {
    fields: [transactions.phone],
    references: [accounts.phone],
  }),
}));

export const gameBetsRelations = relations(gameBets, ({ one }) => ({
  account: one(accounts, {
    fields: [gameBets.phone],
    references: [accounts.phone],
  }),
}));

export const userSessionsRelations = relations(userSessions, ({ one }) => ({
  account: one(accounts, {
    fields: [userSessions.phone],
    references: [accounts.phone],
  }),
}));

