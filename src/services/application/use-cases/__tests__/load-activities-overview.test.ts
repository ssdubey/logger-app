import type { Activity, Category } from '../../../../domain/entities';
import { loadActivitiesOverview } from '../load-activities-overview';

const TIMESTAMP = '2026-12-30T00:00:00.000Z';

function category(id: string, name: string): Category {
  return {
    id,
    parentId: null,
    name,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

function activity(id: string, name: string): Activity {
  return {
    id,
    categoryId: null,
    name,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

describe('loadActivitiesOverview', () => {
  it('loads root categories and root activities from repositories', async () => {
    const listChildren = jest.fn().mockResolvedValue([category('cat-1', 'Health')]);
    const listByCategory = jest.fn().mockResolvedValue([activity('act-1', 'Hydration')]);

    const result = await loadActivitiesOverview({
      categories: {
        findById: jest.fn(),
        listChildren,
        listArchived: jest.fn(),
        listDeleted: jest.fn(),
        save: jest.fn(),
      },
      activities: {
        findById: jest.fn(),
        listByCategory,
        listArchived: jest.fn(),
        listDeleted: jest.fn(),
        save: jest.fn(),
      },
    });

    expect(listChildren).toHaveBeenCalledWith(null);
    expect(listByCategory).toHaveBeenCalledWith(null);
    expect(result.rootCategories.map((item) => item.name)).toEqual(['Health']);
    expect(result.rootActivities.map((item) => item.name)).toEqual(['Hydration']);
  });
});
