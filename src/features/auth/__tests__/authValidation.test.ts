import { getPasswordError, isValidEmail } from '../authValidation';

type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => { toBe(expected: unknown): void; toBeUndefined(): void };
  readonly it: (name: string, body: () => void) => void;
};

const { describe, expect, it } = globalThis as unknown as TestRuntime;

describe('auth form validation', () => {
  it('accepts a basic valid email and rejects incomplete addresses', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('user@example')).toBe(false);
  });

  it('requires at least eight password characters before submission', () => {
    expect(getPasswordError('short')).toBe('Пароль должен содержать не менее 8 символов.');
    expect(getPasswordError('Secure12!')).toBeUndefined();
  });
});
