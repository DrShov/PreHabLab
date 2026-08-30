import { InMemoryLocalStore } from '../localStore';
import { StepsRepository } from '../stepsRepository';

/** Jest/jest-expo adapter without a compile-time Jest dependency. */
type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly it: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => {
    toEqual(expected: unknown): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

const operationIds = [
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000005',
] as const;

describe('StepsRepository', () => {
  it('replaces a newer snapshot and ignores an older resend for the same key', () => {
    const repository = new StepsRepository(new InMemoryLocalStore());
    const common = {
      deviceId: 'device-a',
      date: '2026-08-29',
      source: 'HEALTH_CONNECT' as const,
      createdAt: '2026-08-29T10:00:00.000Z',
    };

    expect(
      repository.recordSystemSnapshot({
        ...common,
        steps: 8000,
        observedAt: '2026-08-29T10:00:00.000Z',
        clientOperationId: operationIds[0],
      }),
    ).toEqual(
      expectObjectContaining({ applied: true }),
    );
    expect(
      repository.recordSystemSnapshot({
        ...common,
        steps: 8000,
        observedAt: '2026-08-29T10:00:00.000Z',
        clientOperationId: operationIds[0],
      }),
    ).toEqual(
      expectObjectContaining({ applied: false }),
    );
    expect(
      repository.recordSystemSnapshot({
        ...common,
        steps: 8200,
        observedAt: '2026-08-29T10:30:00.000Z',
        clientOperationId: operationIds[1],
      }),
    ).toEqual(
      expectObjectContaining({ applied: true }),
    );
    expect(
      repository.recordSystemSnapshot({
        ...common,
        steps: 9000,
        observedAt: '2026-08-29T10:15:00.000Z',
        clientOperationId: operationIds[2],
      }),
    ).toEqual({
      applied: false,
      snapshot: {
        deviceId: 'device-a',
        date: '2026-08-29',
        source: 'HEALTH_CONNECT',
        steps: 8200,
        observedAt: '2026-08-29T10:30:00.000Z',
        clientOperationId: operationIds[1],
        syncStatus: 'PENDING',
      },
    });
  });

  it('takes max system steps across devices while keeping manual adjustments separate', () => {
    const repository = new StepsRepository(new InMemoryLocalStore());
    const date = '2026-08-29';

    repository.recordSystemSnapshot({
      deviceId: 'device-a',
      date,
      source: 'HEALTH_CONNECT',
      steps: 8200,
      observedAt: '2026-08-29T10:00:00.000Z',
      clientOperationId: operationIds[0],
      createdAt: '2026-08-29T10:00:00.000Z',
    });
    repository.recordSystemSnapshot({
      deviceId: 'device-b',
      date,
      source: 'APPLE_HEALTH',
      steps: 7900,
      observedAt: '2026-08-29T10:05:00.000Z',
      clientOperationId: operationIds[1],
      createdAt: '2026-08-29T10:05:00.000Z',
    });
    repository.recordSystemSnapshot({
      deviceId: 'device-c',
      date,
      source: 'HEALTH_CONNECT',
      steps: 8100,
      observedAt: '2026-08-29T10:07:00.000Z',
      clientOperationId: operationIds[2],
      createdAt: '2026-08-29T10:07:00.000Z',
    });
    repository.saveManualStepAdjustment({
      id: 'manual-1',
      date,
      steps: 500,
      clientOperationId: operationIds[3],
      createdAt: '2026-08-29T10:10:00.000Z',
    });

    expect(repository.getDailyStepSummary(date)).toEqual({
      date,
      systemSteps: 8200,
      systemStepsBySource: [
        { source: 'APPLE_HEALTH', steps: 7900 },
        { source: 'HEALTH_CONNECT', steps: 8200 },
      ],
      manualSteps: 500,
      totalSteps: 8700,
    });
  });
});

function expectObjectContaining(value: object): unknown {
  return (globalThis as unknown as { expect: { objectContaining: (item: object) => unknown } })
    .expect.objectContaining(value);
}
