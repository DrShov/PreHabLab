import { InMemoryLocalStore } from '../localStore';
import { OfflineEntityRepository } from '../offlineRepository';
import { IdempotencyKeyReusedError } from '../../domain/sync/outbox';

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

const operationId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function mutation(proteinG: number) {
  return {
    entityType: 'protein_entries',
    entityId: 'protein-1',
    data: { id: 'protein-1', protein_g: proteinG, date: '2026-08-29' },
    baseVersion: 0,
    operation: {
      clientOperationId: operationId,
      type: 'PROTEIN_ENTRY_UPSERT',
      payload: { id: 'protein-1', protein_g: proteinG, date: '2026-08-29' },
      createdAt: '2026-08-29T10:00:00.000Z',
    },
  } as const;
}

describe('OfflineEntityRepository', () => {
  it('persists the optimistic mutation and outbox operation together', () => {
    const store = new InMemoryLocalStore();
    const repository = new OfflineEntityRepository(store);

    expect(repository.saveMutation(mutation(35))).toEqual({
      entityType: 'protein_entries',
      entityId: 'protein-1',
      version: 0,
      data: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
      syncStatus: 'PENDING',
      isDeleted: false,
    });
    expect(store.transaction((transaction) => transaction.listOutboxOperations())).toEqual([
      expectObjectContaining({
        clientOperationId: operationId,
        baseVersion: 0,
        status: 'PENDING',
      }),
    ]);
  });

  it('treats a repeated offline mutation with the same id and payload as idempotent', () => {
    const store = new InMemoryLocalStore();
    const repository = new OfflineEntityRepository(store);

    repository.saveMutation(mutation(35));
    repository.saveMutation(mutation(35));

    expect(store.transaction((transaction) => transaction.listOutboxOperations())).toEqual([
      expectObjectContaining({ clientOperationId: operationId }),
    ]);
    expect(
      store.transaction((transaction) =>
        transaction.getEntity('protein_entries', 'protein-1'),
      ),
    ).toEqual(
      expectObjectContaining({
        data: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
      }),
    );
  });

  it('rolls back the entity write when a client operation id has another payload', () => {
    const store = new InMemoryLocalStore();
    const repository = new OfflineEntityRepository(store);
    repository.saveMutation(mutation(35));

    expect(() => repository.saveMutation(mutation(36))).toThrow(IdempotencyKeyReusedError);
    expect(
      store.transaction((transaction) =>
        transaction.getEntity('protein_entries', 'protein-1'),
      ),
    ).toEqual(
      expectObjectContaining({
        data: { id: 'protein-1', protein_g: 35, date: '2026-08-29' },
      }),
    );
  });
});

function expectObjectContaining(value: object): unknown {
  return (globalThis as unknown as { expect: { objectContaining: (item: object) => unknown } })
    .expect.objectContaining(value);
}
