import { InMemoryLocalStore } from '../localStore';
import { OfflineEntityRepository } from '../offlineRepository';
import { SyncCoordinator } from '../syncCoordinator';
import type { SyncBatchRequest, SyncBatchResponse, SyncTransport } from '../../domain/sync/types';

/** Jest/jest-expo adapter without a compile-time Jest dependency. */
type TestRuntime = {
  readonly describe: (name: string, body: () => void) => void;
  readonly it: (name: string, body: () => void | Promise<void>) => void;
  readonly expect: (actual: unknown) => {
    toEqual(expected: unknown): void;
  };
};

const { describe, it, expect } = globalThis as unknown as TestRuntime;

const deviceId = 'f0000000-0000-4000-8000-000000000000';
const operationId = 'f0000000-0000-4000-8000-000000000001';

class FakeSyncTransport implements SyncTransport {
  public readonly requests: SyncBatchRequest[] = [];

  public constructor(private readonly response: SyncBatchResponse) {}

  public async postSyncBatch(request: SyncBatchRequest): Promise<SyncBatchResponse> {
    this.requests.push(request);
    return this.response;
  }
}

function saveLocalDraft(repository: OfflineEntityRepository): void {
  repository.saveMutation({
    entityType: 'protein_entries',
    entityId: 'protein-1',
    data: { id: 'protein-1', protein_g: 35, description: 'Локальный черновик' },
    baseVersion: 1,
    operation: {
      clientOperationId: operationId,
      type: 'PROTEIN_ENTRY_UPSERT',
      payload: { id: 'protein-1', protein_g: 35, description: 'Локальный черновик' },
      createdAt: '2026-08-29T10:00:00.000Z',
    },
  });
}

function seedSyncedEntity(store: InMemoryLocalStore): void {
  store.transaction((transaction) => {
    transaction.putEntity({
      entityType: 'protein_entries',
      entityId: 'protein-1',
      version: 1,
      data: { id: 'protein-1', protein_g: 20, description: 'Исходное значение' },
      syncStatus: 'SYNCED',
      isDeleted: false,
    });
  });
}

describe('SyncCoordinator', () => {
  it('retains the local draft and stores the remote value for VERSION_CONFLICT', async () => {
    const store = new InMemoryLocalStore();
    seedSyncedEntity(store);
    const repository = new OfflineEntityRepository(store);
    saveLocalDraft(repository);
    const transport = new FakeSyncTransport({
      acknowledgedOperationIds: [],
      changes: [],
      nextCursor: 12,
      conflicts: [
        {
          clientOperationId: operationId,
          currentEntity: {
            entityType: 'protein_entries',
            entityId: 'protein-1',
            version: 2,
            payload: { id: 'protein-1', protein_g: 45, description: 'С другого устройства' },
          },
        },
      ],
    });

    await new SyncCoordinator(store, transport).synchronize(deviceId);

    expect(
      store.transaction((transaction) =>
        transaction.getEntity('protein_entries', 'protein-1'),
      ),
    ).toEqual({
      entityType: 'protein_entries',
      entityId: 'protein-1',
      version: 1,
      data: { id: 'protein-1', protein_g: 35, description: 'Локальный черновик' },
      syncStatus: 'CONFLICT',
      isDeleted: false,
      conflict: {
        clientOperationId: operationId,
        baseVersion: 1,
        remoteVersion: 2,
        localDraft: { id: 'protein-1', protein_g: 35, description: 'Локальный черновик' },
        remoteEntity: { id: 'protein-1', protein_g: 45, description: 'С другого устройства' },
      },
    });
    expect(store.transaction((transaction) => transaction.listOutboxOperations())).toEqual([
      expectObjectContaining({ status: 'CONFLICT', lastError: 'VERSION_CONFLICT' }),
    ]);
    expect(store.transaction((transaction) => transaction.getSyncCursor())).toEqual(12);
  });

  it('removes acknowledged work, saves the cursor, and applies remote changes', async () => {
    const store = new InMemoryLocalStore();
    seedSyncedEntity(store);
    const repository = new OfflineEntityRepository(store);
    saveLocalDraft(repository);
    const transport = new FakeSyncTransport({
      acknowledgedOperationIds: [operationId],
      changes: [
        {
          cursor: 18,
          entityType: 'motivation_events',
          entityId: 'event-2',
          operation: 'UPSERT',
          version: 3,
          payload: { id: 'event-2', date: '2026-08-29', text: 'Прогулка' },
        },
      ],
      nextCursor: 18,
    });

    const result = await new SyncCoordinator(store, transport).synchronize(deviceId);

    expect(result.request.cursor).toEqual(0);
    expect(transport.requests).toEqual([result.request]);
    expect(store.transaction((transaction) => transaction.listOutboxOperations())).toEqual([]);
    expect(
      store.transaction((transaction) =>
        transaction.getEntity('protein_entries', 'protein-1'),
      ),
    ).toEqual(
      expectObjectContaining({ version: 2, syncStatus: 'SYNCED' }),
    );
    expect(
      store.transaction((transaction) =>
        transaction.getEntity('motivation_events', 'event-2'),
      ),
    ).toEqual({
      entityType: 'motivation_events',
      entityId: 'event-2',
      version: 3,
      data: { id: 'event-2', date: '2026-08-29', text: 'Прогулка' },
      syncStatus: 'SYNCED',
      isDeleted: false,
    });
    expect(store.transaction((transaction) => transaction.getSyncCursor())).toEqual(18);
  });
});

function expectObjectContaining(value: object): unknown {
  return (globalThis as unknown as { expect: { objectContaining: (item: object) => unknown } })
    .expect.objectContaining(value);
}
