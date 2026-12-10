import { getTableColumns, getTableName, is, SQL } from 'drizzle-orm';
import { PgDialect, type PgTable } from 'drizzle-orm/pg-core';

const pgDialect = new PgDialect();

type RowRecord = Record<string, unknown>;

const UNIQUE_KEY_SETS: Record<string, string[][]> = {
  users: [['id'], ['email']],
  accounts: [['phone']],
  app_documents: [['collectionPath', 'docId']],
  user_sessions: [['tokenHash']],
  admin_sessions: [['tokenHash']],
  deposits: [['orderNumber']],
  withdrawals: [['orderNumber']],
  transactions: [['id']],
  game_bets: [['id']],
  login_logs: [['id']],
  admin_audit_logs: [['id']],
  support_work_orders: [['id']],
  support_chats: [['chatId']],
  support_chat_messages: [['id']],
  wheel_cashouts: [['orderId']],
  feedbacks: [['id']],
  notifications: [['id']],
  gift_codes: [['code']],
  gift_code_claims: [['id'], ['code', 'phone']],
};

type Token =
  | { type: 'ident'; value: string }
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'param'; index: number }
  | { type: 'op'; value: string }
  | { type: 'punct'; value: string };

function tokenizeSql(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '$') {
      let j = i + 1;
      while (j < len && /[0-9]/.test(input[j])) j += 1;
      if (j > i + 1) {
        tokens.push({ type: 'param', index: Number(input.slice(i + 1, j)) - 1 });
        i = j;
        continue;
      }
    }

    if (ch === "'") {
      let val = '';
      i += 1;
      while (i < len) {
        if (input[i] === "'" && input[i + 1] === "'") {
          val += "'";
          i += 2;
        } else if (input[i] === "'") {
          i += 1;
          break;
        } else {
          val += input[i];
          i += 1;
        }
      }
      tokens.push({ type: 'string', value: val });
      continue;
    }

    if (ch === '"') {
      let val = '';
      i += 1;
      while (i < len) {
        if (input[i] === '"' && input[i + 1] === '"') {
          val += '"';
          i += 2;
        } else if (input[i] === '"') {
          i += 1;
          break;
        } else {
          val += input[i];
          i += 1;
        }
      }
      tokens.push({ type: 'ident', value: val });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < len && /[0-9.]/.test(input[j])) j += 1;
      tokens.push({ type: 'number', value: Number(input.slice(i, j)) });
      i = j;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < len && /[A-Za-z0-9_]/.test(input[j])) j += 1;
      tokens.push({ type: 'ident', value: input.slice(i, j) });
      i = j;
      continue;
    }

    const three = input.slice(i, i + 3);
    if (three === '->>') {
      tokens.push({ type: 'op', value: '->>' });
      i += 3;
      continue;
    }

    const two = input.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '!=' || two === '<>' || two === '->') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('().,'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i += 1;
      continue;
    }

    if ('=<>+-*/'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    i += 1;
  }

  return tokens;
}

function getColumnMap(table: PgTable): {
  cols: Record<string, { name: string; default?: unknown; hasDefault?: boolean; dataType?: string }>;
  sqlToJs: Map<string, string>;
} {
  const cols = getTableColumns(table) as Record<
    string,
    { name: string; default?: unknown; hasDefault?: boolean; dataType?: string }
  >;
  const sqlToJs = new Map<string, string>();
  for (const [jsName, col] of Object.entries(cols)) {
    sqlToJs.set(col.name, jsName);
  }
  return { cols, sqlToJs };
}

function normalizeComparable(val: unknown): number | string | boolean | null {
  if (val === undefined || val === null) return null;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string') {
    // Compare ISO timestamps cleanly against Date values
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
      const ms = Date.parse(val);
      if (!Number.isNaN(ms)) return ms;
    }
    return val;
  }
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  return JSON.stringify(val);
}

function compareValues(a: unknown, b: unknown): number {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);
  if (na === null && nb === null) return 0;
  if (na === null) return -1;
  if (nb === null) return 1;
  if (typeof na === 'number' && typeof nb === 'number') return na - nb;
  if (typeof na === 'boolean' && typeof nb === 'boolean') return Number(na) - Number(nb);
  const sa = String(na);
  const sb = String(nb);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function likeToRegex(pattern: string, caseInsensitive: boolean): RegExp {
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '%') {
      out += '.*';
    } else if (ch === '_') {
      out += '.';
    } else if ('\\^$.*+?()[]{}|'.includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  out += '$';
  return new RegExp(out, caseInsensitive ? 'is' : 's');
}

function evaluateSqlExpr(
  sqlObj: SQL<unknown>,
  row: RowRecord,
  sqlToJs: Map<string, string>
): unknown {
  const compiled = pgDialect.sqlToQuery(sqlObj);
  const tokens = tokenizeSql(compiled.sql);
  const params = compiled.params;
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  const matchKeyword = (kw: string): boolean => {
    const t = peek();
    if (t && t.type === 'ident' && t.value.toLowerCase() === kw.toLowerCase()) {
      pos += 1;
      return true;
    }
    return false;
  };
  const matchPunct = (p: string): boolean => {
    const t = peek();
    if (t && t.type === 'punct' && t.value === p) {
      pos += 1;
      return true;
    }
    return false;
  };
  const matchOp = (op: string): boolean => {
    const t = peek();
    if (t && t.type === 'op' && t.value === op) {
      pos += 1;
      return true;
    }
    return false;
  };

  function parseOr(): unknown {
    let left = parseAnd();
    while (matchKeyword('or')) {
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  function parseAnd(): unknown {
    let left = parseNot();
    while (matchKeyword('and')) {
      const right = parseNot();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  function parseNot(): unknown {
    if (matchKeyword('not')) {
      return !Boolean(parseNot());
    }
    return parseComparison();
  }

  function parseList(): unknown[] {
    const items: unknown[] = [];
    if (!matchPunct('(')) return items;
    if (matchPunct(')')) return items;
    do {
      items.push(parseAddSub());
    } while (matchPunct(','));
    matchPunct(')');
    return items;
  }

  function parseComparison(): unknown {
    let left = parseAddSub();

    while (true) {
      if (matchKeyword('is')) {
        const isNot = matchKeyword('not');
        if (matchKeyword('null')) {
          left = isNot ? left !== null && left !== undefined : left === null || left === undefined;
          continue;
        }
        if (matchKeyword('true')) {
          left = isNot ? left !== true : left === true;
          continue;
        }
        if (matchKeyword('false')) {
          left = isNot ? left !== false : left === false;
          continue;
        }
      }

      if (matchKeyword('not')) {
        if (matchKeyword('in')) {
          const list = parseList();
          const lc = normalizeComparable(left);
          left = !list.some((item) => normalizeComparable(item) === lc);
          continue;
        }
        if (matchKeyword('like')) {
          const pat = String(parseAddSub() ?? '');
          left = !likeToRegex(pat, false).test(String(left ?? ''));
          continue;
        }
        if (matchKeyword('ilike')) {
          const pat = String(parseAddSub() ?? '');
          left = !likeToRegex(pat, true).test(String(left ?? ''));
          continue;
        }
      }

      if (matchKeyword('in')) {
        const list = parseList();
        const lc = normalizeComparable(left);
        left = list.some((item) => normalizeComparable(item) === lc);
        continue;
      }

      if (matchKeyword('like')) {
        const pat = String(parseAddSub() ?? '');
        left = likeToRegex(pat, false).test(String(left ?? ''));
        continue;
      }

      if (matchKeyword('ilike')) {
        const pat = String(parseAddSub() ?? '');
        left = likeToRegex(pat, true).test(String(left ?? ''));
        continue;
      }

      const t = peek();
      if (t && t.type === 'op' && ['=', '!=', '<>', '<', '<=', '>', '>='].includes(t.value)) {
        consume();
        const right = parseAddSub();
        const cmp = compareValues(left, right);
        switch (t.value) {
          case '=':
            left =
              left !== null &&
              left !== undefined &&
              right !== null &&
              right !== undefined &&
              normalizeComparable(left) === normalizeComparable(right);
            break;
          case '!=':
          case '<>':
            left = normalizeComparable(left) !== normalizeComparable(right);
            break;
          case '<':
            left = left != null && right != null && cmp < 0;
            break;
          case '<=':
            left = left != null && right != null && cmp <= 0;
            break;
          case '>':
            left = left != null && right != null && cmp > 0;
            break;
          case '>=':
            left = left != null && right != null && cmp >= 0;
            break;
        }
        continue;
      }

      break;
    }

    return left;
  }

  function parseAddSub(): unknown {
    let left = parseJsonAccess();
    while (true) {
      if (matchOp('+')) {
        const right = parseJsonAccess();
        left = (Number(left) || 0) + (Number(right) || 0);
      } else if (matchOp('-')) {
        const right = parseJsonAccess();
        left = (Number(left) || 0) - (Number(right) || 0);
      } else {
        break;
      }
    }
    return left;
  }

  function parseJsonAccess(): unknown {
    let left = parsePrimary();
    while (true) {
      if (matchOp('->>')) {
        const key = String(parsePrimary() ?? '');
        if (left && typeof left === 'object') {
          const val = (left as RowRecord)[key];
          left = val === undefined || val === null ? null : String(val);
        } else {
          left = null;
        }
      } else if (matchOp('->')) {
        const key = String(parsePrimary() ?? '');
        if (left && typeof left === 'object') {
          left = (left as RowRecord)[key] ?? null;
        } else {
          left = null;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePrimary(): unknown {
    if (matchPunct('(')) {
      const val = parseOr();
      matchPunct(')');
      return val;
    }

    const t = consume();
    if (!t) return null;

    if (t.type === 'param') return params[t.index];
    if (t.type === 'string') return t.value;
    if (t.type === 'number') return t.value;

    if (t.type === 'op' && t.value === '-') {
      return -Number(parsePrimary() || 0);
    }

    if (t.type === 'ident') {
      const lower = t.value.toLowerCase();
      if (matchPunct('(')) {
        const args: unknown[] = [];
        if (!matchPunct(')')) {
          do {
            args.push(parseOr());
          } while (matchPunct(','));
          matchPunct(')');
        }
        if (lower === 'upper') return String(args[0] ?? '').toUpperCase();
        if (lower === 'lower') return String(args[0] ?? '').toLowerCase();
        if (lower === 'coalesce') {
          return args.find((a) => a !== null && a !== undefined) ?? null;
        }
        return args[0] ?? null;
      }

      if (lower === 'true') return true;
      if (lower === 'false') return false;
      if (lower === 'null') return null;

      if (matchPunct('.')) {
        const colTok = consume();
        const colSqlName = colTok && colTok.type === 'ident' ? colTok.value : '';
        const jsKey = sqlToJs.get(colSqlName) || colSqlName;
        return row[jsKey];
      }

      const jsKey = sqlToJs.get(t.value) || t.value;
      return row[jsKey];
    }

    return null;
  }

  return parseOr();
}

function parseOrderItem(
  item: unknown,
  sqlToJs: Map<string, string>
): { jsKey: string; dir: 'asc' | 'desc' } {
  if (is(item, SQL)) {
    const compiled = pgDialect.sqlToQuery(item);
    const dir = /\bdesc\s*$/i.test(compiled.sql) ? 'desc' : 'asc';
    const colMatches = [...compiled.sql.matchAll(/"([^"]+)"/g)];
    const lastCol = colMatches.length > 0 ? colMatches[colMatches.length - 1][1] : '';
    const jsKey = sqlToJs.get(lastCol) || lastCol;
    return { jsKey, dir };
  }
  const col = item as { name?: string };
  const colName = col?.name || '';
  return { jsKey: sqlToJs.get(colName) || colName, dir: 'asc' };
}

function cloneValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(cloneValue);
  if (typeof val === 'object') {
    const out: RowRecord = {};
    for (const [k, v] of Object.entries(val as RowRecord)) {
      out[k] = cloneValue(v);
    }
    return out;
  }
  return val;
}

function cloneRow(row: RowRecord): RowRecord {
  return cloneValue(row) as RowRecord;
}

function applyDefaults(table: PgTable, raw: RowRecord): RowRecord {
  const { cols } = getColumnMap(table);
  const now = new Date();
  const out: RowRecord = {};

  for (const [jsName, col] of Object.entries(cols)) {
    if (raw[jsName] !== undefined) {
      out[jsName] = cloneValue(raw[jsName]);
    } else if (col.hasDefault) {
      if (col.default !== undefined) {
        out[jsName] = cloneValue(col.default);
      } else if (col.dataType === 'date') {
        out[jsName] = new Date(now.getTime());
      } else {
        out[jsName] = null;
      }
    } else {
      out[jsName] = null;
    }
  }
  return out;
}

function projectRow(row: RowRecord, selection?: Record<string, unknown>): RowRecord {
  if (!selection) return cloneRow(row);
  const out: RowRecord = {};
  for (const [alias, colRef] of Object.entries(selection)) {
    const colName = (colRef as { name?: string })?.name;
    if (colName) {
      // Find jsKey matching colName or fallback to alias
      const matchedEntry = Object.keys(row).find((k) => k === alias);
      if (matchedEntry !== undefined) {
        out[alias] = cloneValue(row[matchedEntry]);
      } else {
        out[alias] = cloneValue(row[alias] ?? row[colName]);
      }
    } else {
      out[alias] = cloneValue(row[alias]);
    }
  }
  return out;
}

function projectRowWithTable(
  row: RowRecord,
  selection: Record<string, unknown> | undefined,
  sqlToJs: Map<string, string>
): RowRecord {
  if (!selection) return cloneRow(row);
  const out: RowRecord = {};
  for (const [alias, colRef] of Object.entries(selection)) {
    const colName = (colRef as { name?: string })?.name;
    if (colName) {
      const jsKey = sqlToJs.get(colName) || alias;
      out[alias] = cloneValue(row[jsKey]);
    } else {
      out[alias] = cloneValue(row[alias]);
    }
  }
  return out;
}

export function createInMemoryPgDb() {
  const store = new Map<string, RowRecord[]>();
  let txQueue: Promise<unknown> = Promise.resolve();

  function getRows(table: PgTable): RowRecord[] {
    const name = getTableName(table);
    let rows = store.get(name);
    if (!rows) {
      rows = [];
      store.set(name, rows);
    }
    return rows;
  }

  function resolveConflictTargetKeys(table: PgTable, target?: unknown): string[][] {
    const tableName = getTableName(table);
    const { sqlToJs } = getColumnMap(table);
    if (target) {
      const arr = Array.isArray(target) ? target : [target];
      const keys = arr
        .map((c) => {
          const name = (c as { name?: string })?.name || '';
          return sqlToJs.get(name) || name;
        })
        .filter(Boolean);
      if (keys.length > 0) return [keys];
    }
    return UNIQUE_KEY_SETS[tableName] || [];
  }

  function findConflictingRowIndex(
    rows: RowRecord[],
    candidate: RowRecord,
    keySets: string[][]
  ): number {
    for (const keySet of keySets) {
      if (keySet.some((k) => candidate[k] === null || candidate[k] === undefined)) {
        continue;
      }
      const idx = rows.findIndex((existing) =>
        keySet.every(
          (k) => normalizeComparable(existing[k]) === normalizeComparable(candidate[k])
        )
      );
      if (idx !== -1) return idx;
    }
    return -1;
  }

  function applyPatchToRow(
    table: PgTable,
    existing: RowRecord,
    patch: RowRecord
  ): RowRecord {
    const { sqlToJs } = getColumnMap(table);
    const next = cloneRow(existing);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      if (is(v, SQL)) {
        next[k] = evaluateSqlExpr(v, next, sqlToJs);
      } else {
        next[k] = cloneValue(v);
      }
    }
    return next;
  }

  function makeExecutor() {
    return {
      select(fields?: Record<string, unknown>) {
        return {
          from(table: PgTable) {
            let whereExpr: SQL<unknown> | undefined;
            let orderItems: unknown[] = [];
            let limitCount: number | undefined;

            const executeSelect = async () => {
              const rows = getRows(table);
              const { sqlToJs } = getColumnMap(table);
              let result = whereExpr
                ? rows.filter((r) => Boolean(evaluateSqlExpr(whereExpr!, r, sqlToJs)))
                : [...rows];

              if (orderItems.length > 0) {
                const parsedOrders = orderItems.map((o) => parseOrderItem(o, sqlToJs));
                result.sort((a, b) => {
                  for (const { jsKey, dir } of parsedOrders) {
                    const cmp = compareValues(a[jsKey], b[jsKey]);
                    if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
                  }
                  return 0;
                });
              }

              if (limitCount !== undefined) {
                result = result.slice(0, Math.max(0, limitCount));
              }

              return result.map((r) => projectRowWithTable(r, fields, sqlToJs));
            };

            const builder = {
              where(expr: SQL<unknown> | undefined) {
                whereExpr = expr;
                return builder;
              },
              orderBy(...cols: unknown[]) {
                orderItems = cols;
                return builder;
              },
              limit(n: number) {
                limitCount = n;
                return builder;
              },
              for(_lockMode: string) {
                return builder;
              },
              then<TResult1 = RowRecord[], TResult2 = never>(
                onfulfilled?: ((value: RowRecord[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return executeSelect().then(onfulfilled, onrejected);
              },
              catch<TResult = never>(
                onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null
              ) {
                return executeSelect().catch(onrejected);
              },
              finally(onfinally?: (() => void) | null) {
                return executeSelect().finally(onfinally);
              },
            };

            return builder;
          },
        };
      },

      insert(table: PgTable) {
        return {
          values(input: RowRecord | RowRecord[]) {
            const valuesList = Array.isArray(input) ? input : [input];
            let conflictMode: 'none' | 'nothing' | 'update' = 'none';
            let conflictTarget: unknown;
            let conflictSet: RowRecord | undefined;
            let returningFields: Record<string, unknown> | undefined;

            const executeInsert = async () => {
              const rows = getRows(table);
              const { sqlToJs } = getColumnMap(table);
              const affected: RowRecord[] = [];

              for (const rawItem of valuesList) {
                const prepared = applyDefaults(table, rawItem);
                const keySets = resolveConflictTargetKeys(table, conflictTarget);
                const existingIdx = findConflictingRowIndex(rows, prepared, keySets);

                if (existingIdx !== -1) {
                  if (conflictMode === 'nothing') {
                    continue;
                  }
                  if (conflictMode === 'update' && conflictSet) {
                    const updated = applyPatchToRow(table, rows[existingIdx], conflictSet);
                    rows[existingIdx] = updated;
                    affected.push(projectRowWithTable(updated, returningFields, sqlToJs));
                    continue;
                  }
                  throw new Error(`Unique constraint violation on ${getTableName(table)}`);
                }

                rows.push(prepared);
                affected.push(projectRowWithTable(prepared, returningFields, sqlToJs));
              }

              return returningFields ? affected : affected;
            };

            const builder = {
              onConflictDoNothing(opts?: { target?: unknown }) {
                conflictMode = 'nothing';
                conflictTarget = opts?.target;
                return builder;
              },
              onConflictDoUpdate(opts: { target: unknown; set: RowRecord }) {
                conflictMode = 'update';
                conflictTarget = opts.target;
                conflictSet = opts.set;
                return builder;
              },
              returning(fields?: Record<string, unknown>) {
                returningFields = fields || {};
                return builder;
              },
              then<TResult1 = RowRecord[], TResult2 = never>(
                onfulfilled?: ((value: RowRecord[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return executeInsert().then(onfulfilled, onrejected);
              },
              catch<TResult = never>(
                onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null
              ) {
                return executeInsert().catch(onrejected);
              },
              finally(onfinally?: (() => void) | null) {
                return executeInsert().finally(onfinally);
              },
            };

            return builder;
          },
        };
      },

      update(table: PgTable) {
        return {
          set(patch: RowRecord) {
            let whereExpr: SQL<unknown> | undefined;
            let returningFields: Record<string, unknown> | undefined;

            const executeUpdate = async () => {
              const rows = getRows(table);
              const { sqlToJs } = getColumnMap(table);
              const updatedRows: RowRecord[] = [];

              for (let i = 0; i < rows.length; i += 1) {
                if (!whereExpr || Boolean(evaluateSqlExpr(whereExpr, rows[i], sqlToJs))) {
                  const updated = applyPatchToRow(table, rows[i], patch);
                  rows[i] = updated;
                  updatedRows.push(projectRowWithTable(updated, returningFields, sqlToJs));
                }
              }

              return returningFields ? updatedRows : updatedRows;
            };

            const builder = {
              where(expr: SQL<unknown> | undefined) {
                whereExpr = expr;
                return builder;
              },
              returning(fields?: Record<string, unknown>) {
                returningFields = fields || {};
                return builder;
              },
              then<TResult1 = RowRecord[], TResult2 = never>(
                onfulfilled?: ((value: RowRecord[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return executeUpdate().then(onfulfilled, onrejected);
              },
              catch<TResult = never>(
                onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null
              ) {
                return executeUpdate().catch(onrejected);
              },
              finally(onfinally?: (() => void) | null) {
                return executeUpdate().finally(onfinally);
              },
            };

            return builder;
          },
        };
      },

      delete(table: PgTable) {
        let whereExpr: SQL<unknown> | undefined;
        let returningFields: Record<string, unknown> | undefined;

        const executeDelete = async () => {
          const rows = getRows(table);
          const { sqlToJs } = getColumnMap(table);
          const deletedRows: RowRecord[] = [];
          const keptRows: RowRecord[] = [];

          for (const row of rows) {
            if (!whereExpr || Boolean(evaluateSqlExpr(whereExpr, row, sqlToJs))) {
              deletedRows.push(projectRowWithTable(row, returningFields, sqlToJs));
            } else {
              keptRows.push(row);
            }
          }

          store.set(getTableName(table), keptRows);
          return returningFields ? deletedRows : deletedRows;
        };

        const builder = {
          where(expr: SQL<unknown> | undefined) {
            whereExpr = expr;
            return builder;
          },
          returning(fields?: Record<string, unknown>) {
            returningFields = fields || {};
            return builder;
          },
          then<TResult1 = RowRecord[], TResult2 = never>(
            onfulfilled?: ((value: RowRecord[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
          ) {
            return executeDelete().then(onfulfilled, onrejected);
          },
          catch<TResult = never>(
            onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null
          ) {
            return executeDelete().catch(onrejected);
          },
          finally(onfinally?: (() => void) | null) {
            return executeDelete().finally(onfinally);
          },
        };

        return builder;
      },
    };
  }

  const rootExecutor = makeExecutor();

  return {
    ...rootExecutor,
    async transaction<T>(fn: (tx: ReturnType<typeof makeExecutor>) => Promise<T>): Promise<T> {
      const run = async (): Promise<T> => {
        const snapshot = new Map<string, RowRecord[]>();
        for (const [k, list] of store.entries()) {
          snapshot.set(k, list.map(cloneRow));
        }
        try {
          return await fn(makeExecutor());
        } catch (err) {
          store.clear();
          for (const [k, list] of snapshot.entries()) {
            store.set(k, list);
          }
          throw err;
        }
      };

      const nextPromise = txQueue.then(run, run);
      txQueue = nextPromise.catch(() => {});
      return nextPromise;
    },
  };
}

export { projectRow };
