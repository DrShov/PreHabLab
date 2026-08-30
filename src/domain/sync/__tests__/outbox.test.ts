import { buildSyncBatchRequest } from '../batch';
import { canonicalizeJson, sha256Payload } from '../canonicalJson';
import {
  assertCompatibleOperationReuse,
  createSyncOutboxOperation,
  IdempotencyKeyReusedError,
} from '../outbox';
import type { SyncOutboxOperation } from '../types';

/** Jest/jest-expo adapter without a compile-time Jest dependency. */
type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly it: (name: string, body: () => void) => void;
  readonly expect: (actual: unknown) => {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toThrow(expected?: unknown): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

const deviceId = '11111111-1111-4111-8111-111111111111';
const operationId = '22222222-2222-4222-8222-222222222222';

function createOperation(
  overrides: Partial<SyncOutboxOperation> = {},
): SyncOutboxOperation {
  return {
    ...createSyncOutboxOperation({
      clientOperationId: operationId,
      type: 'PROTEIN_ENTRY_UPSERT',
      baseVersion: 0,
      entity: { entityType: 'protein_entries', entityId: 'protein-1' },
      payload: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
      createdAt: '2026-08-29T10:00:00.000Z',
    }),
    ...overrides,
  };
}

describe('sync outbox operation', () => {
  it('uses canonical JSON and a deterministic SHA-256 payload hash', () => {
    const firstPayload = { b: 2, a: 1 };
    const secondPayload = { a: 1, b: 2 };

    expect(canonicalizeJson(firstPayload)).toBe('{"a":1,"b":2}');
    expect(sha256Payload(firstPayload)).toBe(
      '43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777',
    );
    expect(sha256Payload(firstPayload)).toBe(sha256Payload(secondPayload));
  });

  it('serializes POST /sync/batch deterministically with its last cursor', () => {
    const earlier = createOperation({
      clientOperationId: '33333333-3333-4333-8333-333333333333',
      createdAt: '2026-08-29T09:00:00.000Z',
    });
    const later = createOperation({
      clientOperationId: '44444444-4444-4444-8444-444444444444',
      createdAt: '2026-08-29T10:00:00.000Z',
    });
    const conflict = createOperation({
      clientOperationId: '55555555-5555-4555-8555-555555555555',
      status: 'CONFLICT',
    });

    expect(
      buildSyncBatchRequest({
        deviceId,
        cursor: 42,
        operations: [later, conflict, earlier],
      }),
    ).toEqual({
      device_id: deviceId,
      cursor: 42,
      operations: [
        {
          client_operation_id: earlier.clientOperationId,
          type: 'PROTEIN_ENTRY_UPSERT',
          base_version: 0,
          payload: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
        },
        {
          client_operation_id: later.clientOperationId,
          type: 'PROTEIN_ENTRY_UPSERT',
          base_version: 0,
          payload: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
        },
      ],
    });
  });

  it('rejects tampering after the payload hash has been persisted', () => {
    const operation = createOperation({
      payload: { id: 'protein-1', protein_g: 36, date: '2026-08-29' },
    });

    expect(() =>
      buildSyncBatchRequest({ deviceId, cursor: 0, operations: [operation] }),
    ).toThrow(/Payload hash mismatch/);
  });

  it('labels a differing payload for the same idempotency key as an error', () => {
    const existing = createOperation();
    const reusedWithAnotherPayload = createSyncOutboxOperation({
      clientOperationId: operationId,
      type: 'PROTEIN_ENTRY_UPSERT',
      baseVersion: 0,
      entity: { entityType: 'protein_entries', entityId: 'protein-1' },
      payload: { id: 'protein-1', protein_g: 36, date: '2026-08-29' },
      createdAt: '2026-08-29T10:00:00.000Z',
    });

    expect(() =>
      assertCompatibleOperationReuse(existing, reusedWithAnotherPayload),
    ).toThrow(IdempotencyKeyReusedError);
  });
});
