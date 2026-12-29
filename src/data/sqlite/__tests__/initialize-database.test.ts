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

  it('configures the connection and reports schema version zero with no migrations', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await expect(initializeLoggerDatabase()).resolves.toMatchObject({ schemaVersion: 0 });
    expect(database.hasMetadataTable()).toBe(true);
  });

  it('is safe to initialize more than once', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    await initializeLoggerDatabase();
    await expect(initializeLoggerDatabase()).resolves.toMatchObject({ schemaVersion: 0 });
    expect(openDatabaseAsyncMock).toHaveBeenCalledTimes(1);
  });
});
