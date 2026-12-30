import type { Activity, ActivitySchedule, ScheduleDateException } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteScheduleRepository } from '../repositories/sqlite-schedule-repository';
import {
  CREATED_AT,
  LATER_UPDATED_AT,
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

function schedule(
  overrides: Partial<ActivitySchedule> & Pick<ActivitySchedule, 'id'>,
): ActivitySchedule {
  return {
    activityId: 'activity-1',
    weekdays: [1, 3, 5],
    effectiveFrom: '2026-12-01',
    effectiveTo: '2026-12-31',
    isActive: true,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function exception(
  overrides: Partial<ScheduleDateException> & Pick<ScheduleDateException, 'id'>,
): ScheduleDateException {
  return {
    scheduleId: 'schedule-1',
    exceptionDate: '2026-12-25',
    isScheduled: false,
    ...overrides,
  };
}

describe('SqliteScheduleRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
    await harness.activities.save(activity());
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts, retrieves and updates a schedule including weekdays', async () => {
    const original = schedule({ id: 'schedule-1' });
    await harness.schedules.saveSchedule(original);

    await expect(harness.schedules.findScheduleById(original.id)).resolves.toEqual(original);
    await expect(harness.schedules.findScheduleById('missing')).resolves.toBeNull();

    const updated = schedule({
      id: 'schedule-1',
      weekdays: [2, 4, 6, 7],
      effectiveTo: null,
      isActive: false,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.schedules.saveSchedule(updated);

    await expect(harness.schedules.findScheduleById('schedule-1')).resolves.toEqual(updated);
  });

  it('lists multiple schedules and finds the active schedule effective on a date', async () => {
    const earlier = schedule({
      id: 'schedule-early',
      effectiveFrom: '2026-11-01',
      effectiveTo: '2026-11-30',
    });
    const current = schedule({
      id: 'schedule-current',
      effectiveFrom: '2026-12-01',
      effectiveTo: '2026-12-31',
    });
    const inactive = schedule({
      id: 'schedule-inactive',
      effectiveFrom: '2026-12-15',
      effectiveTo: null,
      isActive: false,
    });

    await harness.schedules.saveSchedule(earlier);
    await harness.schedules.saveSchedule(current);
    await harness.schedules.saveSchedule(inactive);

    await expect(harness.schedules.listSchedulesByActivity('activity-1')).resolves.toEqual([
      earlier,
      current,
      inactive,
    ]);
    await expect(
      harness.schedules.findScheduleEffectiveOn('activity-1', '2026-12-01'),
    ).resolves.toEqual(current);
    await expect(
      harness.schedules.findScheduleEffectiveOn('activity-1', '2026-12-31'),
    ).resolves.toEqual(current);
    await expect(
      harness.schedules.findScheduleEffectiveOn('activity-1', '2026-11-30'),
    ).resolves.toEqual(earlier);
    await expect(
      harness.schedules.findScheduleEffectiveOn('activity-1', '2027-01-01'),
    ).resolves.toBeNull();
  });

  it('inserts, updates, finds and deletes schedule exceptions', async () => {
    await harness.schedules.saveSchedule(schedule({ id: 'schedule-1' }));
    const original = exception({ id: 'exception-1' });

    await harness.schedules.saveException(original);
    await expect(harness.schedules.findException('schedule-1', '2026-12-25')).resolves.toEqual(
      original,
    );
    await expect(harness.schedules.listExceptions('schedule-1')).resolves.toEqual([original]);

    const updated = exception({ id: 'exception-1', isScheduled: true });
    await harness.schedules.saveException(updated);
    await expect(harness.schedules.findException('schedule-1', '2026-12-25')).resolves.toEqual(
      updated,
    );

    await harness.schedules.deleteException('exception-1');
    await expect(harness.schedules.findException('schedule-1', '2026-12-25')).resolves.toBeNull();
    await expect(harness.schedules.listExceptions('schedule-1')).resolves.toEqual([]);
  });

  it('rejects a second exception for the same schedule and date', async () => {
    await harness.schedules.saveSchedule(schedule({ id: 'schedule-1' }));
    await harness.schedules.saveException(exception({ id: 'exception-1' }));

    await expect(
      harness.schedules.saveException(exception({ id: 'exception-2', isScheduled: true })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects stored weekdays that are not valid JSON weekdays', async () => {
    await harness.schedules.saveSchedule(schedule({ id: 'schedule-1' }));
    await harness.database.runAsync(
      'UPDATE activity_schedules SET weekdays_json = ? WHERE id = ?',
      ['[1, 9]', 'schedule-1'],
    );

    await expect(harness.schedules.findScheduleById('schedule-1')).rejects.toBeInstanceOf(
      PersistenceError,
    );
  });

  it('translates a missing activity foreign key into PersistenceError', async () => {
    await expect(
      harness.schedules.saveSchedule(schedule({ id: 'schedule-orphan', activityId: 'missing' })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates invalid date-range and Boolean constraints into PersistenceError', async () => {
    await expect(
      harness.schedules.saveSchedule(
        schedule({
          id: 'schedule-range',
          effectiveFrom: '2026-12-31',
          effectiveTo: '2026-12-01',
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);

    await harness.schedules.saveSchedule(schedule({ id: 'schedule-1' }));
    await expect(
      harness.database.runAsync('UPDATE activity_schedules SET is_active = 2 WHERE id = ?', [
        'schedule-1',
      ]),
    ).rejects.toThrow(/CHECK constraint failed/);

    await harness.database.execAsync('PRAGMA ignore_check_constraints = ON;');
    await harness.database.runAsync('UPDATE activity_schedules SET is_active = 2 WHERE id = ?', [
      'schedule-1',
    ]);
    await expect(harness.schedules.findScheduleById('schedule-1')).rejects.toBeInstanceOf(
      PersistenceError,
    );
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteScheduleRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.saveSchedule(schedule({ id: 'schedule-1' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save schedule "schedule-1".',
      }),
    );
  });
});
