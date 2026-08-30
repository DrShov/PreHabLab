import type { LocalStore, LocalStoreTransaction } from './localStore';
import { buildSyncBatchRequest } from '../domain/sync/batch';
import type {
  JsonObject,
  JsonValue,
  LocalEntity,
  LocalEntityConflict,
  LocalStepSnapshot,
  RemoteSyncChange,
  SyncBatchRequest,
  SyncBatchResponse,
  SyncOperationFailure,
  SyncOutboxOperation,
  SyncTransport,
  SyncVersionConflict,
  SystemStepSource,
} from '../domain/sync/types';

export interface SyncRunResult {
  readonly request: SyncBatchRequest;
  readonly response: SyncBatchResponse;
}

/**
 * Applies the server response atomically. A VERSION_CONFLICT retains the
 * optimistic local data and records the server value beside it for explicit UI
 * resolution; no implicit last-write-wins behavior is used.
 */
export class SyncCoordinator {
  public constructor(
    private readonly store: LocalStore,
    private readonly transport: SyncTransport,
  ) {}

  public async synchronize(deviceId: string): Promise<SyncRunResult> {
    const request = this.store.transaction((transaction) =>
      buildSyncBatchRequest({
        deviceId,
        cursor: transaction.getSyncCursor(),
        operations: transaction.listOutboxOperations(),
      }),
    );
    const response = await this.transport.postSyncBatch(request);
    this.applyResponse(response);
    return { request, response };
  }

  public applyResponse(response: Readonly<SyncBatchResponse>): void {
    validateResponse(response);

    this.store.transaction((transaction) => {
      const conflictingOperationIds = new Set(
        (response.conflicts ?? []).map((conflict) => conflict.clientOperationId),
      );
      const acknowledgedOperationIds = new Set(response.acknowledgedOperationIds);

      for (const operationId of acknowledgedOperationIds) {
        if (!conflictingOperationIds.has(operationId)) {
          applyAcknowledgement(transaction, operationId);
        }
      }

      for (const conflict of response.conflicts ?? []) {
        applyVersionConflict(transaction, conflict);
      }

      for (const failure of response.failures ?? []) {
        applyFailure(transaction, failure);
      }

      for (const change of response.changes) {
        applyRemoteChange(transaction, change);
      }

      transaction.setSyncCursor(response.nextCursor);
    });
  }
}

function applyAcknowledgement(
  transaction: LocalStoreTransaction,
  operationId: string,
): void {
  const operation = transaction.getOutboxOperation(operationId);
  if (operation === undefined) {
    return;
  }

  if (operation.entity !== undefined) {
    const entity = transaction.getEntity<JsonObject>(
      operation.entity.entityType,
      operation.entity.entityId,
    );
    transaction.removeOutboxOperation(operationId);
    if (
      entity !== undefined &&
      entity.syncStatus === 'PENDING' &&
      !hasOutstandingMutation(transaction, operation.entity)
    ) {
      transaction.putEntity({
        ...entity,
        version: operation.baseVersion === undefined ? entity.version : operation.baseVersion + 1,
        syncStatus: 'SYNCED',
      });
    }
    return;
  }

  markAcknowledgedSnapshotSynced(transaction, operationId);
  transaction.removeOutboxOperation(operationId);
}

function applyVersionConflict(
  transaction: LocalStoreTransaction,
  conflict: Readonly<SyncVersionConflict>,
): void {
  const operation = transaction.getOutboxOperation(conflict.clientOperationId);
  if (operation === undefined) {
    return;
  }

  const conflictedOperation: SyncOutboxOperation = {
    ...operation,
    status: 'CONFLICT',
    lastError: 'VERSION_CONFLICT',
    conflict,
  };
  transaction.updateOutboxOperation(conflictedOperation);

  const entityReference = operation.entity ?? conflict.currentEntity;
  const localEntity = transaction.getEntity<JsonObject>(
    entityReference.entityType,
    entityReference.entityId,
  );
  if (localEntity === undefined) {
    return;
  }

  const localConflict: LocalEntityConflict = {
    clientOperationId: conflict.clientOperationId,
    baseVersion: operation.baseVersion ?? localEntity.version,
    remoteVersion: conflict.currentEntity.version,
    localDraft: localEntity.data,
    remoteEntity: conflict.currentEntity.payload,
  };
  transaction.putEntity({
    ...localEntity,
    syncStatus: 'CONFLICT',
    conflict: localConflict,
  });
}

function applyFailure(
  transaction: LocalStoreTransaction,
  failure: Readonly<SyncOperationFailure>,
): void {
  const operation = transaction.getOutboxOperation(failure.clientOperationId);
  if (operation === undefined) {
    return;
  }

  const status = failure.code === 'IDEMPOTENCY_KEY_REUSED' ? 'FAILED' : 'RETRYABLE_ERROR';
  transaction.updateOutboxOperation({
    ...operation,
    status,
    retryCount: operation.retryCount + 1,
    lastError: failure.code,
  });

  if (operation.entity !== undefined) {
    const entity = transaction.getEntity<JsonObject>(
      operation.entity.entityType,
      operation.entity.entityId,
    );
    if (entity !== undefined) {
      transaction.putEntity({ ...entity, syncStatus: 'ERROR' });
    }
  }
}

function hasOutstandingMutation(
  transaction: LocalStoreTransaction,
  entity: Readonly<{ entityType: string; entityId: string }>,
): boolean {
  return transaction.listOutboxOperations().some(
    (operation) =>
      operation.entity?.entityType === entity.entityType &&
      operation.entity.entityId === entity.entityId &&
      (operation.status === 'PENDING' || operation.status === 'RETRYABLE_ERROR'),
  );
}

function markAcknowledgedSnapshotSynced(
  transaction: LocalStoreTransaction,
  operationId: string,
): void {
  for (const snapshot of transaction.listStepSnapshots()) {
    if (snapshot.clientOperationId === operationId && snapshot.syncStatus === 'PENDING') {
      transaction.putStepSnapshot({ ...snapshot, syncStatus: 'SYNCED' });
    }
  }
}

function applyRemoteChange(
  transaction: LocalStoreTransaction,
  change: Readonly<RemoteSyncChange>,
): void {
  const stepSnapshot = parseRemoteStepSnapshot(change);
  if (stepSnapshot !== undefined) {
    const localSnapshot = transaction.getStepSnapshot(
      stepSnapshot.deviceId,
      stepSnapshot.date,
      stepSnapshot.source,
    );
    if (
      localSnapshot === undefined ||
      Date.parse(stepSnapshot.observedAt) > Date.parse(localSnapshot.observedAt)
    ) {
      transaction.putStepSnapshot(stepSnapshot);
    }
    return;
  }

  const localEntity = transaction.getEntity<JsonObject>(change.entityType, change.entityId);
  if (localEntity?.syncStatus === 'PENDING' || localEntity?.syncStatus === 'CONFLICT') {
    return;
  }

  if (localEntity !== undefined && localEntity.version > change.version) {
    return;
  }

  const data = asJsonObject(change.payload) ?? localEntity?.data ?? {};
  const remoteEntity: LocalEntity<JsonObject> = {
    entityType: change.entityType,
    entityId: change.entityId,
    version: change.version,
    data,
    syncStatus: 'SYNCED',
    isDeleted: change.operation === 'DELETE',
    ...(change.operation === 'DELETE' && change.changedAt !== undefined
      ? { deletedAt: change.changedAt }
      : {}),
  };
  transaction.putEntity(remoteEntity);
}

function parseRemoteStepSnapshot(
  change: Readonly<RemoteSyncChange>,
): LocalStepSnapshot | undefined {
  if (change.entityType !== 'pedometer_snapshots' || change.operation === 'DELETE') {
    return undefined;
  }

  const payload = asJsonObject(change.payload);
  if (payload === undefined) {
    return undefined;
  }

  const deviceId = readString(payload, 'device_id', 'deviceId');
  const date = readString(payload, 'date', 'progress_date');
  const source = readSystemStepSource(payload);
  const observedAt = readString(payload, 'observed_at', 'observedAt');
  const clientOperationId = readString(
    payload,
    'client_operation_id',
    'clientOperationId',
  );
  const steps = payload.steps;

  if (
    deviceId === undefined ||
    date === undefined ||
    source === undefined ||
    observedAt === undefined ||
    clientOperationId === undefined ||
    typeof steps !== 'number' ||
    !Number.isSafeInteger(steps) ||
    steps < 0 ||
    Number.isNaN(Date.parse(observedAt))
  ) {
    return undefined;
  }

  return {
    deviceId,
    date,
    source,
    steps,
    observedAt,
    clientOperationId,
    syncStatus: 'SYNCED',
  };
}

function readString(
  payload: Readonly<JsonObject>,
  primaryKey: string,
  alternateKey: string,
): string | undefined {
  const value = payload[primaryKey] ?? payload[alternateKey];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readSystemStepSource(
  payload: Readonly<JsonObject>,
): SystemStepSource | undefined {
  const value = payload.source;
  return value === 'IOS_CMPEDOMETER' ||
    value === 'ANDROID_STEP_COUNTER' ||
    value === 'APPLE_HEALTH' ||
    value === 'HEALTH_CONNECT'
    ? value
    : undefined;
}

function asJsonObject(value: JsonValue | undefined): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined;
}

function validateResponse(response: Readonly<SyncBatchResponse>): void {
  if (!Number.isSafeInteger(response.nextCursor) || response.nextCursor < 0) {
    throw new Error('Sync response nextCursor must be a non-negative integer.');
  }

  const allIds = [
    ...response.acknowledgedOperationIds,
    ...(response.conflicts ?? []).map((conflict) => conflict.clientOperationId),
    ...(response.failures ?? []).map((failure) => failure.clientOperationId),
  ];
  if (new Set(allIds).size !== allIds.length) {
    throw new Error('A sync response must not report one operation in multiple result sets.');
  }
}
