import {
  calculateDasiAssessment,
  calculateSixMinuteWalkAssessment,
  FITNESS_ASSESSMENT_DISCLAIMER,
  getRecommendationForMet,
  getRecommendationForWalkDistance,
  getSixMinuteWalkEligibility,
  selectConservativeStepRecommendation,
} from '../fitnessAssessment';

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
    toBeCloseTo(expected: number, precision?: number): void;
    toBeUndefined(): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

describe('DASI assessment', () => {
  it('calculates VO2peak and MET independently from the specified formula', () => {
    const result = calculateDasiAssessment(10);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.assessment.vo2PeakMlKgMin).toBeCloseTo(13.9);
    expect(result.assessment.mets).toBeCloseTo(13.9 / 3.5);
    expect(result.assessment.fitnessLevel).toBe('LOW');
    expect(result.assessment.recommendedDailySteps).toBe(3500);
    expect(result.assessment.medicalDisclaimer).toBe(
      FITNESS_ASSESSMENT_DISCLAIMER,
    );
  });

  it('accepts a zero DASI score and rejects invalid scores', () => {
    expect(calculateDasiAssessment(0).ok).toBe(true);
    expect(calculateDasiAssessment(-0.01)).toEqual({
      ok: false,
      reason: 'INVALID_DASI_SCORE',
    });
    expect(calculateDasiAssessment(Number.NaN)).toEqual({
      ok: false,
      reason: 'INVALID_DASI_SCORE',
    });
    expect(calculateDasiAssessment(Number.POSITIVE_INFINITY)).toEqual({
      ok: false,
      reason: 'INVALID_DASI_SCORE',
    });
  });

  it('uses inclusive MET boundaries from the SDD', () => {
    expect(getRecommendationForMet(3.999)?.recommendedDailySteps).toBe(3500);
    expect(getRecommendationForMet(4)?.recommendedDailySteps).toBe(5000);
    expect(getRecommendationForMet(7)?.recommendedDailySteps).toBe(5000);
    expect(getRecommendationForMet(7.001)?.recommendedDailySteps).toBe(7500);
    expect(getRecommendationForMet(-1)).toBeUndefined();
  });
});

describe('6MW safety state and assessment', () => {
  it('requires the mandatory self-check before the test can start', () => {
    expect(
      getSixMinuteWalkEligibility({
        selfCheckConfirmed: false,
        contraindicationsReported: false,
      }),
    ).toEqual({
      state: 'NOT_STARTED',
      canStart: false,
      reason: 'SELF_CHECK_REQUIRED',
    });
  });

  it('blocks the test after a positive contraindication response', () => {
    expect(
      getSixMinuteWalkEligibility({
        selfCheckConfirmed: true,
        contraindicationsReported: true,
      }),
    ).toEqual({
      state: 'CONTRAINDICATION_REPORTED',
      canStart: false,
      reason: 'CONTRAINDICATION_REPORTED',
    });
  });

  it('models an explicit optional skip without pretending the test ran', () => {
    expect(
      getSixMinuteWalkEligibility({
        selfCheckConfirmed: false,
        contraindicationsReported: false,
        skipped: true,
      }),
    ).toEqual({ state: 'SKIPPED', canStart: false, reason: 'USER_SKIPPED' });
  });

  it('prioritizes a reported contraindication over an accidental simultaneous skip', () => {
    expect(
      getSixMinuteWalkEligibility({
        selfCheckConfirmed: true,
        contraindicationsReported: true,
        skipped: true,
      }),
    ).toEqual({
      state: 'CONTRAINDICATION_REPORTED',
      canStart: false,
      reason: 'CONTRAINDICATION_REPORTED',
    });
  });

  it('allows a test only after a clear completed self-check', () => {
    expect(
      getSixMinuteWalkEligibility({
        selfCheckConfirmed: true,
        contraindicationsReported: false,
      }),
    ).toEqual({ state: 'READY', canStart: true });
  });

  it('does not calculate a walk recommendation while the safety gate is closed', () => {
    expect(
      calculateSixMinuteWalkAssessment(300, {
        selfCheckConfirmed: false,
        contraindicationsReported: false,
      }),
    ).toEqual({ ok: false, reason: 'SELF_CHECK_REQUIRED' });
    expect(
      calculateSixMinuteWalkAssessment(300, {
        selfCheckConfirmed: true,
        contraindicationsReported: true,
      }),
    ).toEqual({ ok: false, reason: 'CONTRAINDICATION_REPORTED' });
    expect(
      calculateSixMinuteWalkAssessment(300, {
        selfCheckConfirmed: true,
        contraindicationsReported: false,
        skipped: true,
      }),
    ).toEqual({ ok: false, reason: 'USER_SKIPPED' });
  });

  it('uses inclusive 6MW boundaries and validates the database distance range', () => {
    expect(getRecommendationForWalkDistance(199)?.recommendedDailySteps).toBe(3500);
    expect(getRecommendationForWalkDistance(200)?.recommendedDailySteps).toBe(5000);
    expect(getRecommendationForWalkDistance(400)?.recommendedDailySteps).toBe(5000);
    expect(getRecommendationForWalkDistance(401)?.recommendedDailySteps).toBe(7500);
    expect(getRecommendationForWalkDistance(-1)).toBeUndefined();
    expect(getRecommendationForWalkDistance(200.5)).toBeUndefined();
    expect(getRecommendationForWalkDistance(1001)).toBeUndefined();
  });

  it('returns a complete informational assessment after safe 6MW completion', () => {
    const result = calculateSixMinuteWalkAssessment(401, {
      selfCheckConfirmed: true,
      contraindicationsReported: false,
    });

    expect(result).toEqual({
      ok: true,
      assessment: {
        walkDistanceM: 401,
        fitnessLevel: 'HIGH',
        recommendedDailySteps: 7500,
        source: 'SIX_MINUTE_WALK',
        medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
      },
    });
  });
});

describe('selectConservativeStepRecommendation', () => {
  const dasiResult = calculateDasiAssessment(0);
  const walkResult = calculateSixMinuteWalkAssessment(401, {
    selfCheckConfirmed: true,
    contraindicationsReported: false,
  });

  if (!dasiResult.ok || !walkResult.ok) {
    throw new Error('Test fixtures must produce valid assessments.');
  }

  it('reports unavailable when neither assessment is available', () => {
    expect(selectConservativeStepRecommendation({})).toEqual({
      status: 'NOT_AVAILABLE',
    });
  });

  it('returns the sole available assessment', () => {
    expect(
      selectConservativeStepRecommendation({ dasi: dasiResult.assessment }),
    ).toEqual({
      status: 'AVAILABLE',
      fitnessLevel: 'LOW',
      recommendedDailySteps: 3500,
      source: 'DASI',
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    });
  });

  it('selects the lower recommendation when DASI and 6MW differ', () => {
    expect(
      selectConservativeStepRecommendation({
        dasi: dasiResult.assessment,
        sixMinuteWalk: walkResult.assessment,
      }),
    ).toEqual({
      status: 'AVAILABLE',
      fitnessLevel: 'LOW',
      recommendedDailySteps: 3500,
      source: 'DASI',
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    });
  });

  it('marks the source as BOTH when equal recommendations agree', () => {
    const mediumWalk = calculateSixMinuteWalkAssessment(300, {
      selfCheckConfirmed: true,
      contraindicationsReported: false,
    });
    const mediumDasi = calculateDasiAssessment(20);

    if (!mediumWalk.ok || !mediumDasi.ok) {
      throw new Error('Test fixtures must produce valid assessments.');
    }

    expect(
      selectConservativeStepRecommendation({
        dasi: mediumDasi.assessment,
        sixMinuteWalk: mediumWalk.assessment,
      }),
    ).toEqual({
      status: 'AVAILABLE',
      fitnessLevel: 'MEDIUM',
      recommendedDailySteps: 5000,
      source: 'BOTH',
      medicalDisclaimer: FITNESS_ASSESSMENT_DISCLAIMER,
    });
  });
});
