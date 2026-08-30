import type { LocalStore } from './localStore';
import {
  createSyncOutboxOperation,
  IdempotencyKeyReusedError,
  InvalidSyncOperationError,
} from '../domain/sync/outbox';
import type {
  JsonObject,
  LocalEntity,
  LocalStepSnapshot,
  SystemStepSource,
} from '../domain/sync/types';

export interface SystemStepSnapshotInput {
  readonly deviceId: string;
  readonly date: string;
  readonly source: SystemStepSource;
  readonly steps: number;
  readonly observedAt: string;
  readonly clientOperationId: string;
  readonly createdAt: string;
}

export interface ManualStepAdjustmentInput {
  readonly id: string;
  readonly date: string;
  readonly steps: number;
  readonly clientOperationId: string;
  readonly createdAt: string;
}

export interface DailyStepSummary {
  readonly date: string;
  readonly systemSteps: number;
  readonly systemStepsBySource: readonly {
    readonly source: SystemStepSource;
    readonly steps: number;
  }[];
  readonly manualSteps: number;
  readonly totalSteps: number;
}

export type RecordSystemSnapshotResult =
  | { readonly applied: true; readonly snapshot: LocalStepSnapshot }
  | { readonly applied: false; readonly snapshot: LocalStepSnapshot };

/**
 * Locally models pedometer readings as replaceable snapshots, never deltas.
 * It therefore cannot double-count a retry or a second device.
 */
export class StepsRepository {
  public constructor(private readonly store: LocalStore) {}

  public recordSystemSnapshot(
    input: Readonly<SystemStepSnapshotInput>,
  ): RecordSystemSnapshotResult {
    validateSnapshotInput(input);

    return this.store.transaction((transaction) => {
      const operation = createSyncOutboxOperation({
        clientOperationId: input.clientOperationId,
        type: 'PEDOMETER_SNAPSHOT',
        payload: {
          date: input.date,
          source: input.source,
          steps: input.steps,
          observed_at: input.observedAt,
        },
        createdAt: input.createdAt,
      });
      const existingOperation = transaction.getOutboxOperation(input.clientOperationId);
      if (existingOperation !== undefined) {
        transaction.putOutboxOperation(operation);
      }

      const current = transaction.getStepSnapshot(input.deviceId, input.date, input.source);
      if (current !== undefined) {
        assertSnapshotIdNotReused(current, input);
        if (Date.parse(current.observedAt) >= Date.parse(input.observedAt)) {
          return { applied: false, snapshot: current };
        }
      }

      const snapshot: LocalStepSnapshot = {
        deviceId: input.deviceId,
        date: input.date,
        source: input.source,
        steps: input.steps,
        observedAt: input.observedAt,
        clientOperationId: input.clientOperationId,
        syncStatus: 'PENDING',
      };

      transaction.putOutboxOperation(operation);
      transaction.putStepSnapshot(snapshot);
      return { applied: true, snapshot };
    });
  }

  public saveManualStepAdjustment(
    input: Readonly<ManualStepAdjustmentInput>,
  ): LocalEntity<JsonObject> {
    validateManualAdjustmentInput(input);

    return this.store.transaction((transaction) => {
      const existing = transaction.getEntity<JsonObject>('manual_steps', input.id);
      const baseVersion = existing?.version ?? 0;
      const operation = createSyncOutboxOperation({
        clientOperationId: input.clientOperationId,
        type: 'MANUAL_STEPS_UPSERT',
        baseVersion,
        entity: { entityType: 'manual_steps', entityId: input.id },
        payload: { id: input.id, date: input.date, steps: input.steps },
        createdAt: input.createdAt,
      });
      const entity: LocalEntity<JsonObject> = {
        entityType: 'manual_steps',
        entityId: input.id,
        version: existing?.version ?? 0,
        data: { date: input.date, steps: input.steps },
        syncStatus: 'PENDING',
        isDeleted: false,
      };

      transaction.putOutboxOperation(operation);
      transaction.putEntity(entity);
      return entity;
    });
  }

  public getDailyStepSummary(date: string): DailyStepSummary {
    validateDate(date);

    return this.store.transaction((transaction) => {
      const snapshots = transaction.listStepSnapshots(date);
      const systemStepsBySource = calculateSystemStepsBySource(snapshots);
      const systemSteps = systemStepsBySource.reduce(
        (maximum, entry) => Math.max(maximum, entry.steps),
        0,
      );
      const manualSteps = transaction
        .listEntities<JsonObject>('manual_steps')
        .filter((entity) => !entity.isDeleted && entity.data.date === date)
        .reduce((sum, entity) => sum + getManualStepCount(entity), 0);

      return {
        date,
        systemSteps,
        systemStepsBySource,
        manualSteps,
        totalSteps: systemSteps + manualSteps,
      };
    });
  }
}

function calculateSystemStepsBySource(
  snapshots: readonly LocalStepSnapshot[],
): DailyStepSummary['systemStepsBySource'] {
  const maximumBySource = new Map<SystemStepSource, number>();
  for (const snapshot of snapshots) {
    maximumBySource.set(
      snapshot.source,
      Math.max(maximumBySource.get(snapshot.source) ?? 0, snapshot.steps),
    );
  }

  return Array.from(maximumBySource, ([source, steps]) => ({ source, steps })).sort(
    (left, right) => left.source.localeCompare(right.source),
  );
}

function getManualStepCount(entity: LocalEntity<JsonObject>): number {
  const steps = entity.data.steps;
  return typeof steps === 'number' && Number.isSafeInteger(steps) && steps >= 0 ? steps : 0;
}

function assertSnapshotIdNotReused(
  current: Readonly<LocalStepSnapshot>,
  input: Readonly<SystemStepSnapshotInput>,
): void {
  if (
    current.clientOperationId === input.clientOperationId &&
    (current.steps !== input.steps || current.observedAt !== input.observedAt)
  ) {
    throw new IdempotencyKeyReusedError(input.clientOperationId);
  }
}

function validateSnapshotInput(input: Readonly<SystemStepSnapshotInput>): void {
  if (input.deviceId.trim().length === 0) {
    throw new InvalidSyncOperationError('A step snapshot requires a device id.');
  }
  validateDate(input.date);
  validateWholeNumber(input.steps, 'Snapshot steps');
  validateTimestamp(input.observedAt, 'observedAt');
  validateTimestamp(input.createdAt, 'createdAt');
}

function validateManualAdjustmentInput(input: Readonly<ManualStepAdjustmentInput>): void {
  if (input.id.trim().length === 0) {
    throw new InvalidSyncOperationError('A manual step adjustment requires an id.');
  }
  validateDate(input.date);
  validateWholeNumber(input.steps, 'Manual step count');
  validateTimestamp(input.createdAt, 'createdAt');
}

function validateDate(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new InvalidSyncOperationError('Progress date must use YYYY-MM-DD.');
  }
}

function validateWholeNumber(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InvalidSyncOperationError(`${label} must be a non-negative integer.`);
  }
}

function validateTimestamp(value: string, label: string): void {
  if (Number.isNaN(Date.parse(value))) {
    throw new InvalidSyncOperationError(`${label} must be a valid timestamp.`);
  }
}
