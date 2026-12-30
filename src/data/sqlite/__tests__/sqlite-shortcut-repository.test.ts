import type { Shortcut } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteShortcutRepository } from '../repositories/sqlite-shortcut-repository';
import {
  CREATED_AT,
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

function shortcut(overrides: Partial<Shortcut> & Pick<Shortcut, 'id'>): Shortcut {
  return {
    shortCode: 'WU',
    normalizedCode: 'wu',
    expandedText: 'warm up',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteShortcutRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts, retrieves, updates and deletes a shortcut', async () => {
    const original = shortcut({ id: 'shortcut-1' });
    await harness.shortcuts.save(original);

    await expect(harness.shortcuts.findById(original.id)).resolves.toEqual(original);
    await expect(harness.shortcuts.findByNormalizedCode('wu')).resolves.toEqual(original);
    await expect(harness.shortcuts.findById('missing')).resolves.toBeNull();
    await expect(harness.shortcuts.findByNormalizedCode('missing')).resolves.toBeNull();

    const updated = shortcut({
      id: 'shortcut-1',
      shortCode: 'wu',
      expandedText: 'Warm-up set',
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.shortcuts.save(updated);
    await expect(harness.shortcuts.findById('shortcut-1')).resolves.toEqual(updated);

    await harness.shortcuts.deleteById('shortcut-1');
    await expect(harness.shortcuts.findById('shortcut-1')).resolves.toBeNull();
  });

  it('lists shortcuts and enforces normalized-code uniqueness', async () => {
    const first = shortcut({ id: 'shortcut-1', shortCode: 'WU', normalizedCode: 'wu' });
    const second = shortcut({
      id: 'shortcut-2',
      shortCode: 'cd',
      normalizedCode: 'cd',
      expandedText: 'cool down',
    });

    await harness.shortcuts.save(first);
    await harness.shortcuts.save(second);

    await expect(harness.shortcuts.listAll()).resolves.toEqual([second, first]);
    await expect(
      harness.shortcuts.save(shortcut({ id: 'shortcut-3', shortCode: 'wu', normalizedCode: 'wu' })),
    ).rejects.toBeInstanceOf(PersistenceError);
    await expect(harness.shortcuts.findById('shortcut-1')).resolves.toEqual(first);
    await expect(harness.shortcuts.findById('shortcut-3')).resolves.toBeNull();
  });

  it('rejects an empty shortcut code', async () => {
    await expect(
      harness.shortcuts.save(
        shortcut({ id: 'shortcut-empty', shortCode: '  ', normalizedCode: 'wu' }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteShortcutRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('database is locked');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.save(shortcut({ id: 'shortcut-1' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save shortcut "shortcut-1".',
      }),
    );
  });
});
