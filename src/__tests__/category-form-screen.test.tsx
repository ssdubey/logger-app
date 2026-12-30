import { render, screen, waitFor } from '@testing-library/react-native';

import CategoryFormScreen from '@/app/category-form';
import type { Category } from '@/domain/entities';
import { strings } from '@/localization';
import { AppDependenciesProvider, type AppDependencies } from '@/providers';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

let mockParams: { id?: string; parentId?: string } = {};
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

const TIMESTAMP = '2026-12-30T00:00:00.000Z';

function category(id: string, name: string, parentId: string | null): Category {
  return {
    id,
    parentId,
    name,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

function createDependencies(categories: readonly Category[]): AppDependencies {
  return {
    repositories: {
      categories: {
        findById: jest.fn(async (id: string) => categories.find((c) => c.id === id) ?? null),
        listChildren: jest.fn(async (parentId: string | null) =>
          categories.filter((c) => c.parentId === parentId),
        ),
        listArchived: jest.fn(),
        listDeleted: jest.fn(),
        save: jest.fn(),
      },
      activities: {
        findById: jest.fn(),
        listByCategory: jest.fn().mockResolvedValue([]),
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

describe('CategoryFormScreen parent selection', () => {
  const categories = [
    category('cat-health', 'Health', null),
    category('cat-cardio', 'Cardio', 'cat-health'),
    category('cat-hiit', 'HIIT', 'cat-cardio'),
    category('cat-life', 'Lifestyle', null),
  ];

  it('excludes the edited category and its descendants from available parents', async () => {
    mockParams = { id: 'cat-health' };
    const initialize = jest.fn().mockResolvedValue(createDependencies(categories));

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <CategoryFormScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(strings.activities.categoryForm.rootOption)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Lifestyle' })).toBeTruthy();
    });

    expect(screen.queryByRole('button', { name: 'Health' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cardio' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'HIIT' })).toBeNull();
  });

  it('shows all active categories as parent options when creating a new category', async () => {
    mockParams = {};
    const initialize = jest.fn().mockResolvedValue(createDependencies(categories));

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <CategoryFormScreen />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Health' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Cardio' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'HIIT' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Lifestyle' })).toBeTruthy();
    });
  });
});
