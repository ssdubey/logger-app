import { openDatabaseAsync } from 'expo-sqlite';

import { closeLoggerDatabase } from '../database/database-client';
import { ExpoSqliteTransactionRunner } from '../transactions/expo-sqlite-transaction-runner';
import { FakeSqliteDatabase } from './fake-sqlite-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

const openDatabaseAsyncMock = jest.mocked(openDatabaseAsync);

describe('ExpoSqliteTransactionRunner', () => {
  beforeEach(async () => {
    openDatabaseAsyncMock.mockReset();
    await closeLoggerDatabase();

    const database = new FakeSqliteDatabase();
    openDatabaseAsyncMock.mockResolvedValue(
      database as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>,
    );
  });

  it('rejects synchronous nested run() calls without deadlocking', async () => {
    const runner = new ExpoSqliteTransactionRunner();

    await expect(
      runner.run(async () => {
        await runner.run(async () => 'inner');
      }),
    ).rejects.toThrow('Nested transactions are not supported.');
  });

  it('still allows independent concurrent run() calls to serialize', async () => {
    const runner = new ExpoSqliteTransactionRunner();
    const order: string[] = [];
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstStarted: () => void = () => undefined;
    const firstHasStarted = new Promise<void>((resolve) => {
      firstStarted = resolve;
    });

    const first = runner.run(async () => {
      order.push('first-start');
      firstStarted();
      await firstGate;
      order.push('first-end');
      return 1;
    });
    await firstHasStarted;

    const second = runner.run(async () => {
      order.push('second');
      return 2;
    });

    releaseFirst();
    const results = await Promise.all([first, second]);

    expect(results).toEqual([1, 2]);
    expect(order).toEqual(['first-start', 'first-end', 'second']);
  });
});
