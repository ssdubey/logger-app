import type { UndoRecord } from '../../../domain/entities';
import { UndoOperationType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { SqliteUndoRepository } from '../repositories/sqlite-undo-repository';
import {
  CREATED_AT,
  openOrganizationTestDatabase,
  type OrganizationTestDatabase,
} from './organization-test-database';

function undo(
  overrides: Partial<UndoRecord> & Pick<UndoRecord, 'id' | 'sequenceNumber'>,
): UndoRecord {
  return {
    operationType: UndoOperationType.DELETE_ACTIVITY,
    payloadVersion: 1,
    summary: 'Deleted activity',
    payload: { activityId: 'activity-1' },
    createdAt: CREATED_AT,
    ...overrides,
  };
}

describe('SqliteUndoRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts, retrieves, updates and deletes an undo record', async () => {
    const original = undo({ id: 'undo-1', sequenceNumber: 1 });
    await harness.undo.save(original);

    await expect(harness.undo.findById(original.id)).resolves.toEqual(original);
    await expect(harness.undo.findById('missing')).resolves.toBeNull();

    const updated = undo({
      id: 'undo-1',
      sequenceNumber: 1,
      payloadVersion: 2,
      summary: 'Deleted activity and fields',
      payload: { activityId: 'activity-1', fieldIds: ['field-1'] },
    });
    await harness.undo.save(updated);
    await expect(harness.undo.findById('undo-1')).resolves.toEqual(updated);

    await harness.undo.deleteById('undo-1');
    await expect(harness.undo.findById('undo-1')).resolves.toBeNull();
  });

  it('lists records newest first by sequence number', async () => {
    const first = undo({ id: 'undo-1', sequenceNumber: 1 });
    const second = undo({
      id: 'undo-2',
      sequenceNumber: 2,
      operationType: UndoOperationType.TARGET_CHANGE,
      payload: ['target-1'],
    });

    await harness.undo.save(first);
    await harness.undo.save(second);

    await expect(harness.undo.listNewestFirst()).resolves.toEqual([second, first]);
  });

  it('rejects a second record with the same sequence number', async () => {
    await harness.undo.save(undo({ id: 'undo-1', sequenceNumber: 1 }));

    await expect(
      harness.undo.save(undo({ id: 'undo-2', sequenceNumber: 1 })),
    ).rejects.toBeInstanceOf(PersistenceError);
    await expect(harness.undo.findById('undo-1')).resolves.toEqual(
      undo({ id: 'undo-1', sequenceNumber: 1 }),
    );
    await expect(harness.undo.findById('undo-2')).resolves.toBeNull();
  });

  it('rejects a stored undo payload that is not valid JSON', async () => {
    await harness.database.runAsync(
      `INSERT INTO undo_records (
        id, sequence_number, operation_type, payload_version, summary, payload_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['undo-broken', 1, 'delete-activity', 1, 'Broken', '{', CREATED_AT],
    );

    await expect(harness.undo.findById('undo-broken')).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates invalid operation types and CHECK constraints', async () => {
    await expect(
      harness.undo.save(
        undo({
          id: 'undo-invalid',
          sequenceNumber: 1,
          operationType: 'not-an-operation' as UndoRecord['operationType'],
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);

    await expect(
      harness.undo.save(undo({ id: 'undo-zero', sequenceNumber: 0 })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteUndoRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('database is locked');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.save(undo({ id: 'undo-1', sequenceNumber: 1 }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save undo record "undo-1".',
      }),
    );
  });
});
