import { getSubscriptionAccess, getTrialTimeLeft } from '../subscriptionModels';

type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => { toBe(expected: unknown): void };
  readonly it: (name: string, body: () => void) => void;
};

const { describe, expect, it } = globalThis as unknown as TestRuntime;

describe('subscription presentation', () => {
  it('keeps access only for active and trial status', () => {
    expect(getSubscriptionAccess('TRIAL')).toBe(true);
    expect(getSubscriptionAccess('ACTIVE')).toBe(true);
    expect(getSubscriptionAccess('EXPIRED')).toBe(false);
  });

  it('shows exact remaining time without extending the server trial', () => {
    const now = new Date('2026-08-30T10:00:00Z');
    const endsAt = new Date('2026-09-02T10:00:00Z');
    expect(getTrialTimeLeft(endsAt, now)).toBe('72 ч');
    expect(getTrialTimeLeft(now, now)).toBe('завершён');
  });
});
