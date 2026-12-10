import { VIP_LEVELS } from '../src/shared/financeTypes.ts';

export interface WinGoRoundSelections {
  hasBig?: boolean;
  hasSmall?: boolean;
  numbers?: number[];
  colors?: string[];
}

export interface SettledBetInput {
  gameType: 'crash' | 'wingo' | 'other';
  betAmount: number;
  /**
   * For multiplier/crash games:
   * - 0 means round lost
   * - e.g. 1.1 means cashed out at 1.1x (received 1.1 * betAmount)
   * - >= 2.0 means cashed out at 2x or higher
   */
  cashoutMultiplier?: number;
  /**
   * For WinGo games: selections placed by the same user in the same round.
   */
  wingoSelections?: WinGoRoundSelections;
}

export interface TurnoverEvaluation {
  validTurnover: number;
  validVipExp: number;
  excluded: boolean;
  reason: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Authoritative server-side turnover & VIP EXP calculator:
 *
 * 1. WinGo Anti-Hedging Rule:
 *    If the player bet BOTH Big and Small in the same round, OR bet on more than
 *    2 numbers (> 2), OR bet on more than 1 color (> 1) in the same round:
 *    -> DO NOT reduce required bet for withdrawal AND DO NOT award VIP EXP (0 / 0).
 *
 * 2. Crash / Multiplier Cashout Rule:
 *    - If cashed out between 1.0x and < 2.0x (e.g., bet ₹100, cashout 1.1x -> ₹110):
 *      Only the net multiplier gain above 1x counts: betAmount * (cashoutMultiplier - 1).
 *      Example: ₹100 at 1.1x -> ₹10 reduced from required bet (0.1x of bet).
 *    - If cashed out at >= 2.0x (e.g., bet ₹10, cashout 2x or higher):
 *      Full 1x bet amount is reduced from required bet (₹10 reduced).
 *    - If bet is lost (cashoutMultiplier === 0) on a non-hedged round:
 *      Full 1x bet amount counts as valid turnover.
 *
 * 3. VIP EXP Rule:
 *    1 EXP = ₹1 valid bet (floored integer EXP), 0 if WinGo hedged.
 */
export function evaluateSettledBet(input: SettledBetInput): TurnoverEvaluation {
  const amount = Number(input.betAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      validTurnover: 0,
      validVipExp: 0,
      excluded: true,
      reason: 'INVALID_AMOUNT',
    };
  }

  // Rule A: WinGo anti-hedging guard
  if (input.gameType === 'wingo' && input.wingoSelections) {
    const sel = input.wingoSelections;
    const uniqueNumbers = new Set(sel.numbers || []);
    const uniqueColors = new Set((sel.colors || []).map((c) => c.toLowerCase()));

    if (sel.hasBig && sel.hasSmall) {
      return {
        validTurnover: 0,
        validVipExp: 0,
        excluded: true,
        reason: 'WINGO_HEDGED_BIG_SMALL',
      };
    }

    if (uniqueNumbers.size > 2) {
      return {
        validTurnover: 0,
        validVipExp: 0,
        excluded: true,
        reason: 'WINGO_EXCEEDED_TWO_NUMBERS',
      };
    }

    if (uniqueColors.size > 1) {
      return {
        validTurnover: 0,
        validVipExp: 0,
        excluded: true,
        reason: 'WINGO_EXCEEDED_ONE_COLOR',
      };
    }
  }

  // Rule B: Multiplier cashout rule
  if (
    typeof input.cashoutMultiplier === 'number' &&
    Number.isFinite(input.cashoutMultiplier) &&
    input.cashoutMultiplier > 0
  ) {
    if (input.cashoutMultiplier < 2) {
      const effectiveMultiplier = Math.max(0, input.cashoutMultiplier - 1);
      const validTurnover = round2(amount * effectiveMultiplier);
      return {
        validTurnover,
        validVipExp: Math.floor(validTurnover),
        excluded: false,
        reason: 'LOW_MULTIPLIER_PROFIT_ONLY',
      };
    }

    const validTurnover = round2(amount);
    return {
      validTurnover,
      validVipExp: Math.floor(validTurnover),
      excluded: false,
      reason: 'FULL_TURNOVER_2X_OR_MORE',
    };
  }

  // Standard settled non-hedged bet (including loss at 0x)
  const validTurnover = round2(amount);
  return {
    validTurnover,
    validVipExp: Math.floor(validTurnover),
    excluded: false,
    reason: 'FULL_VALID_BET',
  };
}

/**
 * Evaluates VIP promotion following the "Upgrade order" rule:
 * - Can promote by at most 1 level per calendar day (no leapfrogging).
 */
export function evaluateVipPromotion(params: {
  currentLevel: number;
  totalExp: number;
  lastPromotionDate: string | null;
  todayDateKey: string;
}): { nextLevel: number; promoted: boolean; newPromotionDate: string | null } {
  const { currentLevel, totalExp, lastPromotionDate, todayDateKey } = params;
  if (currentLevel >= 10) {
    return { nextLevel: 10, promoted: false, newPromotionDate: lastPromotionDate };
  }

  // Max 1 level per day
  if (lastPromotionDate === todayDateKey) {
    return { nextLevel: currentLevel, promoted: false, newPromotionDate: lastPromotionDate };
  }

  const nextTier = VIP_LEVELS.find((v) => v.level === currentLevel + 1);
  if (nextTier && totalExp >= nextTier.requiredExp) {
    return {
      nextLevel: nextTier.level,
      promoted: true,
      newPromotionDate: todayDateKey,
    };
  }

  return { nextLevel: currentLevel, promoted: false, newPromotionDate: lastPromotionDate };
}

/**
 * Evaluates 30-day VIP level maintenance & downgrade rule:
 * If more than 30 days elapsed since last level change without meeting
 * maintenance EXP, deducts level maintenance EXP and adjusts level.
 */
export function evaluateVipMaintenance(params: {
  currentLevel: number;
  totalExp: number;
  maintenanceExpEarned: number;
  lastLevelChangeIso: string | null;
  now?: Date;
}): {
  adjustedLevel: number;
  adjustedExp: number;
  downgraded: boolean;
  resetCycle: boolean;
} {
  const now = params.now || new Date();
  if (params.currentLevel <= 0 || !params.lastLevelChangeIso) {
    return {
      adjustedLevel: params.currentLevel,
      adjustedExp: params.totalExp,
      downgraded: false,
      resetCycle: false,
    };
  }

  const lastChangeMs = Date.parse(params.lastLevelChangeIso);
  if (!Number.isFinite(lastChangeMs)) {
    return {
      adjustedLevel: params.currentLevel,
      adjustedExp: params.totalExp,
      downgraded: false,
      resetCycle: false,
    };
  }

  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  if (now.getTime() - lastChangeMs < thirtyDaysMs) {
    return {
      adjustedLevel: params.currentLevel,
      adjustedExp: params.totalExp,
      downgraded: false,
      resetCycle: false,
    };
  }

  const tier = VIP_LEVELS.find((v) => v.level === params.currentLevel);
  if (!tier) {
    return {
      adjustedLevel: params.currentLevel,
      adjustedExp: params.totalExp,
      downgraded: false,
      resetCycle: false,
    };
  }

  if (params.maintenanceExpEarned >= tier.maintenanceExp) {
    return {
      adjustedLevel: params.currentLevel,
      adjustedExp: params.totalExp,
      downgraded: false,
      resetCycle: true,
    };
  }

  const deductedExp = Math.max(0, params.totalExp - tier.maintenanceExp);
  let downgradedLevel = 0;
  for (const lvl of VIP_LEVELS) {
    if (deductedExp >= lvl.requiredExp) {
      downgradedLevel = lvl.level;
    }
  }
  downgradedLevel = Math.min(downgradedLevel, Math.max(0, params.currentLevel - 1));

  return {
    adjustedLevel: downgradedLevel,
    adjustedExp: deductedExp,
    downgraded: downgradedLevel < params.currentLevel,
    resetCycle: true,
  };
}
