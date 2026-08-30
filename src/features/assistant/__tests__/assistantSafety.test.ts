import { getAssistantGateReason, getSafeMockAssistantResponse } from '../assistantSafety';

type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => { toBe(expected: unknown): void };
  readonly it: (name: string, body: () => void) => void;
};

const { describe, expect, it } = globalThis as unknown as TestRuntime;

describe('AI assistant safety gates', () => {
  it('blocks a network feature while offline before other gates', () => {
    expect(getAssistantGateReason({ emailVerified: false, isOnline: false, premiumAccess: false })).toBe('OFFLINE');
  });

  it('requires verification and Premium when network is available', () => {
    expect(getAssistantGateReason({ emailVerified: false, isOnline: true, premiumAccess: true })).toBe('EMAIL_UNVERIFIED');
    expect(getAssistantGateReason({ emailVerified: true, isOnline: true, premiumAccess: false })).toBe('PREMIUM_REQUIRED');
  });

  it('uses a safe escalation response for urgent symptoms', () => {
    const response = getSafeMockAssistantResponse('У меня сильная боль в груди');
    expect(response.isUrgent).toBe(true);
  });
});
