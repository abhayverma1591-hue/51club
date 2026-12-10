import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

const globalForDb = globalThis as unknown as {
  _postgresPool?: pg.Pool;
};

const TRANSIENT_PG_IDLE_CODES = new Set([
  '57P01', // admin_shutdown (Cloud SQL scale-to-zero / maintenance)
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08003', // connection_does_not_exist
  '08006', // connection_failure
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
]);

function isTransientIdleDisconnect(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const pgErr = err as { code?: unknown; message?: unknown };
  if (typeof pgErr.code === 'string' && TRANSIENT_PG_IDLE_CODES.has(pgErr.code)) {
    return true;
  }
  const msg = typeof pgErr.message === 'string' ? pgErr.message : '';
  return /terminating connection due to administrator command|connection terminated unexpectedly|server closed the connection unexpectedly/i.test(
    msg
  );
}

import { createInMemoryPgDb } from './inMemoryPgDb.ts';

export const isPgConfigured = Boolean(process.env.SQL_HOST && process.env.SQL_HOST.trim());

function createPgPool(): pg.Pool | null {
  if (!isPgConfigured) {
    return null;
  }

  const instance = new Pool({
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    max: 10,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  // Cloud SQL scale-to-zero closes idle connections with 57P01; pg.Pool automatically
  // discards the dead idle client and opens a fresh connection on the next query.
  instance.on('error', (err) => {
    if (isTransientIdleDisconnect(err)) {
      return;
    }
    console.error('PostgreSQL pool client error:', err.message);
  });

  return instance;
}

export const pool = isPgConfigured
  ? globalForDb._postgresPool || createPgPool()
  : null;

if (process.env.NODE_ENV !== 'production' && pool) {
  globalForDb._postgresPool = pool;
}

type DrizzlePgDb = ReturnType<typeof drizzle<typeof schema>>;

export const pgDb: DrizzlePgDb = pool
  ? drizzle(pool, { schema })
  : (createInMemoryPgDb() as unknown as DrizzlePgDb);

if (!isPgConfigured) {
  console.warn(
    '[DB] SQL_HOST not set — running with ephemeral in-memory PostgreSQL fallback.'
  );
}

export const db = pgDb;
