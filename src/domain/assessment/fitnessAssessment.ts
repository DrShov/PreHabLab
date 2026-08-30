export type FitnessLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type StepRecommendationSource = 'DASI' | 'SIX_MINUTE_WALK';

export const FITNESS_ASSESSMENT_DISCLAIMER =
  'Результат носит информационный характер и не является допуском к физической нагрузке.';

export interface StepRecommendation {
  readonly fitnessLevel: FitnessLevel;
  readonly recommendedDailySteps: 3500 | 5000 | 7500;
  readonly source: StepRecommendationSource;
  readonly medicalDisclaimer: typeof FITNESS_ASSESSMENT_DISCLAIMER;
}

export interface DasiAssessment extends StepRecommendation {
  readonly dasiScore: number;
  readonly vo2PeakMlKgMin: number;
  readonly mets: number;
  readonly source: 'DASI';
}

export interface SixMinuteWalkAssessment extends StepRecommendation {
  readonly walkDistanceM: number;
  readonly source: 'SIX_MINUTE_WALK';
}

export type DasiCalculation =
  | { readonly ok: true; readonly assessment: DasiAssessment }
  | { readonly ok: false; readonly reason: 'INVALID_DASI_SCORE' };

export type SixMinuteWalkState =
  | 'NOT_STARTED'
  | 'READY'
  | 'CONTRAINDICATION_REPORTED'
  | 'SKIPPED';

export interface SixMinuteWalkSafetyInput {
  /** The user has completed the mandatory contraindication self-check. */
  readonly selfCheckConfirmed: boolean;
  /** A positive contraindication answer makes starting the test unsafe. */
  readonly contraindicationsReported: boolean;
  /** The user deliberately declines the optional assessment. */
  readonly skipped?: boolean;
}

export type SixMinuteWalkEligibility =
  | { readonly state: 'READY'; readonly canStart: true }
  | {
      readonly state: 'NOT_STARTED';
      readonly canStart: false;
      readonly reason: 'SELF_CHECK_REQUIRED';
    }
  | {
      readonly state: 'CONTRAINDICATION_REPORTED';
      readonly canStart: false;
      readonly reason: 'CONTRAINDICATION_REPORTED';
    }
  | {
      readonly state: 'SKIPPED';
      readonly canStart: false;
      readonly reason: 'USER_SKIPPED';
    };

export type SixMinuteWalkCalculation =
  | { readonly ok: true; readonly assessment: SixMinuteWalkAssessment }
  | {
      readonly ok: false;
      readonly reason:
        | 'SELF_CHECK_REQUIRED'
        | 'CONTRAINDICATION_REPORTED'
        | 'USER_SKIPPED'
        | 'INVALID_WALK_DISTANCE';
    };

export type ConservativeStepRecommendation =
  | {
      readonly status: 'AVAILABLE';
      readonly fitnessLevel: FitnessLevel;
      readonly recommendedDailySteps: 3500 | 5000 | 7500;
      readonly source: StepRecommendationSource | 'BOTH';
      readonly medicalDisclaimer: typeof FITNESS_ASSESSMENT_DISCLAIMER;
    }
  | { readonly status: 'NOT_AVAILABLE' };

function isFiniteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function makeRecommendation(
  fitnessLevel: FitnessLevel,
  source: StepRecommendationSource,
): StepRecommendation {
  const recommendedDailySteps: StepRecommendation['recommendedDailySteps'] =
    fitnessLevel === 'LOW' ? 3500 : fitnessLevel === 'MEDIUM' ? 5000 : 7500;

  return {
    fitnessLevel,
    recommendedDailySteps,
    source,
    medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
  };
}

/** Maps a MET value to the product-defined daily step recommendation. */
export function getRecommendationForMet(mets: number): StepRecommendation | undefined {
  if (!isFiniteNonNegative(mets)) {
    return undefined;
  }

  if (mets < 4) {
    return makeRecommendation('LOW', 'DASI');
  }

  return mets <= 7
    ? makeRecommendation('MEDIUM', 'DASI')
    : makeRecommendation('HIGH', 'DASI');
}

/** Maps a 6MW distance to the product-defined daily step recommendation. */
export function getRecommendationForWalkDistance(
  walkDistanceM: number,
): StepRecommendation | undefined {
  if (
    !Number.isFinite(walkDistanceM) ||
    !Number.isInteger(walkDistanceM) ||
    walkDistanceM < 0 ||
    walkDistanceM > 1000
  ) {
    return undefined;
  }

  if (walkDistanceM < 200) {
    return makeRecommendation('LOW', 'SIX_MINUTE_WALK');
  }

  return walkDistanceM <= 400
    ? makeRecommendation('MEDIUM', 'SIX_MINUTE_WALK')
    : makeRecommendation('HIGH', 'SIX_MINUTE_WALK');
}

/** Calculates VO2peak and MET from the DASI score without rounding the formula result. */
export function calculateDasiAssessment(dasiScore: number): DasiCalculation {
  if (!isFiniteNonNegative(dasiScore)) {
    return { ok: false, reason: 'INVALID_DASI_SCORE' };
  }

  const vo2PeakMlKgMin = dasiScore * 0.43 + 9.6;
  const mets = vo2PeakMlKgMin / 3.5;
  const recommendation = getRecommendationForMet(mets);

  if (!recommendation) {
    return { ok: false, reason: 'INVALID_DASI_SCORE' };
  }

  return {
    ok: true,
    assessment: {
      ...recommendation,
      dasiScore,
      vo2PeakMlKgMin,
      mets,
      source: 'DASI',
    },
  };
}

/**
 * Models the mandatory safety gate and the explicit optional skip state for 6MW.
 * A reported contraindication never permits starting the assessment.
 */
export function getSixMinuteWalkEligibility(
  safety: Readonly<SixMinuteWalkSafetyInput>,
): SixMinuteWalkEligibility {
  if (safety.contraindicationsReported) {
    return {
      state: 'CONTRAINDICATION_REPORTED',
      canStart: false,
      reason: 'CONTRAINDICATION_REPORTED',
    };
  }

  if (safety.skipped) {
    return { state: 'SKIPPED', canStart: false, reason: 'USER_SKIPPED' };
  }

  if (!safety.selfCheckConfirmed) {
    return { state: 'NOT_STARTED', canStart: false, reason: 'SELF_CHECK_REQUIRED' };
  }

  return { state: 'READY', canStart: true };
}

/** Calculates a 6MW assessment only after a successful mandatory safety check. */
export function calculateSixMinuteWalkAssessment(
  walkDistanceM: number,
  safety: Readonly<SixMinuteWalkSafetyInput>,
): SixMinuteWalkCalculation {
  const eligibility = getSixMinuteWalkEligibility(safety);
  if (!eligibility.canStart) {
    return { ok: false, reason: eligibility.reason };
  }

  const recommendation = getRecommendationForWalkDistance(walkDistanceM);
  if (!recommendation) {
    return { ok: false, reason: 'INVALID_WALK_DISTANCE' };
  }

  return {
    ok: true,
    assessment: {
      ...recommendation,
      walkDistanceM,
      source: 'SIX_MINUTE_WALK',
    },
  };
}

/**
 * Chooses the lower of the two available information-only recommendations.
 * It never raises a recommendation automatically when another assessment is lower.
 */
export function selectConservativeStepRecommendation(input: Readonly<{
  readonly dasi?: DasiAssessment;
  readonly sixMinuteWalk?: SixMinuteWalkAssessment;
}>): ConservativeStepRecommendation {
  const { dasi, sixMinuteWalk } = input;

  if (!dasi && !sixMinuteWalk) {
    return { status: 'NOT_AVAILABLE' };
  }

  if (dasi && !sixMinuteWalk) {
    return {
      status: 'AVAILABLE',
      fitnessLevel: dasi.fitnessLevel,
      recommendedDailySteps: dasi.recommendedDailySteps,
      source: dasi.source,
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    };
  }

  if (!dasi && sixMinuteWalk) {
    return {
      status: 'AVAILABLE',
      fitnessLevel: sixMinuteWalk.fitnessLevel,
      recommendedDailySteps: sixMinuteWalk.recommendedDailySteps,
      source: sixMinuteWalk.source,
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    };
  }

  if (!dasi || !sixMinuteWalk) {
    return { status: 'NOT_AVAILABLE' };
  }

  if (dasi.recommendedDailySteps === sixMinuteWalk.recommendedDailySteps) {
    return {
      status: 'AVAILABLE',
      fitnessLevel: dasi.fitnessLevel,
      recommendedDailySteps: dasi.recommendedDailySteps,
      source: 'BOTH',
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    };
  }

  const lowerAssessment =
    dasi.recommendedDailySteps < sixMinuteWalk.recommendedDailySteps
      ? dasi
      : sixMinuteWalk;

  return {
    status: 'AVAILABLE',
    fitnessLevel: lowerAssessment.fitnessLevel,
    recommendedDailySteps: lowerAssessment.recommendedDailySteps,
    source: lowerAssessment.source,
    medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
  };
}
