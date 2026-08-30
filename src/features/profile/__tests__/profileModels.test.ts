import { getProfilePhaseLabel, isIsoDate } from '../profileModels';

type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => { toBe(expected: unknown): void };
  readonly it: (name: string, body: () => void) => void;
};

const { describe, expect, it } = globalThis as unknown as TestRuntime;

describe('profile setup presentation', () => {
  it('accepts only real ISO calendar dates', () => {
    expect(isIsoDate('2026-11-15')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
  });

  it('explains lifestyle mode when surgery date is unknown', () => {
    expect(getProfilePhaseLabel(undefined)).toBe('Режим здорового образа жизни без обратного отсчёта');
  });
});
