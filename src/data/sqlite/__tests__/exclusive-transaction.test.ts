import { openDatabaseAsync } from 'expo-sqlite';

import { withConfiguredExclusiveTransactionAsync } from '../database/exclusive-transaction';
import { FakeSqliteDatabase } from './fake-sqlite-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

const openDatabaseAsyncMock = jest.mocked(openDatabaseAsync);

describe('withConfiguredExclusiveTransactionAsync', () => {
  beforeEach(() => {
    openDatabaseAsyncMock.mockReset();
  });

  it('enables foreign keys before beginning the exclusive transaction', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await withConfiguredExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync('SELECT 1;');
    });

    expect(openDatabaseAsyncMock).toHaveBeenCalledWith('logger.db', { useNewConnection: true });

    const foreignKeyIndex = database.statements.findIndex((sql) =>
      sql.includes('PRAGMA foreign_keys = ON'),
    );
    const beginIndex = database.statements.findIndex((sql) =>
      sql.trim().toUpperCase().startsWith('BEGIN'),
    );
    const commitIndex = database.statements.findIndex((sql) =>
      sql.trim().toUpperCase().startsWith('COMMIT'),
    );

    expect(foreignKeyIndex).toBeGreaterThanOrEqual(0);
    expect(beginIndex).toBeGreaterThan(foreignKeyIndex);
    expect(commitIndex).toBeGreaterThan(beginIndex);
    expect(database.statements).toContain('CLOSE');
  });

  it('rolls back and preserves the original error', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await expect(
      withConfiguredExclusiveTransactionAsync(async () => {
        throw new Error('exclusive failed');
      }),
    ).rejects.toThrow('exclusive failed');

    expect(database.statements.some((sql) => sql.trim().toUpperCase().startsWith('ROLLBACK'))).toBe(
      true,
    );
    expect(database.statements).toContain('CLOSE');
  });
});
