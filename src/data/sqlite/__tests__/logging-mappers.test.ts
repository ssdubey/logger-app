import { PersistenceError } from '../../../domain/ports';
import { mapDailyActivityEntryRow } from '../mappers/daily-log-mapper';
import { mapDailyEntryFieldSnapshotRow } from '../mappers/field-snapshot-mapper';
import { mapSessionValueRow } from '../mappers/session-value-mapper';

describe('daily log and session row mappers', () => {
  it('maps a daily entry including category path JSON and boolean flags', () => {
    expect(
      mapDailyActivityEntryRow({
        id: 'entry-1',
        activity_id: 'activity-1',
        log_date: '2026-12-30',
        source: 'scheduled',
        is_enabled: 0,
        activity_name_snapshot: 'Run',
        category_path_snapshot_json: JSON.stringify([
          { categoryId: 'category-1', name: 'Health', sortOrder: 1 },
        ]),
        manual_status_override: 'completed',
        manual_override_at: '2026-12-30T05:00:00.000Z',
        deleted_at: null,
        purge_after: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }),
    ).toMatchObject({
      isEnabled: false,
      categoryPathSnapshot: [{ categoryId: 'category-1', name: 'Health', sortOrder: 1 }],
      manualStatusOverride: 'completed',
    });
  });

  it('maps a numeric field snapshot unit', () => {
    expect(
      mapDailyEntryFieldSnapshotRow({
        id: 'snapshot-1',
        daily_entry_id: 'entry-1',
        tracking_field_id: 'field-1',
        field_name_snapshot: 'Distance',
        field_type: 'numeric',
        unit_kind: 'predefined',
        unit_code: 'length.metre',
        sort_order: 1,
      }).unit,
    ).toEqual({ kind: 'predefined', code: 'length.metre' });
  });

  it('maps session values without converting numeric milli to floating point', () => {
    expect(
      mapSessionValueRow({
        id: 'value-1',
        session_id: 'session-1',
        daily_entry_id: 'entry-1',
        field_snapshot_id: 'snapshot-1',
        value_type: 'numeric',
        bool_value: null,
        numeric_milli: 1500,
        text_value: null,
        time_seconds: null,
        unit_kind: 'custom',
        unit_code: 'laps',
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }).value,
    ).toEqual({ type: 'numeric', valueMilli: 1500, unit: { kind: 'custom', label: 'laps' } });
  });

  it('rejects a stored daily entry whose category path is not JSON', () => {
    expect(() =>
      mapDailyActivityEntryRow({
        id: 'entry-1',
        activity_id: 'activity-1',
        log_date: '2026-12-30',
        source: 'manual',
        is_enabled: 1,
        activity_name_snapshot: 'Run',
        category_path_snapshot_json: '{',
        manual_status_override: null,
        manual_override_at: null,
        deleted_at: null,
        purge_after: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }),
    ).toThrow(PersistenceError);
  });
});
