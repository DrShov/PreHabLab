/** A single goal can only contribute one of the three product-defined values. */
export type MetricHitPoints = 0 | 1 | 1.5;

/** The sum of exactly three metric contributions. */
export type DailyHitPoints = 0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 | 4.5;

export type GoalMetric = 'STEPS' | 'PROTEIN' | 'MOTIVATION';

export interface DailyGoals {
  readonly stepsGoal: number;
  readonly proteinGoalG: number;
  readonly motivationEventsGoal: number;
}

export interface DailyGoalProgress {
  readonly totalSteps: number;
  readonly proteinGrams: number;
  readonly motivationEventsCount: number;
}

export interface DailyHitPointContributions {
  readonly stepsHp: MetricHitPoints;
  readonly proteinHp: MetricHitPoints;
  readonly motivationHp: MetricHitPoints;
}

export type MetricHitPointsCalculation =
  | {
      readonly ok: true;
      readonly hitPoints: MetricHitPoints;
    }
  | {
      readonly ok: false;
      readonly reason: 'INVALID_ACTUAL' | 'INVALID_GOAL';
    };

export type DailyHitPointsCalculation =
  | {
      readonly ok: true;
      readonly contributions: DailyHitPointContributions;
      readonly dailyHitPoints: DailyHitPoints;
    }
  | {
      readonly ok: false;
      readonly metric: GoalMetric;
      readonly reason: 'INVALID_ACTUAL' | 'INVALID_GOAL';
    };

function isValidActual(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function isValidGoal(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isValidCount(value: number): boolean {
  return isValidActual(value) && Number.isInteger(value);
}

function isValidPositiveCount(value: number): boolean {
  return isValidGoal(value) && Number.isInteger(value);
}

/**
 * Calculates HP for one metric without partial credit or scaling for overachievement.
 * Invalid values return an explicit failure so callers cannot silently award points.
 */
export function calculateMetricHitPoints(
  actual: number,
  goal: number,
): MetricHitPointsCalculation {
  if (!isValidActual(actual)) {
    return { ok: false, reason: 'INVALID_ACTUAL' };
  }

  if (!isValidGoal(goal)) {
    return { ok: false, reason: 'INVALID_GOAL' };
  }

  if (actual < goal) {
    return { ok: true, hitPoints: 0 };
  }

  return { ok: true, hitPoints: actual === goal ? 1 : 1.5 };
}

/**
 * Calculates the three independent daily contributions and their bounded aggregate.
 * The equality comparison intentionally remains exact, as defined by the HP rules.
 */
export function calculateDailyHitPoints(
  progress: Readonly<DailyGoalProgress>,
  goals: Readonly<DailyGoals>,
): DailyHitPointsCalculation {
  const stepsResult = calculateMetricHitPoints(
    progress.totalSteps,
    goals.stepsGoal,
  );
  if (!stepsResult.ok) {
    return {
      ok: false,
      metric: 'STEPS',
      reason: stepsResult.reason,
    };
  }
  if (!isValidCount(progress.totalSteps)) {
    return { ok: false, metric: 'STEPS', reason: 'INVALID_ACTUAL' };
  }
  if (!isValidPositiveCount(goals.stepsGoal)) {
    return { ok: false, metric: 'STEPS', reason: 'INVALID_GOAL' };
  }

  const proteinResult = calculateMetricHitPoints(
    progress.proteinGrams,
    goals.proteinGoalG,
  );
  if (!proteinResult.ok) {
    return {
      ok: false,
      metric: 'PROTEIN',
      reason: proteinResult.reason,
    };
  }

  const motivationResult = calculateMetricHitPoints(
    progress.motivationEventsCount,
    goals.motivationEventsGoal,
  );
  if (!motivationResult.ok) {
    return {
      ok: false,
      metric: 'MOTIVATION',
      reason: motivationResult.reason,
    };
  }
  if (!isValidCount(progress.motivationEventsCount)) {
    return { ok: false, metric: 'MOTIVATION', reason: 'INVALID_ACTUAL' };
  }
  if (!isValidPositiveCount(goals.motivationEventsGoal)) {
    return { ok: false, metric: 'MOTIVATION', reason: 'INVALID_GOAL' };
  }

  const contributions: DailyHitPointContributions = {
    stepsHp: stepsResult.hitPoints,
    proteinHp: proteinResult.hitPoints,
    motivationHp: motivationResult.hitPoints,
  };
  const dailyHitPoints =
    contributions.stepsHp + contributions.proteinHp + contributions.motivationHp;

  return {
    ok: true,
    contributions,
    dailyHitPoints: dailyHitPoints as DailyHitPoints,
  };
}
