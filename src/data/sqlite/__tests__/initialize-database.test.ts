import { openDatabaseAsync } from 'expo-sqlite';

import { closeLoggerDatabase } from '../database/database-client';
import { initializeLoggerDatabase } from '../database/initialize-database';
import { FakeSqliteDatabase } from './fake-sqlite-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

const openDatabaseAsyncMock = jest.mocked(openDatabaseAsync);

describe('initializeLoggerDatabase', () => {
  beforeEach(async () => {
    openDatabaseAsyncMock.mockReset();
    await closeLoggerDatabase();
  });

  it('configures the connection and applies the initial schema migration', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await expect(initializeLoggerDatabase()).resolves.toMatchObject({ schemaVersion: 2 });
    expect(database.hasMetadataTable()).toBe(true);
    expect(database.getAppliedVersions()).toEqual([1, 2]);
  });

  it('is safe to initialize more than once', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await initializeLoggerDatabase();
    await expect(initializeLoggerDatabase()).resolves.toMatchObject({ schemaVersion: 2 });
    expect(openDatabaseAsyncMock).toHaveBeenCalledTimes(1);
    expect(
      database.statements.filter((sql) => sql.includes('CREATE TABLE categories')).length,
    ).toBe(1);
  });
});
