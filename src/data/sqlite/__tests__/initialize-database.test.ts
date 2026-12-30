import { openDatabaseAsync } from 'expo-sqlite';

import { closeLoggerDatabase, LOGGER_DATABASE_NAME } from '../database/database-client';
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
    expect(openDatabaseAsyncMock.mock.calls[0]).toEqual([LOGGER_DATABASE_NAME]);
    expect(
      openDatabaseAsyncMock.mock.calls.filter((call) => call[1]?.useNewConnection === true).length,
    ).toBeGreaterThan(0);
    expect(
      database.statements.filter((sql) => sql.includes('CREATE TABLE categories')).length,
    ).toBe(1);
  });
});
