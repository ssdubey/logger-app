import type { Activity, Category, DailyActivityEntry } from '../../../domain/entities';
import { DailyEntrySource } from '../../../domain/enums';
import { createCategoryWithActivity } from '../../../services/application';
import { migrations } from '../migrations';
import { NodeSqliteConnection } from './node-sqlite-connection';
import { NodeSqliteTransactionRunner } from './node-sqlite-transaction-runner';
import { CREATED_AT, LOG_DATE, UPDATED_AT } from './organization-test-database';

function category(id = 'category-1'): Category {
  return {
    id,
    parentId: null,
    name: 'Health',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function activity(id = 'activity-1', categoryId: string | null = 'category-1'): Activity {
  return {
    id,
    categoryId,
    name: 'Run',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function entry(): DailyActivityEntry {
  return {
    id: 'entry-1',
    activityId: 'activity-1',
    logDate: LOG_DATE,
    source: DailyEntrySource.MANUAL,
    isEnabled: true,
    activityNameSnapshot: 'Run',
    categoryPathSnapshot: [],
    manualStatusOverride: null,
    manualOverrideAt: null,
    deletedAt: null,
    purgeAfter: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

async function openTransactionHarness(): Promise<{
  connection: NodeSqliteConnection;
  transactions: NodeSqliteTransactionRunner;
}> {
  const connection = NodeSqliteConnection.openMemory();
  await connection.execAsync('PRAGMA foreign_keys = ON;');
  for (const migration of migrations) {
    await migration.up(connection.outerExecutor);
  }

  return {
    connection,
    transactions: new NodeSqliteTransactionRunner(connection),
  };
}

describe('Node SQLite transaction runner', () => {
  let connection: NodeSqliteConnection;
  let transactions: NodeSqliteTransactionRunner;

  beforeEach(async () => {
    const harness = await openTransactionHarness();
    connection = harness.connection;
    transactions = harness.transactions;
  });

  afterEach(() => {
    connection.close();
  });

  it('commits writes through multiple repositories', async () => {
    await createCategoryWithActivity(transactions, {
      category: category(),
      activity: activity(),
    });

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toEqual({ id: 'category-1' });
    await expect(
      connection.getFirstAsync('SELECT id FROM activities WHERE id = ?', ['activity-1']),
    ).resolves.toEqual({ id: 'activity-1' });
  });

  it('rolls back a write when the callback throws', async () => {
    const failure = new Error('stop after the category write');

    await expect(
      transactions.run(async (repositories) => {
        await repositories.categories.save(category());
        throw failure;
      }),
    ).rejects.toBe(failure);

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toBeNull();
  });

  it('rolls back writes made through two repositories', async () => {
    const failure = new Error('stop after both writes');

    await expect(
      transactions.run(async (repositories) => {
        await repositories.categories.save(category());
        await repositories.activities.save(activity());
        throw failure;
      }),
    ).rejects.toBe(failure);

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toBeNull();
    await expect(
      connection.getFirstAsync('SELECT id FROM activities WHERE id = ?', ['activity-1']),
    ).resolves.toBeNull();
  });

  it('can run a new transaction after a rollback', async () => {
    await expect(
      transactions.run(async (repositories) => {
        await repositories.categories.save(category());
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    await transactions.run(async (repositories) => {
      await repositories.categories.save(category());
    });

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toEqual({ id: 'category-1' });
  });

  it('binds repositories to the transaction executor', async () => {
    await transactions.run(async (repositories) => {
      await repositories.categories.save(category());
      await expect(connection.getFirstAsync('SELECT id FROM categories')).rejects.toThrow(
        'The outer database connection cannot be used during a transaction.',
      );
    });

    expect(
      connection.transactionStatements.some((sql) => sql.includes('INSERT INTO categories')),
    ).toBe(true);
    expect(connection.outerStatements.some((sql) => sql.includes('INSERT INTO categories'))).toBe(
      false,
    );
  });

  it('keeps the original application error after rollback', async () => {
    const failure = new Error('application failure');

    await expect(
      transactions.run(async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
  });

  it('leaves the connection usable after rollback', async () => {
    await expect(
      transactions.run(async (repositories) => {
        await repositories.categories.save(category());
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    await expect(connection.getFirstAsync('PRAGMA foreign_keys;')).resolves.toEqual({
      foreign_keys: 1,
    });
    await transactions.run(async (repositories) => {
      await repositories.categories.save(category('category-2'));
    });
    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-2']),
    ).resolves.toEqual({ id: 'category-2' });
  });

  it('completes two independent concurrent transactions and persists both writes', async () => {
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstStarted: () => void = () => undefined;
    const firstHasStarted = new Promise<void>((resolve) => {
      firstStarted = resolve;
    });

    const first = transactions.run(async (repositories) => {
      await repositories.categories.save(category('category-1'));
      firstStarted();
      await firstGate;
    });
    await firstHasStarted;

    const second = transactions.run(async (repositories) => {
      await repositories.categories.save(category('category-2'));
    });

    releaseFirst();
    await Promise.all([first, second]);

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toEqual({ id: 'category-1' });
    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-2']),
    ).resolves.toEqual({ id: 'category-2' });
  });

  it('runs the next queued transaction after the first transaction fails', async () => {
    const failure = new Error('first transaction failed');
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstStarted: () => void = () => undefined;
    const firstHasStarted = new Promise<void>((resolve) => {
      firstStarted = resolve;
    });

    const first = transactions.run(async (repositories) => {
      await repositories.categories.save(category('category-1'));
      firstStarted();
      await firstGate;
      throw failure;
    });
    await firstHasStarted;

    const second = transactions.run(async (repositories) => {
      await repositories.categories.save(category('category-2'));
    });

    releaseFirst();
    await expect(first).rejects.toBe(failure);
    await second;

    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-1']),
    ).resolves.toBeNull();
    await expect(
      connection.getFirstAsync('SELECT id FROM categories WHERE id = ?', ['category-2']),
    ).resolves.toEqual({ id: 'category-2' });
  });

  it('commits a multi-statement permanent delete through the transaction boundary', async () => {
    await transactions.run(async (repositories) => {
      await repositories.activities.save(activity('activity-1', null));
      await repositories.dailyLogs.saveEntry(entry());
    });

    await transactions.run(async (repositories) => {
      await repositories.dailyLogs.deleteEntryPermanently('entry-1');
    });

    await expect(
      connection.getFirstAsync('SELECT id FROM daily_activity_entries WHERE id = ?', ['entry-1']),
    ).resolves.toBeNull();
  });

  it('rolls back a multi-statement permanent delete when the surrounding transaction fails', async () => {
    await transactions.run(async (repositories) => {
      await repositories.activities.save(activity('activity-1', null));
      await repositories.dailyLogs.saveEntry(entry());
    });

    await expect(
      transactions.run(async (repositories) => {
        await repositories.dailyLogs.deleteEntryPermanently('entry-1');
        throw new Error('rollback delete');
      }),
    ).rejects.toThrow('rollback delete');

    await expect(
      connection.getFirstAsync('SELECT id FROM daily_activity_entries WHERE id = ?', ['entry-1']),
    ).resolves.toEqual({ id: 'entry-1' });
  });
});
