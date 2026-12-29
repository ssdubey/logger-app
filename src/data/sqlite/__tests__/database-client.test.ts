import { openDatabaseAsync } from 'expo-sqlite';

import {
  closeLoggerDatabase,
  getLoggerDatabase,
  LOGGER_DATABASE_NAME,
} from '../database/database-client';
import { DatabaseInitializationError } from '../database/errors';
import { FakeSqliteDatabase } from './fake-sqlite-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

const openDatabaseAsyncMock = jest.mocked(openDatabaseAsync);

describe('getLoggerDatabase', () => {
  beforeEach(async () => {
    openDatabaseAsyncMock.mockReset();
    await closeLoggerDatabase();
  });

  it('opens the stable Logger database filename once', async () => {
    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );

    const first = await getLoggerDatabase();
    const second = await getLoggerDatabase();

    expect(first).toBe(database);
    expect(second).toBe(database);
    expect(openDatabaseAsyncMock).toHaveBeenCalledTimes(1);
    expect(openDatabaseAsyncMock).toHaveBeenCalledWith(LOGGER_DATABASE_NAME);
  });

  it('surfaces open failures', async () => {
    openDatabaseAsyncMock.mockRejectedValue(new Error('native open failed'));

    await expect(getLoggerDatabase()).rejects.toBeInstanceOf(DatabaseInitializationError);
  });

  it('can reopen the database after it is closed', async () => {
    const first = new FakeSqliteDatabase();
    const second = new FakeSqliteDatabase();
    openDatabaseAsyncMock
      .mockResolvedValueOnce(first as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>)
      .mockResolvedValueOnce(second as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>);

    await getLoggerDatabase();
    await closeLoggerDatabase();
    const reopened = await getLoggerDatabase();

    expect(reopened).toBe(second);
    expect(first.statements).toContain('CLOSE');
  });
});
