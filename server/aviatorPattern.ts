import crypto from 'node:crypto';

/**
 * Configured repeating crash multiplier sequence for Aviator Game 1 ('main' channel).
 */
export const AVIATOR_GAME_1_PATTERN: readonly number[] = Object.freeze([
  1.24, 2.15, 1.08, 3.76, 1.52, 7.21, 1.11, 2.84, 1.67, 4.32,
  1.03, 5.18, 2.42, 1.89, 12.65, 1.31, 3.14, 1.06, 2.73, 8.42,
  1.48, 6.15, 2.09, 1.22, 15.84, 3.61, 1.77, 4.95, 1.02, 2.31,
  9.18, 1.56, 3.28, 1.14, 21.47, 2.65, 1.91, 5.72, 1.37, 4.16,
  1.05, 13.29, 2.18, 1.63, 7.84, 3.92, 1.26, 2.57, 18.63, 1.72,
  1.09, 6.48, 2.94, 1.43, 11.25, 3.17, 1.18, 5.36, 2.46, 1.81,
  24.91, 4.73, 1.12, 3.54, 8.19, 2.27, 1.68, 14.72, 1.39, 6.83,
  2.11, 1.94, 32.58, 3.86, 1.07, 4.61, 2.78, 10.34, 1.59, 19.86,
  2.36, 1.16, 5.94, 3.42, 1.73, 42.15, 7.63, 2.04, 1.28, 16.91,
  4.27, 1.84, 3.09, 28.74, 1.46, 2.62, 67.38,
]);

export interface AviatorPatternSequencer {
  readonly signature: string;
  readonly length: number;
  next(): number;
  getIndex(): number;
  getPreviousValues(count: number, beforeIndex?: number): number[];
}

export function getAviatorPatternSignature(pattern: readonly number[]): string {
  return crypto
    .createHash('sha256')
    .update(pattern.map((v) => v.toFixed(2)).join(','), 'utf8')
    .digest('hex')
    .slice(0, 16);
}

export function createAviatorPatternSequencer(
  pattern: readonly number[],
  startIndex = 0
): AviatorPatternSequencer {
  if (!Array.isArray(pattern) || pattern.length === 0) {
    throw new Error('Aviator pattern must contain at least one multiplier');
  }
  const normalized = pattern.map((v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1) {
      throw new Error(`Invalid aviator multiplier in pattern: ${String(v)}`);
    }
    return Math.round(n * 100) / 100;
  });

  const len = normalized.length;
  let cursor = ((Math.floor(startIndex) % len) + len) % len;
  const signature = getAviatorPatternSignature(normalized);

  return {
    signature,
    length: len,
    next(): number {
      const value = normalized[cursor];
      cursor = (cursor + 1) % len;
      return value;
    },
    getIndex(): number {
      return cursor;
    },
    getPreviousValues(count: number, beforeIndex = 0): number[] {
      const safeCount = Math.max(0, Math.floor(count));
      const base = ((Math.floor(beforeIndex) % len) + len) % len;
      const out: number[] = [];
      for (let i = 1; i <= safeCount; i += 1) {
        const idx = (((base - i) % len) + len) % len;
        out.push(normalized[idx]);
      }
      return out;
    },
  };
}
