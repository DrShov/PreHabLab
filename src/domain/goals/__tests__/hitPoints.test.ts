import {
  calculateDailyHitPoints,
  calculateMetricHitPoints,
  type DailyGoals,
  type DailyGoalProgress,
  type MetricHitPoints,
} from '../hitPoints';

/**
 * Jest/jest-expo test adapter without a compile-time dependency on Jest types.
 * package.json currently has no test runner; install a jest-expo version matching
 * the Expo SDK before executing this file through Jest.
 */
type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly it: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

const goals: DailyGoals = {
  stepsGoal: 100,
  proteinGoalG: 50,
  motivationEventsGoal: 2,
};

describe('calculateMetricHitPoints', () => {
  it('awards 0, 1 and 1.5 only for values below, equal to and above a goal', () => {
    expect(calculateMetricHitPoints(99, 100)).toEqual({ ok: true, hitPoints: 0 });
    expect(calculateMetricHitPoints(100, 100)).toEqual({ ok: true, hitPoints: 1 });
    expect(calculateMetricHitPoints(101, 100)).toEqual({ ok: true, hitPoints: 1.5 });
  });

  it('does not scale overachievement beyond 1.5 HP', () => {
    expect(calculateMetricHitPoints(1000000, 1)).toEqual({
      ok: true,
      hitPoints: 1.5,
    });
  });

  it('rejects negative, non-finite and non-positive inputs explicitly', () => {
    expect(calculateMetricHitPoints(-1, 1)).toEqual({
      ok: false,
      reason: 'INVALID_ACTUAL',
    });
    expect(calculateMetricHitPoints(Number.NaN, 1)).toEqual({
      ok: false,
      reason: 'INVALID_ACTUAL',
    });
    expect(calculateMetricHitPoints(Number.POSITIVE_INFINITY, 1)).toEqual({
      ok: false,
      reason: 'INVALID_ACTUAL',
    });
    expect(calculateMetricHitPoints(1, 0)).toEqual({
      ok: false,
      reason: 'INVALID_GOAL',
    });
    expect(calculateMetricHitPoints(1, -1)).toEqual({
      ok: false,
      reason: 'INVALID_GOAL',
    });
    expect(calculateMetricHitPoints(1, Number.NaN)).toEqual({
      ok: false,
      reason: 'INVALID_GOAL',
    });
  });
});

describe('calculateDailyHitPoints', () => {
  const actualByContribution: Readonly<Record<MetricHitPoints, number>> = {
    0: 0,
    1: 1,
    1.5: 2,
  };

  const makeProgress = (
    stepsHp: MetricHitPoints,
    proteinHp: MetricHitPoints,
    motivationHp: MetricHitPoints,
  ): DailyGoalProgress => ({
    totalSteps: actualByContribution[stepsHp] * goals.stepsGoal,
    proteinGrams: actualByContribution[proteinHp] * goals.proteinGoalG,
    motivationEventsCount:
      actualByContribution[motivationHp] * goals.motivationEventsGoal,
  });

  const contributions: readonly MetricHitPoints[] = [0, 1, 1.5];

  for (const stepsHp of contributions) {
    for (const proteinHp of contributions) {
      for (const motivationHp of contributions) {
        it(`calculates the ${stepsHp}/${proteinHp}/${motivationHp} combination`, () => {
          const result = calculateDailyHitPoints(
            makeProgress(stepsHp, proteinHp, motivationHp),
            goals,
          );

          expect(result).toEqual({
            ok: true,
            contributions: { stepsHp, proteinHp, motivationHp },
            dailyHitPoints: stepsHp + proteinHp + motivationHp,
          });
        });
      }
    }
  }

  it('returns the maximum only when all three goals are exceeded', () => {
    const result = calculateDailyHitPoints(
      makeProgress(1.5, 1.5, 1.5),
      goals,
    );

    expect(result).toEqual({
      ok: true,
      contributions: { stepsHp: 1.5, proteinHp: 1.5, motivationHp: 1.5 },
      dailyHitPoints: 4.5,
    });
  });

  it('attributes invalid actual values to the relevant metric', () => {
    expect(
      calculateDailyHitPoints(
        { totalSteps: -1, proteinGrams: 50, motivationEventsCount: 2 },
        goals,
      ),
    ).toEqual({ ok: false, metric: 'STEPS', reason: 'INVALID_ACTUAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: Number.NaN, motivationEventsCount: 2 },
        goals,
      ),
    ).toEqual({ ok: false, metric: 'PROTEIN', reason: 'INVALID_ACTUAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: -1 },
        goals,
      ),
    ).toEqual({ ok: false, metric: 'MOTIVATION', reason: 'INVALID_ACTUAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100.5, proteinGrams: 50, motivationEventsCount: 2 },
        goals,
      ),
    ).toEqual({ ok: false, metric: 'STEPS', reason: 'INVALID_ACTUAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2.5 },
        goals,
      ),
    ).toEqual({ ok: false, metric: 'MOTIVATION', reason: 'INVALID_ACTUAL' });
  });

  it('attributes invalid non-positive goals to the relevant metric', () => {
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2 },
        { ...goals, stepsGoal: 0 },
      ),
    ).toEqual({ ok: false, metric: 'STEPS', reason: 'INVALID_GOAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2 },
        { ...goals, proteinGoalG: -1 },
      ),
    ).toEqual({ ok: false, metric: 'PROTEIN', reason: 'INVALID_GOAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2 },
        { ...goals, motivationEventsGoal: Number.POSITIVE_INFINITY },
      ),
    ).toEqual({ ok: false, metric: 'MOTIVATION', reason: 'INVALID_GOAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2 },
        { ...goals, stepsGoal: 100.5 },
      ),
    ).toEqual({ ok: false, metric: 'STEPS', reason: 'INVALID_GOAL' });
    expect(
      calculateDailyHitPoints(
        { totalSteps: 100, proteinGrams: 50, motivationEventsCount: 2 },
        { ...goals, motivationEventsGoal: 2.5 },
      ),
    ).toEqual({ ok: false, metric: 'MOTIVATION', reason: 'INVALID_GOAL' });
  });
});
