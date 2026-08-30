export type HealthDataSource = 'APPLE_HEALTH' | 'HEALTH_CONNECT';

export type HrvMetricType = 'SDNN' | 'RMSSD';

export type RecoveryStatus = 'GOOD' | 'MODERATE' | 'LOW' | 'INSUFFICIENT_DATA';

export type RecoveryInsufficientDataReason =
  | 'MISSING_CURRENT_METRICS'
  | 'INSUFFICIENT_BASELINE'
  | 'STALE_METRICS'
  | 'SOURCE_CHANGED';

export const RECOVERY_MIN_BASELINE_DAYS = 7;
export const RECOVERY_BASELINE_WINDOW_DAYS = 28;
export const RECOVERY_METRICS_MAX_AGE_MS = 36 * 60 * 60 * 1000;
export const RECOVERY_MEDICAL_DISCLAIMER =
  'Индикатор носит информационный характер и не заменяет консультацию врача.';
export const LOW_RECOVERY_RECOMMENDATION =
  'Сегодня снизьте интенсивность физической нагрузки и уделите время отдыху.';

/** One daily HRV/RHR aggregate from a single health-data source. */
export interface RecoveryMeasurement {
  readonly date: string;
  readonly source: HealthDataSource;
  readonly sourceKey: string;
  readonly hrvMetricType: HrvMetricType;
  readonly hrvMs: number;
  readonly restingHeartRateBpm: number;
  readonly measuredAt: string;
}

export interface RecoveryBaseline {
  readonly source: HealthDataSource;
  readonly sourceKey: string;
  readonly hrvMetricType: HrvMetricType;
  readonly sampleCount: number;
  readonly hrvMedianMs: number;
  readonly restingHeartRateMedianBpm: number;
  readonly windowStartDate: string;
  readonly windowEndDate: string;
}

export interface RecoveryAssessmentInput {
  /** Local day in the user's profile time zone. */
  readonly date: string;
  readonly current?: RecoveryMeasurement;
  readonly historicalMetrics: readonly RecoveryMeasurement[];
  /** Injectable clock for deterministic offline calculation and tests. */
  readonly now?: Date;
}

export type RecoveryAssessment =
  | {
      readonly date: string;
      readonly status: 'GOOD' | 'MODERATE' | 'LOW';
      readonly recoveryScore: number;
      readonly measuredAt: string;
      readonly source: HealthDataSource;
      readonly sourceKey: string;
      readonly hrvMetricType: HrvMetricType;
      readonly baseline: RecoveryBaseline;
      readonly medicalDisclaimer: typeof RECOVERY_MEDICAL_DISCLAIMER;
      readonly recommendation?: typeof LOW_RECOVERY_RECOMMENDATION;
    }
  | {
      readonly date: string;
      readonly status: 'INSUFFICIENT_DATA';
      readonly reason: RecoveryInsufficientDataReason;
      readonly medicalDisclaimer: typeof RECOVERY_MEDICAL_DISCLAIMER;
    };

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function parseTimestamp(value: string): number | undefined {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  ) {
    return undefined;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : timestamp;
}

function isHealthDataSource(value: unknown): value is HealthDataSource {
  return value === 'APPLE_HEALTH' || value === 'HEALTH_CONNECT';
}

function isHrvMetricType(value: unknown): value is HrvMetricType {
  return value === 'SDNN' || value === 'RMSSD';
}

/** Returns true only for a complete, positive daily aggregate. */
export function isValidRecoveryMeasurement(
  measurement: RecoveryMeasurement | undefined,
): measurement is RecoveryMeasurement {
  return Boolean(
    measurement &&
      isValidDateKey(measurement.date) &&
      isHealthDataSource(measurement.source) &&
      typeof measurement.sourceKey === 'string' &&
      measurement.sourceKey.trim().length > 0 &&
      isHrvMetricType(measurement.hrvMetricType) &&
      Number.isFinite(measurement.hrvMs) &&
      measurement.hrvMs > 0 &&
      Number.isFinite(measurement.restingHeartRateBpm) &&
      measurement.restingHeartRateBpm > 0 &&
      parseTimestamp(measurement.measuredAt) !== undefined,
  );
}

/** A current aggregate is stale at and after exactly 36 elapsed hours. */
export function isRecoveryMeasurementStale(
  measuredAt: string,
  now = new Date(),
): boolean {
  const measuredAtTimestamp = parseTimestamp(measuredAt);
  const nowTimestamp = now.getTime();

  return (
    measuredAtTimestamp === undefined ||
    Number.isNaN(nowTimestamp) ||
    nowTimestamp - measuredAtTimestamp >= RECOVERY_METRICS_MAX_AGE_MS
  );
}

function hasSameIdentity(
  left: RecoveryMeasurement,
  right: RecoveryMeasurement,
): boolean {
  return (
    left.source === right.source &&
    left.sourceKey === right.sourceKey &&
    left.hrvMetricType === right.hrvMetricType
  );
}

function getValidPrecedingMeasurements(
  current: RecoveryMeasurement,
  historicalMetrics: readonly RecoveryMeasurement[],
): RecoveryMeasurement[] {
  const windowStartDate = addDays(current.date, -RECOVERY_BASELINE_WINDOW_DAYS);
  const currentMeasuredAt = parseTimestamp(current.measuredAt);
  const precedingMetrics: RecoveryMeasurement[] = [];

  for (const metric of historicalMetrics) {
    if (!isValidRecoveryMeasurement(metric)) {
      continue;
    }

    const measuredAt = parseTimestamp(metric.measuredAt);
    if (
      measuredAt === undefined ||
      currentMeasuredAt === undefined ||
      measuredAt >= currentMeasuredAt ||
      metric.date < windowStartDate ||
      metric.date >= current.date
    ) {
      continue;
    }

    precedingMetrics.push(metric);
  }

  return precedingMetrics;
}

function getLatestMeasurementByDate(
  measurements: readonly RecoveryMeasurement[],
): RecoveryMeasurement[] {
  const latestByDate = new Map<string, RecoveryMeasurement>();

  for (const measurement of measurements) {
    const existing = latestByDate.get(measurement.date);
    const measurementTimestamp = parseTimestamp(measurement.measuredAt) ?? 0;
    if (
      !existing ||
      (parseTimestamp(existing.measuredAt) ?? 0) < measurementTimestamp
    ) {
      latestByDate.set(measurement.date, measurement);
    }
  }

  return [...latestByDate.values()];
}

function getMatchingValidPrecedingMeasurements(
  current: RecoveryMeasurement,
  historicalMetrics: readonly RecoveryMeasurement[],
): RecoveryMeasurement[] {
  return getLatestMeasurementByDate(
    getValidPrecedingMeasurements(current, historicalMetrics).filter((metric) =>
      hasSameIdentity(metric, current),
    ),
  );
}

function calculateMedian(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middleIndex = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middleIndex - 1] + sorted[middleIndex]) / 2
    : sorted[middleIndex];
}

/**
 * Builds a personal baseline from at least seven prior calendar days in the
 * 28-day window. SDNN/RMSSD and different source/sourceKey pairs are isolated.
 */
export function calculateRecoveryBaseline(
  current: RecoveryMeasurement,
  historicalMetrics: readonly RecoveryMeasurement[],
): RecoveryBaseline | undefined {
  if (!isValidRecoveryMeasurement(current)) {
    return undefined;
  }

  const matchingMetrics = getMatchingValidPrecedingMeasurements(
    current,
    historicalMetrics,
  );

  if (matchingMetrics.length < RECOVERY_MIN_BASELINE_DAYS) {
    return undefined;
  }

  return {
    source: current.source,
    sourceKey: current.sourceKey,
    hrvMetricType: current.hrvMetricType,
    sampleCount: matchingMetrics.length,
    hrvMedianMs: calculateMedian(matchingMetrics.map((metric) => metric.hrvMs)),
    restingHeartRateMedianBpm: calculateMedian(
      matchingMetrics.map((metric) => metric.restingHeartRateBpm),
    ),
    windowStartDate: addDays(current.date, -RECOVERY_BASELINE_WINDOW_DAYS),
    windowEndDate: addDays(current.date, -1),
  };
}

function createInsufficientAssessment(
  date: string,
  reason: RecoveryInsufficientDataReason,
): RecoveryAssessment {
  return {
    date,
    status: 'INSUFFICIENT_DATA',
    reason,
    medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

/**
 * Calculates the non-diagnostic recovery thermometer entirely from local data.
 * Insufficient and stale inputs intentionally have no numerical score.
 */
export function calculateRecoveryAssessment(
  input: Readonly<RecoveryAssessmentInput>,
): RecoveryAssessment {
  const { current, date, historicalMetrics, now = new Date() } = input;

  if (
    !isValidDateKey(date) ||
    !isValidRecoveryMeasurement(current) ||
    current.date !== date
  ) {
    return createInsufficientAssessment(date, 'MISSING_CURRENT_METRICS');
  }

  if (isRecoveryMeasurementStale(current.measuredAt, now)) {
    return createInsufficientAssessment(date, 'STALE_METRICS');
  }

  const precedingMetrics = getValidPrecedingMeasurements(current, historicalMetrics);
  const baseline = calculateRecoveryBaseline(current, historicalMetrics);
  if (!baseline) {
    const matchingMetricCount = getMatchingValidPrecedingMeasurements(
      current,
      historicalMetrics,
    ).length;
    const hasOnlyDifferentIdentityHistory =
      matchingMetricCount === 0 && precedingMetrics.length > 0;

    return createInsufficientAssessment(
      date,
      hasOnlyDifferentIdentityHistory ? 'SOURCE_CHANGED' : 'INSUFFICIENT_BASELINE',
    );
  }

  const hrvDrop = Math.max(0, (baseline.hrvMedianMs - current.hrvMs) / baseline.hrvMedianMs);
  const restingHeartRateRise = Math.max(
    0,
    (current.restingHeartRateBpm - baseline.restingHeartRateMedianBpm) /
      baseline.restingHeartRateMedianBpm,
  );
  const recoveryScore = Math.round(
    clamp(100 * (1 - (hrvDrop + restingHeartRateRise) / 0.35), 0, 100),
  );
  const status: Exclude<RecoveryStatus, 'INSUFFICIENT_DATA'> =
    recoveryScore >= 70 ? 'GOOD' : recoveryScore >= 40 ? 'MODERATE' : 'LOW';

  return {
    date,
    status,
    recoveryScore,
    measuredAt: current.measuredAt,
    source: current.source,
    sourceKey: current.sourceKey,
    hrvMetricType: current.hrvMetricType,
    baseline,
    medicalDisclaimer: RECOVERY_MEDICAL_DISCLAIMER,
    ...(status === 'LOW' ? { recommendation: LOW_RECOVERY_RECOMMENDATION } : {}),
  };
}
