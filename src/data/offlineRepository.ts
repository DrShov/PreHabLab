import type { LocalStore } from './localStore';
import { createSyncOutboxOperation, InvalidSyncOperationError } from '../domain/sync/outbox';
import type {
  JsonObject,
  JsonValue,
  LocalEntity,
  SyncOperationInput,
} from '../domain/sync/types';

export interface LocalEntityMutation<TData extends JsonObject> {
  readonly entityType: string;
  readonly entityId: string;
  readonly data: TData;
  readonly baseVersion: number;
  readonly isDeleted?: boolean;
  readonly deletedAt?: string;
  readonly operation: Omit<SyncOperationInput<JsonValue>, 'baseVersion' | 'entity'>;
}

/**
 * Atomically writes an optimistic local entity and its outbox operation. The
 * transaction rolls back both changes if validation or idempotency fails.
 */
export class OfflineEntityRepository {
  public constructor(private readonly store: LocalStore) {}

  public saveMutation<TData extends JsonObject>(
    mutation: Readonly<LocalEntityMutation<TData>>,
  ): LocalEntity<TData> {
    validateMutation(mutation);

    return this.store.transaction((transaction) => {
      const existing = transaction.getEntity<TData>(
        mutation.entityType,
        mutation.entityId,
      );
      validateBaseVersion(existing, mutation.baseVersion);

      const operation = createSyncOutboxOperation({
        ...mutation.operation,
        baseVersion: mutation.baseVersion,
        entity: { entityType: mutation.entityType, entityId: mutation.entityId },
      });
      const existingOperation = transaction.getOutboxOperation(operation.clientOperationId);
      if (existingOperation !== undefined) {
        transaction.putOutboxOperation(operation);
        if (existing === undefined) {
          throw new InvalidSyncOperationError(
            'An existing outbox operation must have its local entity.',
          );
        }
        return existing;
      }

      const entity: LocalEntity<TData> = {
        entityType: mutation.entityType,
        entityId: mutation.entityId,
        version: existing?.version ?? 0,
        data: mutation.data,
        syncStatus: 'PENDING',
        isDeleted: mutation.isDeleted ?? false,
        ...(mutation.deletedAt === undefined ? {} : { deletedAt: mutation.deletedAt }),
      };

      transaction.putOutboxOperation(operation);
      transaction.putEntity(entity);
      return entity;
    });
  }
}

function validateMutation<TData extends JsonObject>(
  mutation: Readonly<LocalEntityMutation<TData>>,
): void {
  if (mutation.entityType.trim().length === 0 || mutation.entityId.trim().length === 0) {
    throw new InvalidSyncOperationError('A local entity mutation requires a type and id.');
  }

  if (!Number.isSafeInteger(mutation.baseVersion) || mutation.baseVersion < 0) {
    throw new InvalidSyncOperationError('Entity baseVersion must be a non-negative integer.');
  }
}

function validateBaseVersion<TData extends JsonObject>(
  existing: LocalEntity<TData> | undefined,
  baseVersion: number,
): void {
  if (existing === undefined && baseVersion !== 0) {
    throw new InvalidSyncOperationError('New entities must use baseVersion 0.');
  }

  if (existing !== undefined && existing.version !== baseVersion) {
    throw new InvalidSyncOperationError(
      `Entity mutation baseVersion ${baseVersion} does not match local version ${existing.version}.`,
    );
  }
}
