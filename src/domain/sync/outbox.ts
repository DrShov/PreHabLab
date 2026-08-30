import { sha256Payload } from './canonicalJson';
import type {
  EntityReference,
  JsonValue,
  SyncOperationInput,
  SyncOutboxOperation,
} from './types';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class InvalidSyncOperationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidSyncOperationError';
  }
}

export class IdempotencyKeyReusedError extends Error {
  public readonly code = 'IDEMPOTENCY_KEY_REUSED';

  public constructor(clientOperationId: string) {
    super(
      `client_operation_id ${clientOperationId} is already associated with a different payload.`,
    );
    this.name = 'IdempotencyKeyReusedError';
  }
}

export function createSyncOutboxOperation<TPayload extends JsonValue>(
  input: SyncOperationInput<TPayload>,
): SyncOutboxOperation<TPayload> {
  validateOperationInput(input);

  return {
    clientOperationId: input.clientOperationId,
    type: input.type,
    payload: input.payload,
    payloadHash: sha256Payload(input.payload),
    ...(input.baseVersion === undefined ? {} : { baseVersion: input.baseVersion }),
    ...(input.entity === undefined ? {} : { entity: input.entity }),
    createdAt: input.createdAt,
    retryCount: 0,
    status: 'PENDING',
  };
}

export function assertClientOperationId(value: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new InvalidSyncOperationError('client_operation_id must be a UUID.');
  }
}

export function isSameOperationDefinition(
  existing: Readonly<SyncOutboxOperation>,
  candidate: Readonly<SyncOutboxOperation>,
): boolean {
  return (
    existing.type === candidate.type &&
    existing.baseVersion === candidate.baseVersion &&
    existing.payloadHash === candidate.payloadHash &&
    areEqualEntityReferences(existing.entity, candidate.entity)
  );
}

export function assertCompatibleOperationReuse(
  existing: Readonly<SyncOutboxOperation>,
  candidate: Readonly<SyncOutboxOperation>,
): void {
  if (existing.payloadHash !== candidate.payloadHash) {
    throw new IdempotencyKeyReusedError(candidate.clientOperationId);
  }

  if (!isSameOperationDefinition(existing, candidate)) {
    throw new InvalidSyncOperationError(
      'client_operation_id cannot be reused with a different type, baseVersion, or entity.',
    );
  }
}

function validateOperationInput(input: Readonly<SyncOperationInput>): void {
  assertClientOperationId(input.clientOperationId);

  if (input.type.trim().length === 0) {
    throw new InvalidSyncOperationError('Sync operation type must not be empty.');
  }

  if (
    input.baseVersion !== undefined &&
    (!Number.isSafeInteger(input.baseVersion) || input.baseVersion < 0)
  ) {
    throw new InvalidSyncOperationError('baseVersion must be a non-negative integer.');
  }

  if (Number.isNaN(Date.parse(input.createdAt))) {
    throw new InvalidSyncOperationError('createdAt must be a valid timestamp.');
  }

  if (input.entity !== undefined) {
    validateEntityReference(input.entity);
  }
}

function validateEntityReference(reference: Readonly<EntityReference>): void {
  if (reference.entityType.trim().length === 0 || reference.entityId.trim().length === 0) {
    throw new InvalidSyncOperationError('An entity reference must contain a type and id.');
  }
}

function areEqualEntityReferences(
  left: Readonly<EntityReference> | undefined,
  right: Readonly<EntityReference> | undefined,
): boolean {
  return (
    left?.entityType === right?.entityType && left?.entityId === right?.entityId
  );
}
