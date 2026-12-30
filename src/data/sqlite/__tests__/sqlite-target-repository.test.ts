import type {
  Activity,
  DailyTargetOverride,
  Target,
  TrackingField,
} from '../../../domain/entities';
import { TargetType, TrackingFieldType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { SqliteTargetRepository } from '../repositories/sqlite-target-repository';
import {
  CREATED_AT,
  LATER_UPDATED_AT,
  LOG_DATE,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

function activity(): Activity {
  return {
    id: 'activity-1',
    categoryId: null,
    name: 'Run',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function field(): TrackingField {
  return {
    id: 'field-1',
    activityId: 'activity-1',
    name: 'Distance',
    fieldType: TrackingFieldType.NUMERIC,
    unit: { kind: 'predefined', code: 'length.metre' },
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function target(overrides: Partial<Target> & Pick<Target, 'id' | 'targetType' | 'value'>): Target {
  return {
    trackingFieldId: 'field-1',
    effectiveFrom: '2026-12-01',
    effectiveTo: '2026-12-31',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function override(
  overrides: Partial<DailyTargetOverride> & Pick<DailyTargetOverride, 'id'>,
): DailyTargetOverride {
  return {
    trackingFieldId: 'field-1',
    logDate: LOG_DATE,
    value: { type: 'boolean', value: false },
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteTargetRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
    await harness.activities.save(activity());
    await harness.trackingFields.save(field());
  });

  afterEach(() => {
    harness.close();
  });

  it('round-trips Boolean, numeric and time targets with exact milli precision', async () => {
    const booleanTarget = target({
      id: 'target-boolean',
      targetType: TargetType.BOOLEAN,
      value: { type: 'boolean', value: false },
    });
    const numericTarget = target({
      id: 'target-numeric',
      targetType: TargetType.NUMERIC,
      value: {
        type: 'numeric',
        valueMilli: -1250,
        unit: { kind: 'custom', label: 'laps' },
      },
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
    });
    const timeTarget = target({
      id: 'target-time',
      targetType: TargetType.TIME,
      value: { type: 'time', valueSeconds: 90 },
      effectiveFrom: '2027-02-01',
      effectiveTo: null,
    });

    await harness.targets.saveTarget(booleanTarget);
    await harness.targets.saveTarget(numericTarget);
    await harness.targets.saveTarget(timeTarget);

    await expect(harness.targets.findTargetById(booleanTarget.id)).resolves.toEqual(booleanTarget);
    await expect(harness.targets.findTargetById(numericTarget.id)).resolves.toEqual(numericTarget);
    await expect(harness.targets.findTargetById(timeTarget.id)).resolves.toEqual(timeTarget);
    await expect(harness.targets.findTargetById('missing')).resolves.toBeNull();
    await expect(harness.targets.listTargetsByField('field-1')).resolves.toEqual([
      booleanTarget,
      numericTarget,
      timeTarget,
    ]);
  });

  it('finds the target effective on start and end boundaries', async () => {
    const current = target({
      id: 'target-current',
      targetType: TargetType.NUMERIC,
      value: {
        type: 'numeric',
        valueMilli: 5000,
        unit: { kind: 'predefined', code: 'length.metre' },
      },
    });
    await harness.targets.saveTarget(current);

    await expect(harness.targets.findTargetEffectiveOn('field-1', '2026-12-01')).resolves.toEqual(
      current,
    );
    await expect(harness.targets.findTargetEffectiveOn('field-1', '2026-12-31')).resolves.toEqual(
      current,
    );
    await expect(
      harness.targets.findTargetEffectiveOn('field-1', '2026-11-30'),
    ).resolves.toBeNull();
    await expect(
      harness.targets.findTargetEffectiveOn('field-1', '2027-01-01'),
    ).resolves.toBeNull();
  });

  it('updates a target without losing stored fields', async () => {
    await harness.targets.saveTarget(
      target({
        id: 'target-1',
        targetType: TargetType.BOOLEAN,
        value: { type: 'boolean', value: true },
      }),
    );

    const updated = target({
      id: 'target-1',
      targetType: TargetType.TIME,
      value: { type: 'time', valueSeconds: 45 },
      effectiveTo: null,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.targets.saveTarget(updated);

    await expect(harness.targets.findTargetById('target-1')).resolves.toEqual(updated);
  });

  it('round-trips Boolean, numeric, time and removed overrides', async () => {
    const booleanOverride = override({
      id: 'override-boolean',
      logDate: '2026-12-28',
      value: { type: 'boolean', value: true },
    });
    const numericOverride = override({
      id: 'override-numeric',
      logDate: '2026-12-29',
      value: {
        type: 'numeric',
        valueMilli: 0,
        unit: { kind: 'predefined', code: 'length.kilometre' },
      },
    });
    const timeOverride = override({
      id: 'override-time',
      logDate: '2026-12-30',
      value: { type: 'time', valueSeconds: 30 },
    });
    const removed = override({
      id: 'override-removed',
      logDate: '2026-12-31',
      value: null,
    });

    await harness.targets.saveOverride(booleanOverride);
    await harness.targets.saveOverride(numericOverride);
    await harness.targets.saveOverride(timeOverride);
    await harness.targets.saveOverride(removed);

    await expect(harness.targets.findOverride('field-1', '2026-12-28')).resolves.toEqual(
      booleanOverride,
    );
    await expect(harness.targets.findOverride('field-1', '2026-12-31')).resolves.toEqual(removed);
    await expect(harness.targets.findOverride('field-1', '2026-12-01')).resolves.toBeNull();
    await expect(harness.targets.listOverridesByField('field-1')).resolves.toEqual([
      booleanOverride,
      numericOverride,
      timeOverride,
      removed,
    ]);
  });

  it('enforces override uniqueness by field and date', async () => {
    await harness.targets.saveOverride(override({ id: 'override-1' }));

    await expect(
      harness.targets.saveOverride(override({ id: 'override-2', logDate: LOG_DATE })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a numeric target outside the stored milli range', async () => {
    await expect(
      harness.database.runAsync(
        `INSERT INTO targets (
          id, tracking_field_id, effective_from, effective_to, target_type,
          bool_target, numeric_milli, unit_kind, unit_code, time_seconds,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'target-range',
          'field-1',
          '2026-12-01',
          null,
          'numeric',
          null,
          9_000_000_000_000_001,
          'none',
          null,
          null,
          CREATED_AT,
          UPDATED_AT,
        ],
      ),
    ).rejects.toThrow(/CHECK constraint failed/);
  });

  it('translates missing records, foreign keys and CHECK constraints', async () => {
    await expect(
      harness.targets.saveTarget(
        target({
          id: 'target-orphan',
          trackingFieldId: 'missing-field',
          targetType: TargetType.BOOLEAN,
          value: { type: 'boolean', value: true },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);

    await expect(
      harness.targets.saveTarget(
        target({
          id: 'target-range',
          targetType: TargetType.BOOLEAN,
          value: { type: 'boolean', value: true },
          effectiveFrom: '2026-12-31',
          effectiveTo: '2026-12-01',
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteTargetRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('database is locked');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(
      repository.saveTarget(
        target({
          id: 'target-1',
          targetType: TargetType.BOOLEAN,
          value: { type: 'boolean', value: true },
        }),
      ),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save target "target-1".',
      }),
    );
  });
});
