import crypto from 'node:crypto';

export const CRASH_RTP = 0.97;
export const CRASH_HOUSE_EDGE = Number((1 - CRASH_RTP).toFixed(4)); // 0.03
export const CRASH_MAX_MULTIPLIER = 1000;
export const TWO_POW_52 = 0x10000000000000; // 2^52 = 4503599627370496 (13 hex chars)

const BASE62_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export interface ProvablyFairPlayerSeed {
  maskedUser: string;
  avatarIndex: number;
  seed: string;
}

export interface ProvablyFairCrashRound {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  playerSeeds: ProvablyFairPlayerSeed[];
  nonce: string;
  combinedInput: string;
  combinedHash: string; // 128-char lowercase SHA-512 hex
  hex13: string; // First 13 hex chars of SHA-512 (52 bits)
  decimal: number; // parseInt(hex13, 16)
  u: number; // decimal / 2^52 in [0, 1)
  rawCrashPoint: number;
  crashPoint: number;
  rtp: number;
  houseEdge: number;
  maxMultiplier: number;
}

export interface ProvablyFairVerificationResult {
  valid: boolean;
  hashMatches: boolean;
  multiplierMatches: boolean;
  computedServerSeedHash: string;
  combinedHash: string;
  hex13: string;
  decimal: number;
  u: number;
  rawCrashPoint: number;
  crashPoint: number;
  rtp: number;
  maxMultiplier: number;
}

/**
 * Generates a cryptographically secure base62 alphanumeric seed using Node CSPRNG.
 */
export function generateBase62Seed(length: number): string {
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) {
    out.push(BASE62_ALPHABET[crypto.randomInt(0, BASE62_ALPHABET.length)]);
  }
  return out.join('');
}

/**
 * Generates a 40-character alphanumeric server seed (Spribe format).
 */
export function generateServerSeed(): string {
  return generateBase62Seed(40);
}

/**
 * Generates a 20-character alphanumeric player client seed (Spribe format).
 */
export function generatePlayerSeed(): string {
  return generateBase62Seed(20);
}

/**
 * Computes lowercase SHA-256 hex digest of a UTF-8 string (for pre-round serverSeed commitment).
 */
export function sha256HexString(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Computes lowercase SHA-512 hex digest of a UTF-8 string (128 hex chars).
 */
export function sha512HexString(input: string): string {
  return crypto.createHash('sha512').update(input, 'utf8').digest('hex');
}

/**
 * Builds default 3 player seed entries when players aren't explicitly provided.
 */
export function generateDefaultPlayerSeeds(
  players?: Array<{ maskedUser: string; avatarIndex: number; seed?: string }>
): ProvablyFairPlayerSeed[] {
  const result: ProvablyFairPlayerSeed[] = [];
  for (let i = 0; i < 3; i += 1) {
    const p = players?.[i];
    const firstDigit = crypto.randomInt(1, 10);
    const lastDigit = crypto.randomInt(0, 10);
    result.push({
      maskedUser: p?.maskedUser || `${firstDigit}***${lastDigit}`,
      avatarIndex: typeof p?.avatarIndex === 'number' ? Math.abs(p.avatarIndex) % 8 : i % 8,
      seed: p?.seed && p.seed.length >= 8 ? p.seed : generatePlayerSeed(),
    });
  }
  return result;
}

/**
 * Continuous crash multiplier from uniform U in [0, 1):
 *   rawC = max(1, RTP / (1 - U))
 *   C = min(rawC, MAX_MULTIPLIER), rounded to 2 decimals.
 */
export function computeCrashMultiplierFromU(
  u: number,
  rtp: number = CRASH_RTP,
  maxMultiplier: number = CRASH_MAX_MULTIPLIER
): { rawCrashPoint: number; crashPoint: number } {
  const safeU = Number.isFinite(u) ? Math.min(Math.max(u, 0), 1 - 1 / TWO_POW_52) : 0;
  const safeRtp = Number.isFinite(rtp) && rtp > 0 && rtp < 1 ? rtp : CRASH_RTP;
  const safeMax = Number.isFinite(maxMultiplier) && maxMultiplier >= 1 ? maxMultiplier : CRASH_MAX_MULTIPLIER;

  const raw = Math.max(1, safeRtp / (1 - safeU));
  const capped = Math.min(raw, safeMax);
  const rounded = Math.round(capped * 100) / 100;
  return {
    rawCrashPoint: raw,
    crashPoint: Math.max(1.0, Math.min(safeMax, rounded)),
  };
}

/**
 * Theoretical survival probability P(C >= x) = RTP / x for x > 1.
 */
export function crashProbabilityAtLeast(x: number, rtp: number = CRASH_RTP): number {
  if (!Number.isFinite(x) || x <= 1) return 1;
  return Math.min(1, Math.max(0, rtp / x));
}

/**
 * Expected value for a fixed cashout target m > 1: EV(m) = m * P(C >= m) = RTP.
 */
export function expectedValueForCashout(m: number, rtp: number = CRASH_RTP): number {
  if (!Number.isFinite(m) || m <= 1) return 1;
  return m * crashProbabilityAtLeast(m, rtp);
}

/**
 * Generates a full Spribe-format SHA-512 provably fair crash round:
 *   1. serverSeed = 40-char CSPRNG base62 string
 *   2. playerSeeds = 3 players with 20-char CSPRNG base62 seeds
 *   3. combinedInput = serverSeed + p1.seed + p2.seed + p3.seed
 *   4. combinedHash = SHA512(combinedInput)
 *   5. hex13 = combinedHash.slice(0, 13) (52 bits)
 *   6. decimal = parseInt(hex13, 16)
 *   7. U = decimal / 2^52
 *   8. C = min(max(1, RTP / (1 - U)), maxMultiplier), rounded to 2 decimals
 */
export function generateProvablyFairRound(params: {
  serverSeed?: string;
  players?: Array<{ maskedUser: string; avatarIndex: number; seed?: string }>;
  nonce: string | number;
  rtp?: number;
  maxMultiplier?: number;
}): ProvablyFairCrashRound {
  const serverSeed =
    typeof params.serverSeed === 'string' && params.serverSeed.length > 0
      ? params.serverSeed
      : generateServerSeed();
  const playerSeeds = generateDefaultPlayerSeeds(params.players);
  const nonce = String(params.nonce);
  const rtp = typeof params.rtp === 'number' && params.rtp > 0 && params.rtp < 1 ? params.rtp : CRASH_RTP;
  const maxMultiplier =
    typeof params.maxMultiplier === 'number' && params.maxMultiplier >= 1
      ? params.maxMultiplier
      : CRASH_MAX_MULTIPLIER;

  const serverSeedHash = sha256HexString(serverSeed);
  const clientSeed = playerSeeds.map((p) => p.seed).join('');
  const combinedInput = `${serverSeed}${clientSeed}`;
  const combinedHash = sha512HexString(combinedInput);
  const hex13 = combinedHash.slice(0, 13);
  const decimal = Number.parseInt(hex13, 16);
  const u = decimal / TWO_POW_52;
  const { rawCrashPoint, crashPoint } = computeCrashMultiplierFromU(u, rtp, maxMultiplier);

  return {
    serverSeed,
    serverSeedHash,
    clientSeed,
    playerSeeds,
    nonce,
    combinedInput,
    combinedHash,
    hex13,
    decimal,
    u,
    rawCrashPoint,
    crashPoint,
    rtp,
    houseEdge: Number((1 - rtp).toFixed(4)),
    maxMultiplier,
  };
}

/**
 * Verifies a completed round from revealed serverSeed + 3 player seeds.
 */
export function verifyProvablyFairRound(params: {
  serverSeed: string;
  expectedServerSeedHash?: string;
  playerSeeds: ProvablyFairPlayerSeed[];
  nonce: string | number;
  expectedCrashPoint?: number;
  rtp?: number;
  maxMultiplier?: number;
}): ProvablyFairVerificationResult {
  const computed = generateProvablyFairRound({
    serverSeed: params.serverSeed,
    players: params.playerSeeds,
    nonce: params.nonce,
    rtp: params.rtp,
    maxMultiplier: params.maxMultiplier,
  });

  const hashMatches = params.expectedServerSeedHash
    ? computed.serverSeedHash.toLowerCase() === params.expectedServerSeedHash.trim().toLowerCase()
    : true;
  const multiplierMatches =
    params.expectedCrashPoint === undefined
      ? true
      : Math.abs(computed.crashPoint - params.expectedCrashPoint) < 0.001;

  return {
    valid: hashMatches && multiplierMatches,
    hashMatches,
    multiplierMatches,
    computedServerSeedHash: computed.serverSeedHash,
    combinedHash: computed.combinedHash,
    hex13: computed.hex13,
    decimal: computed.decimal,
    u: computed.u,
    rawCrashPoint: computed.rawCrashPoint,
    crashPoint: computed.crashPoint,
    rtp: computed.rtp,
    maxMultiplier: computed.maxMultiplier,
  };
}
