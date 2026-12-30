jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ActivitiesScreen from '@/app/(tabs)/activities';
import type { Activity, Category } from '@/domain/entities';
import { strings } from '@/localization';
import { AppDependenciesProvider, type AppDependencies } from '@/providers';

const TIMESTAMP = '2026-12-30T00:00:00.000Z';

function createDependencies(options: {
  categories?: readonly Category[];
  activities?: readonly Activity[];
  loadError?: Error;
}): AppDependencies {
  const listChildren = options.loadError
    ? jest.fn().mockRejectedValue(options.loadError)
    : jest.fn().mockResolvedValue(options.categories ?? []);
  const listByCategory = options.loadError
    ? jest.fn().mockRejectedValue(options.loadError)
    : jest.fn().mockResolvedValue(options.activities ?? []);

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
  it('renders loading then empty state when no records exist', async () => {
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
      expect(screen.getByText(strings.activities.emptyDescription)).toBeTruthy();
    });
  });

  it('renders root categories and root activities when loaded', async () => {
    const initialize = jest.fn().mockResolvedValue(
      createDependencies({
        categories: [
          {
            id: 'cat-1',
            parentId: null,
            name: 'Fitness',
            sortOrder: 0,
            archivedAt: null,
            deletedAt: null,
            createdAt: TIMESTAMP,
            updatedAt: TIMESTAMP,
          },
        ],
        activities: [
          {
            id: 'act-1',
            categoryId: null,
            name: 'Water Intake',
            sortOrder: 0,
            archivedAt: null,
            deletedAt: null,
            createdAt: TIMESTAMP,
            updatedAt: TIMESTAMP,
          },
        ],
      }),
    );

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <ActivitiesScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(strings.activities.categoriesSection)).toBeTruthy();
      expect(screen.getByText('Fitness')).toBeTruthy();
      expect(screen.getByText(strings.activities.activitiesSection)).toBeTruthy();
      expect(screen.getByText('Water Intake')).toBeTruthy();
    });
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
