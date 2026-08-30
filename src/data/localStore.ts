import {
  assertCompatibleOperationReuse,
  IdempotencyKeyReusedError,
} from '../domain/sync/outbox';
import type {
  JsonObject,
  JsonValue,
  LocalEntity,
  LocalStepSnapshot,
  SyncOutboxOperation,
} from '../domain/sync/types';

export interface LocalStoreTransaction {
  getEntity<TData extends JsonObject>(
    entityType: string,
    entityId: string,
  ): LocalEntity<TData> | undefined;
  listEntities<TData extends JsonObject>(entityType?: string): readonly LocalEntity<TData>[];
  putEntity<TData extends JsonObject>(entity: LocalEntity<TData>): void;

  getStepSnapshot(
    deviceId: string,
    date: string,
    source: LocalStepSnapshot['source'],
  ): LocalStepSnapshot | undefined;
  listStepSnapshots(date?: string): readonly LocalStepSnapshot[];
  putStepSnapshot(snapshot: LocalStepSnapshot): void;

  getOutboxOperation(clientOperationId: string): SyncOutboxOperation | undefined;
  listOutboxOperations(): readonly SyncOutboxOperation[];
  putOutboxOperation(operation: SyncOutboxOperation): void;
  updateOutboxOperation(operation: SyncOutboxOperation): void;
  removeOutboxOperation(clientOperationId: string): void;

  getSyncCursor(): number;
  setSyncCursor(cursor: number): void;
}

/**
 * Persistence boundary. A production encrypted database adapter can implement
 * the same synchronous transaction semantics; this core never imports a
 * platform database, AsyncStorage, or HTTP client.
 */
export interface LocalStore {
  transaction<T>(work: (transaction: LocalStoreTransaction) => T): T;
}

interface StoreState {
  readonly entities: Map<string, LocalEntity>;
  readonly stepSnapshots: Map<string, LocalStepSnapshot>;
  readonly outbox: Map<string, SyncOutboxOperation>;
  cursor: number;
}

/** A deterministic, rollback-safe local-store adapter intended for unit tests. */
export class InMemoryLocalStore implements LocalStore {
  private state: StoreState = createEmptyState();

  public transaction<T>(work: (transaction: LocalStoreTransaction) => T): T {
    const workingState = cloneState(this.state);
    const transaction = new InMemoryLocalStoreTransaction(workingState);
    const result = work(transaction);
    this.state = workingState;
    return result;
  }
}

class InMemoryLocalStoreTransaction implements LocalStoreTransaction {
  public constructor(private readonly state: StoreState) {}

  public getEntity<TData extends JsonObject>(
    entityType: string,
    entityId: string,
  ): LocalEntity<TData> | undefined {
    const entity = this.state.entities.get(entityKey(entityType, entityId));
    return entity === undefined ? undefined : (cloneEntity(entity) as LocalEntity<TData>);
  }

  public listEntities<TData extends JsonObject>(
    entityType?: string,
  ): readonly LocalEntity<TData>[] {
    return Array.from(this.state.entities.values())
      .filter((entity) => entityType === undefined || entity.entityType === entityType)
      .sort((left, right) =>
        entityKey(left.entityType, left.entityId).localeCompare(
          entityKey(right.entityType, right.entityId),
        ),
      )
      .map((entity) => cloneEntity(entity) as LocalEntity<TData>);
  }

  public putEntity<TData extends JsonObject>(entity: LocalEntity<TData>): void {
    this.state.entities.set(entityKey(entity.entityType, entity.entityId), cloneEntity(entity));
  }

  public getStepSnapshot(
    deviceId: string,
    date: string,
    source: LocalStepSnapshot['source'],
  ): LocalStepSnapshot | undefined {
    const snapshot = this.state.stepSnapshots.get(stepSnapshotKey(deviceId, date, source));
    return snapshot === undefined ? undefined : cloneStepSnapshot(snapshot);
  }

  public listStepSnapshots(date?: string): readonly LocalStepSnapshot[] {
    return Array.from(this.state.stepSnapshots.values())
      .filter((snapshot) => date === undefined || snapshot.date === date)
      .sort((left, right) =>
        stepSnapshotKey(left.deviceId, left.date, left.source).localeCompare(
          stepSnapshotKey(right.deviceId, right.date, right.source),
        ),
      )
      .map(cloneStepSnapshot);
  }

  public putStepSnapshot(snapshot: LocalStepSnapshot): void {
    this.state.stepSnapshots.set(
      stepSnapshotKey(snapshot.deviceId, snapshot.date, snapshot.source),
      cloneStepSnapshot(snapshot),
    );
  }

  public getOutboxOperation(clientOperationId: string): SyncOutboxOperation | undefined {
    const operation = this.state.outbox.get(clientOperationId);
    return operation === undefined ? undefined : cloneOutboxOperation(operation);
  }

  public listOutboxOperations(): readonly SyncOutboxOperation[] {
    return Array.from(this.state.outbox.values())
      .sort((left, right) => left.clientOperationId.localeCompare(right.clientOperationId))
      .map(cloneOutboxOperation);
  }

  public putOutboxOperation(operation: SyncOutboxOperation): void {
    const existing = this.state.outbox.get(operation.clientOperationId);
    if (existing !== undefined) {
      assertCompatibleOperationReuse(existing, operation);
      return;
    }

    this.state.outbox.set(operation.clientOperationId, cloneOutboxOperation(operation));
  }

  public updateOutboxOperation(operation: SyncOutboxOperation): void {
    const existing = this.state.outbox.get(operation.clientOperationId);
    if (existing === undefined) {
      throw new Error(`Cannot update missing outbox operation ${operation.clientOperationId}.`);
    }
    assertCompatibleOperationReuse(existing, operation);
    this.state.outbox.set(operation.clientOperationId, cloneOutboxOperation(operation));
  }

  public removeOutboxOperation(clientOperationId: string): void {
    this.state.outbox.delete(clientOperationId);
  }

  public getSyncCursor(): number {
    return this.state.cursor;
  }

  public setSyncCursor(cursor: number): void {
    if (!Number.isSafeInteger(cursor) || cursor < 0) {
      throw new Error('Sync cursor must be a non-negative integer.');
    }
    this.state.cursor = cursor;
  }
}

function createEmptyState(): StoreState {
  return {
    entities: new Map(),
    stepSnapshots: new Map(),
    outbox: new Map(),
    cursor: 0,
  };
}

function cloneState(source: StoreState): StoreState {
  return {
    entities: new Map<string, LocalEntity>(
      Array.from(source.entities, ([key, entity]): [string, LocalEntity] => [
        key,
        cloneEntity(entity),
      ]),
    ),
    stepSnapshots: new Map<string, LocalStepSnapshot>(
      Array.from(
        source.stepSnapshots,
        ([key, snapshot]): [string, LocalStepSnapshot] => [
          key,
          cloneStepSnapshot(snapshot),
        ],
      ),
    ),
    outbox: new Map<string, SyncOutboxOperation>(
      Array.from(
        source.outbox,
        ([key, operation]): [string, SyncOutboxOperation] => [
          key,
          cloneOutboxOperation(operation),
        ],
      ),
    ),
    cursor: source.cursor,
  };
}

function entityKey(entityType: string, entityId: string): string {
  return `${entityType}\u0000${entityId}`;
}

function stepSnapshotKey(
  deviceId: string,
  date: string,
  source: LocalStepSnapshot['source'],
): string {
  return `${deviceId}\u0000${date}\u0000${source}`;
}

function cloneEntity(entity: LocalEntity): LocalEntity {
  return {
    ...entity,
    data: cloneJsonObject(entity.data),
    ...(entity.conflict === undefined
      ? {}
      : {
          conflict: {
            ...entity.conflict,
            localDraft: cloneJsonObject(entity.conflict.localDraft),
            remoteEntity: cloneJson(entity.conflict.remoteEntity),
          },
        }),
  };
}

function cloneStepSnapshot(snapshot: LocalStepSnapshot): LocalStepSnapshot {
  return { ...snapshot };
}

function cloneOutboxOperation(operation: SyncOutboxOperation): SyncOutboxOperation {
  return {
    ...operation,
    payload: cloneJson(operation.payload),
    ...(operation.entity === undefined ? {} : { entity: { ...operation.entity } }),
    ...(operation.conflict === undefined
      ? {}
      : {
          conflict: {
            clientOperationId: operation.conflict.clientOperationId,
            currentEntity: {
              ...operation.conflict.currentEntity,
              payload: cloneJson(operation.conflict.currentEntity.payload),
            },
          },
        }),
  };
}

function cloneJsonObject(value: JsonObject): JsonObject {
  return cloneJson(value) as JsonObject;
}

function cloneJson(value: JsonValue): JsonValue {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(cloneJson);
  }

  const copy: { [key: string]: JsonValue } = {};
  for (const [key, item] of Object.entries(value)) {
    copy[key] = cloneJson(item);
  }
  return copy;
}

export { IdempotencyKeyReusedError };
