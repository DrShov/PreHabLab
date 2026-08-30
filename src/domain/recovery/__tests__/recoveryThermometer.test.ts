import {
  calculateRecoveryAssessment,
  calculateRecoveryBaseline,
  isRecoveryMeasurementStale,
  LOW_RECOVERY_RECOMMENDATION,
  RECOVERY_MEDICAL_DISCLAIMER,
  RECOVERY_METRICS_MAX_AGE_MS,
  type RecoveryMeasurement,
} from '../recoveryThermometer';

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
    toBeUndefined(): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

const current: RecoveryMeasurement = {
  date: '2026-08-29',
  source: 'HEALTH_CONNECT',
  sourceKey: 'watch-a',
  hrvMetricType: 'RMSSD',
  hrvMs: 100,
  restingHeartRateBpm: 60,
  measuredAt: '2026-08-29T08:00:00.000Z',
};

const now = new Date('2026-08-29T12:00:00.000Z');

function dayBeforeCurrent(daysBefore: number): string {
  const date = new Date(Date.UTC(2026, 7, 29 - daysBefore));
  return date.toISOString().slice(0, 10);
}

function history(
  count: number,
  overrides: Partial<RecoveryMeasurement> = {},
): RecoveryMeasurement[] {
  return Array.from({ length: count }, (_, index) => ({
    ...current,
    date: dayBeforeCurrent(index + 1),
    measuredAt: `${dayBeforeCurrent(index + 1)}T08:00:00.000Z`,
    ...overrides,
  }));
}

describe('calculateRecoveryBaseline', () => {
  it('uses exactly seven valid preceding days and their medians', () => {
    const baselineHistory = history(7).map((measurement, index) => ({
      ...measurement,
      hrvMs: [70, 80, 90, 100, 110, 120, 130][index],
      restingHeartRateBpm: [54, 56, 58, 60, 62, 64, 66][index],
    }));

    expect(calculateRecoveryBaseline(current, baselineHistory)).toEqual({
      source: 'HEALTH_CONNECT',
      sourceKey: 'watch-a',
      hrvMetricType: 'RMSSD',
      sampleCount: 7,
      hrvMedianMs: 100,
      restingHeartRateMedianBpm: 60,
      windowStartDate: '2026-08-01',
      windowEndDate: '2026-08-28',
    });
  });

  it('calculates a conventional median for an even number of valid days', () => {
    const baselineHistory = history(8).map((measurement, index) => ({
      ...measurement,
      hrvMs: [10, 20, 30, 40, 50, 60, 70, 80][index],
      restingHeartRateBpm: [40, 45, 50, 55, 60, 65, 70, 75][index],
    }));
    const baseline = calculateRecoveryBaseline(current, baselineHistory);

    expect(baseline?.hrvMedianMs).toBe(45);
    expect(baseline?.restingHeartRateMedianBpm).toBe(57.5);
  });

  it('requires seven distinct prior calendar days rather than seven records', () => {
    const sameDayRecords = Array.from({ length: 7 }, (_, index) => ({
      ...current,
      date: '2026-08-28',
      measuredAt: `2026-08-28T0${index}:00:00.000Z`,
    }));

    expect(calculateRecoveryBaseline(current, sameDayRecords)).toBeUndefined();
  });

  it('excludes data outside the 28-day window and invalid historical records', () => {
    const tooOldHistory = history(7).map((measurement) => ({
      ...measurement,
      date: '2026-07-31',
      measuredAt: '2026-07-31T08:00:00.000Z',
    }));
    const invalidHistory = history(7, { hrvMs: 0 });

    expect(calculateRecoveryBaseline(current, tooOldHistory)).toBeUndefined();
    expect(calculateRecoveryBaseline(current, invalidHistory)).toBeUndefined();
  });

  it('does not mix sources, source keys, or SDNN and RMSSD baselines', () => {
    expect(
      calculateRecoveryBaseline(current, [
        ...history(6),
        ...history(1, { hrvMetricType: 'SDNN' }),
      ]),
    ).toBeUndefined();
    expect(
      calculateRecoveryBaseline(current, [
        ...history(6),
        ...history(1, { source: 'APPLE_HEALTH', sourceKey: 'watch-a' }),
      ]),
    ).toBeUndefined();
    expect(
      calculateRecoveryBaseline(current, [
        ...history(6),
        ...history(1, { sourceKey: 'watch-b' }),
      ]),
    ).toBeUndefined();
  });

  it('retains a matching source record when another source has a later record that day', () => {
    const matchingHistory = history(7);
    const sameDayDifferentSource = {
      ...matchingHistory[0],
      source: 'APPLE_HEALTH' as const,
      sourceKey: 'watch-b',
      hrvMetricType: 'SDNN' as const,
      measuredAt: '2026-08-28T23:00:00.000Z',
    };

    expect(
      calculateRecoveryBaseline(current, [
        ...matchingHistory,
        sameDayDifferentSource,
      ])?.sampleCount,
    ).toBe(7);
  });

  it('uses the latest same-identity aggregate when a day has duplicate records', () => {
    const matchingHistory = history(7);
    const newerSameIdentity = {
      ...matchingHistory[0],
      hrvMs: 200,
      restingHeartRateBpm: 40,
      measuredAt: '2026-08-28T23:00:00.000Z',
    };

    const baseline = calculateRecoveryBaseline(current, [
      ...matchingHistory,
      newerSameIdentity,
    ]);

    expect(baseline?.sampleCount).toBe(7);
    expect(baseline?.hrvMedianMs).toBe(100);
    expect(baseline?.restingHeartRateMedianBpm).toBe(60);
  });
});

describe('isRecoveryMeasurementStale', () => {
  it('marks a current metric stale at exactly 36 hours, but not before', () => {
    const measuredAt = new Date('2026-08-27T00:00:00.000Z');
    const exactlyAtExpiry = new Date(
      measuredAt.getTime() + RECOVERY_METRICS_MAX_AGE_MS,
    );
    const oneMillisecondBeforeExpiry = new Date(exactlyAtExpiry.getTime() - 1);

    expect(
      isRecoveryMeasurementStale(measuredAt.toISOString(), oneMillisecondBeforeExpiry),
    ).toBe(false);
    expect(isRecoveryMeasurementStale(measuredAt.toISOString(), exactlyAtExpiry)).toBe(
      true,
    );
    expect(isRecoveryMeasurementStale('not-a-timestamp', exactlyAtExpiry)).toBe(true);
  });
});

describe('calculateRecoveryAssessment', () => {
  it('returns missing current metrics without a score', () => {
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        historicalMetrics: history(7),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'MISSING_CURRENT_METRICS',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
  });

  it('returns missing current metrics for incomplete or timestamp-ambiguous aggregates', () => {
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current: { ...current, hrvMs: 0 },
        historicalMetrics: history(7),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'MISSING_CURRENT_METRICS',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current: { ...current, restingHeartRateBpm: 0 },
        historicalMetrics: history(7),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'MISSING_CURRENT_METRICS',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current: { ...current, measuredAt: '2026-08-29T08:00:00' },
        historicalMetrics: history(7),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'MISSING_CURRENT_METRICS',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
  });

  it('returns stale metrics without a numerical score even if a baseline exists', () => {
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current: { ...current, measuredAt: '2026-08-27T20:00:00.000Z' },
        historicalMetrics: history(7),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'STALE_METRICS',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
  });

  it('returns insufficient baseline if fewer than seven matching days exist', () => {
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current,
        historicalMetrics: history(6),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'INSUFFICIENT_BASELINE',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
  });

  it('reports a source change when prior valid history has no current identity match', () => {
    expect(
      calculateRecoveryAssessment({
        date: current.date,
        current,
        historicalMetrics: history(7, {
          source: 'APPLE_HEALTH',
          sourceKey: 'watch-previous',
          hrvMetricType: 'SDNN',
        }),
        now,
      }),
    ).toEqual({
      date: current.date,
      status: 'INSUFFICIENT_DATA',
      reason: 'SOURCE_CHANGED',
      medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    });
  });

  it('calculates GOOD at the inclusive score boundary', () => {
    const result = calculateRecoveryAssessment({
      date: current.date,
      current: { ...current, hrvMs: 89.5 },
      historicalMetrics: history(7),
      now,
    });

    expect(result.status).toBe('GOOD');
    if (result.status === 'INSUFFICIENT_DATA') {
      return;
    }

    expect(result.recoveryScore).toBe(70);
    expect(result.medicalDisclaimer).toBe(RECOVERY_MEDICAL_DISCLAIMER);
  });

  it('calculates MODERATE below 70 and includes HRV and RHR changes in the score', () => {
    const result = calculateRecoveryAssessment({
      date: current.date,
      current: { ...current, hrvMs: 90, restingHeartRateBpm: 66 },
      historicalMetrics: history(7),
      now,
    });

    expect(result.status).toBe('MODERATE');
    if (result.status === 'INSUFFICIENT_DATA') {
      return;
    }

    expect(result.recoveryScore).toBe(43);
  });

  it('calculates MODERATE at the inclusive score boundary', () => {
    const result = calculateRecoveryAssessment({
      date: current.date,
      current: { ...current, hrvMs: 79 },
      historicalMetrics: history(7),
      now,
    });

    expect(result.status).toBe('MODERATE');
    if (result.status === 'INSUFFICIENT_DATA') {
      return;
    }

    expect(result.recoveryScore).toBe(40);
  });

  it('calculates LOW at the inclusive upper boundary and returns the required text', () => {
    const result = calculateRecoveryAssessment({
      date: current.date,
      current: { ...current, hrvMs: 78.5 },
      historicalMetrics: history(7),
      now,
    });

    expect(result.status).toBe('LOW');
    if (result.status === 'INSUFFICIENT_DATA') {
      return;
    }

    expect(result.recoveryScore).toBe(39);
    expect(result.recommendation).toBe(LOW_RECOVERY_RECOMMENDATION);
  });

  it('clamps severe combined deterioration to a zero score', () => {
    const result = calculateRecoveryAssessment({
      date: current.date,
      current: { ...current, hrvMs: 65, restingHeartRateBpm: 90 },
      historicalMetrics: history(7),
      now,
    });

    expect(result.status).toBe('LOW');
    if (result.status === 'INSUFFICIENT_DATA') {
      return;
    }

    expect(result.recoveryScore).toBe(0);
  });
});
