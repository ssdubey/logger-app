import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ActivitiesScreen from '@/app/(tabs)/activities';
import type { Activity, Category } from '@/domain/entities';
import { strings } from '@/localization';
import { AppDependenciesProvider, type AppDependencies } from '@/providers';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
}));

const TIMESTAMP = '2026-12-30T00:00:00.000Z';

function createDependencies(options: {
  categoriesByParent?: Record<string, readonly Category[]>;
  activitiesByCategory?: Record<string, readonly Activity[]>;
}): AppDependencies {
  const listChildren = jest.fn(async (parentId: string | null) => {
    return options.categoriesByParent?.[parentId ?? 'root'] ?? [];
  });
  const listByCategory = jest.fn(async (categoryId: string | null) => {
    return options.activitiesByCategory?.[categoryId ?? 'root'] ?? [];
  });

  return {
    repositories: {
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
    } as unknown as AppDependencies['repositories'],
    transactions: { run: jest.fn() },
    idGenerator: { generate: () => '00000000-0000-4000-8000-000000000001' },
    schemaVersion: 2,
  };
}

describe('ActivitiesScreen', () => {
  beforeEach(() => {
    mockPush.mockReset();
  });

  it('renders loading then empty state with create actions when no records exist', async () => {
    let resolveInit: (value: AppDependencies) => void = () => undefined;
    const initPromise = new Promise<AppDependencies>((resolve) => {
      resolveInit = resolve;
    });
    const initialize = jest.fn().mockReturnValue(initPromise);

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <ActivitiesScreen />
      </AppDependenciesProvider>,
    );

    expect(screen.getByText(strings.activities.loading)).toBeTruthy();

    resolveInit(createDependencies({}));

    await waitFor(() => {
      expect(screen.getByText(strings.activities.emptyTitle)).toBeTruthy();
      expect(screen.getByText(`+ ${strings.activities.addCategory}`)).toBeTruthy();
      expect(screen.getByText(`+ ${strings.activities.addActivity}`)).toBeTruthy();
    });

    await fireEvent.press(screen.getByText(`+ ${strings.activities.addCategory}`));
    expect(mockPush).toHaveBeenCalledWith('/category-form');
  });

  it('renders nested categories and activities and opens edit forms', async () => {
    const initialize = jest.fn().mockResolvedValue(
      createDependencies({
        categoriesByParent: {
          root: [
            {
              id: 'cat-1',
              parentId: null,
              name: 'Health',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
          'cat-1': [
            {
              id: 'cat-2',
              parentId: 'cat-1',
              name: 'Cardio',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
        },
        activitiesByCategory: {
          'cat-2': [
            {
              id: 'act-1',
              categoryId: 'cat-2',
              name: 'Running',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
          root: [
            {
              id: 'act-2',
              categoryId: null,
              name: 'Water Intake',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
        },
      }),
    );

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <ActivitiesScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Health')).toBeTruthy();
      expect(screen.getByText('Cardio')).toBeTruthy();
      expect(screen.getByText('Running')).toBeTruthy();
      expect(screen.getByText('Water Intake')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Running'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/activity-form', params: { id: 'act-1' } });
  });

  it('supports expanding/collapsing categories and switching to flat view', async () => {
    const initialize = jest.fn().mockResolvedValue(
      createDependencies({
        categoriesByParent: {
          root: [
            {
              id: 'cat-1',
              parentId: null,
              name: 'Health',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
          'cat-1': [
            {
              id: 'cat-2',
              parentId: 'cat-1',
              name: 'Cardio',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
        },
        activitiesByCategory: {
          'cat-2': [
            {
              id: 'act-1',
              categoryId: 'cat-2',
              name: 'Running',
              sortOrder: 0,
              archivedAt: null,
              deletedAt: null,
              createdAt: TIMESTAMP,
              updatedAt: TIMESTAMP,
            },
          ],
        },
      }),
    );

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <ActivitiesScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Cardio')).toBeTruthy();
      expect(screen.getByText('Running')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByRole('button', { name: `${strings.activities.collapse} Health` }),
    );
    expect(screen.queryByText('Cardio')).toBeNull();
    expect(screen.queryByText('Running')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: `${strings.activities.expand} Health` }),
    );
    expect(screen.getByText('Cardio')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: strings.activities.flatView }));
    expect(screen.getByText('Activity · Health / Cardio')).toBeTruthy();
  });

  it('renders error state on database init failure and retries cleanly', async () => {
    const initialize = jest
      .fn()
      .mockRejectedValueOnce(new Error('sqlite open failed'))
      .mockResolvedValueOnce(createDependencies({}));

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <ActivitiesScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(strings.activities.errorTitle)).toBeTruthy();
      expect(screen.getByText('sqlite open failed')).toBeTruthy();
    });

    await fireEvent.press(screen.getByRole('button', { name: strings.activities.retry }));

    await waitFor(() => {
      expect(screen.getByText(strings.activities.emptyTitle)).toBeTruthy();
    });
    expect(initialize).toHaveBeenCalledTimes(2);
  });
});
