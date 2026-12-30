import { PersistenceError } from '../../../domain/ports';
import { mapActivityRow } from '../mappers/activity-mapper';
import { mapCategoryRow } from '../mappers/category-mapper';
import { mapTrackingFieldRow } from '../mappers/tracking-field-mapper';

describe('organization row mappers', () => {
  it('maps a complete category row', () => {
    expect(
      mapCategoryRow({
        id: 'category-1',
        parent_id: null,
        name: 'Health',
        sort_order: 2,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }),
    ).toEqual({
      id: 'category-1',
      parentId: null,
      name: 'Health',
      sortOrder: 2,
      archivedAt: null,
      deletedAt: null,
      createdAt: '2026-12-30T04:00:00.000Z',
      updatedAt: '2026-12-30T05:00:00.000Z',
    });
  });

  it('maps a root activity row', () => {
    expect(
      mapActivityRow({
        id: 'activity-1',
        category_id: null,
        name: 'Walk',
        sort_order: 0,
        archived_at: '2026-12-30T06:00:00.000Z',
        deleted_at: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }).categoryId,
    ).toBeNull();
  });

  it('maps tracking-field units from stored kind and code', () => {
    expect(
      mapTrackingFieldRow({
        id: 'field-1',
        activity_id: 'activity-1',
        name: 'Distance',
        field_type: 'numeric',
        unit_kind: 'predefined',
        unit_code: 'length.metre',
        sort_order: 1,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }).unit,
    ).toEqual({ kind: 'predefined', code: 'length.metre' });

    expect(
      mapTrackingFieldRow({
        id: 'field-2',
        activity_id: 'activity-1',
        name: 'Reps',
        field_type: 'numeric',
        unit_kind: 'custom',
        unit_code: 'reps',
        sort_order: 2,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }).unit,
    ).toEqual({ kind: 'custom', label: 'reps' });
  });

  it('rejects stored tracking-field values that cannot form a domain entity', () => {
    expect(() =>
      mapTrackingFieldRow({
        id: 'field-1',
        activity_id: 'activity-1',
        name: 'Broken',
        field_type: 'unknown',
        unit_kind: 'none',
        unit_code: null,
        sort_order: 0,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-12-30T04:00:00.000Z',
        updated_at: '2026-12-30T05:00:00.000Z',
      }),
    ).toThrow(PersistenceError);
  });
});
