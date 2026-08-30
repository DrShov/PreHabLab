/** JSON values accepted by the sync protocol and local persistence adapters. */
export type JsonPrimitive = boolean | number | string | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  readonly [key: string]: JsonValue;
}
export interface JsonArray extends ReadonlyArray<JsonValue> {}

export type SyncOperationStatus =
  | 'PENDING'
  | 'RETRYABLE_ERROR'
  | 'CONFLICT'
  | 'FAILED';

export type LocalEntitySyncStatus = 'PENDING' | 'SYNCED' | 'CONFLICT' | 'ERROR';

export interface EntityReference {
  readonly entityType: string;
  readonly entityId: string;
}

/**
 * A locally persisted editable record. `data` remains the user's draft when a
 * server version conflict is received; the competing server value is retained
 * separately in `conflict`.
 */
export interface LocalEntity<TData extends JsonObject = JsonObject>
  extends EntityReference {
  readonly version: number;
  readonly data: TData;
  readonly syncStatus: LocalEntitySyncStatus;
  readonly isDeleted: boolean;
  readonly deletedAt?: string;
  readonly conflict?: LocalEntityConflict;
}

export interface LocalEntityConflict {
  readonly clientOperationId: string;
  readonly baseVersion: number;
  readonly remoteVersion: number;
  readonly localDraft: JsonObject;
  readonly remoteEntity: JsonValue;
}

export type SystemStepSource =
  | 'IOS_CMPEDOMETER'
  | 'ANDROID_STEP_COUNTER'
  | 'APPLE_HEALTH'
  | 'HEALTH_CONNECT';

/** One latest system-pedometer aggregate per device, local date, and source. */
export interface LocalStepSnapshot {
  readonly deviceId: string;
  readonly date: string;
  readonly source: SystemStepSource;
  readonly steps: number;
  readonly observedAt: string;
  readonly clientOperationId: string;
  readonly syncStatus: LocalEntitySyncStatus;
}

/** A manual adjustment is deliberately independent from system snapshots. */
export interface LocalManualStepAdjustment {
  readonly id: string;
  readonly date: string;
  readonly steps: number;
  readonly version: number;
  readonly syncStatus: LocalEntitySyncStatus;
  readonly isDeleted: boolean;
  readonly deletedAt?: string;
}

/**
 * The durable local representation of one idempotent server operation.
 * `payloadHash` is SHA-256 over the canonical JSON payload and is never sent as
 * a replacement for the payload itself.
 */
export interface SyncOutboxOperation<TPayload extends JsonValue = JsonValue> {
  readonly clientOperationId: string;
  readonly type: string;
  readonly payload: TPayload;
  readonly payloadHash: string;
  readonly baseVersion?: number;
  readonly entity?: EntityReference;
  readonly createdAt: string;
  readonly retryCount: number;
  readonly status: SyncOperationStatus;
  readonly lastError?: string;
  readonly conflict?: SyncVersionConflict;
}

export interface SyncOperationInput<TPayload extends JsonValue = JsonValue> {
  readonly clientOperationId: string;
  readonly type: string;
  readonly payload: TPayload;
  readonly baseVersion?: number;
  readonly entity?: EntityReference;
  readonly createdAt: string;
}

export interface SyncApiOperation {
  readonly client_operation_id: string;
  readonly type: string;
  readonly base_version?: number;
  readonly payload: JsonValue;
}

/** Exact body shape for POST /sync/batch. */
export interface SyncBatchRequest {
  readonly device_id: string;
  readonly cursor: number;
  readonly operations: readonly SyncApiOperation[];
}

export interface RemoteSyncChange {
  readonly cursor: number;
  readonly entityType: string;
  readonly entityId: string;
  readonly operation: 'UPSERT' | 'DELETE';
  readonly version: number;
  readonly payload?: JsonValue;
  readonly changedAt?: string;
}

export interface SyncVersionConflict {
  readonly clientOperationId: string;
  readonly currentEntity: {
    readonly entityType: string;
    readonly entityId: string;
    readonly version: number;
    readonly payload: JsonValue;
    readonly isDeleted?: boolean;
  };
}

export interface SyncOperationFailure {
  readonly clientOperationId: string;
  readonly code: string;
  readonly message: string;
}

/**
 * A transport adapter maps HTTP responses, including HTTP 409, into this
 * platform-neutral shape. A batch may acknowledge some operations and report
 * a conflict for another one.
 */
export interface SyncBatchResponse {
  readonly acknowledgedOperationIds: readonly string[];
  readonly changes: readonly RemoteSyncChange[];
  readonly nextCursor: number;
  readonly conflicts?: readonly SyncVersionConflict[];
  readonly failures?: readonly SyncOperationFailure[];
}

/** Boundary for an HTTP client; this core intentionally provides no HTTP implementation. */
export interface SyncTransport {
  postSyncBatch(request: SyncBatchRequest): Promise<SyncBatchResponse>;
}
