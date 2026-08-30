import { assertClientOperationId, InvalidSyncOperationError } from './outbox';
import { sha256Payload } from './canonicalJson';
import type { SyncBatchRequest, SyncOutboxOperation } from './types';

const SENDABLE_STATUSES = new Set(['PENDING', 'RETRYABLE_ERROR']);

/**
 * Builds the wire body for POST /sync/batch. Operations are ordered by their
 * durable creation timestamp and UUID, so retries have an identical order.
 */
export function buildSyncBatchRequest(input: {
  readonly deviceId: string;
  readonly cursor: number;
  readonly operations: readonly SyncOutboxOperation[];
}): SyncBatchRequest {
  assertClientOperationId(input.deviceId);
  if (!Number.isSafeInteger(input.cursor) || input.cursor < 0) {
    throw new InvalidSyncOperationError('Sync cursor must be a non-negative integer.');
  }

  const operations = input.operations
    .filter((operation) => SENDABLE_STATUSES.has(operation.status))
    .slice()
    .sort(compareOperations)
    .map((operation) => {
      assertClientOperationId(operation.clientOperationId);
      if (sha256Payload(operation.payload) !== operation.payloadHash) {
        throw new InvalidSyncOperationError(
          `Payload hash mismatch for ${operation.clientOperationId}.`,
        );
      }

      return {
        client_operation_id: operation.clientOperationId,
        type: operation.type,
        ...(operation.baseVersion === undefined
          ? {}
          : { base_version: operation.baseVersion }),
        payload: operation.payload,
      };
    });

  return {
    device_id: input.deviceId,
    cursor: input.cursor,
    operations,
  };
}

function compareOperations(
  left: Readonly<SyncOutboxOperation>,
  right: Readonly<SyncOutboxOperation>,
): number {
  const createdAtComparison = left.createdAt.localeCompare(right.createdAt);
  return createdAtComparison !== 0
    ? createdAtComparison
    : left.clientOperationId.localeCompare(right.clientOperationId);
}
