/**
 * Temporary development-only native persistence smoke test.
 *
 * Exercises the production Expo SQLite adapter on iOS and Android.
 * Remove this file and its import in `src/app/_layout.tsx` after Milestone 2
 * platform validation is recorded.
 */
import { createCategoryWithActivity } from '@/services/application';
import { closeLoggerDatabase, initializeLoggerDatabase } from '@/data/sqlite';
import { ExpoSqliteTransactionRunner } from '@/data/sqlite/transactions/expo-sqlite-transaction-runner';
import { createSqliteRepositories } from '@/data/sqlite/repositories/create-sqlite-repositories';

type CheckStatus = 'PASS' | 'FAIL';

export interface SqliteSmokeCheck {
  readonly name: string;
  readonly status: CheckStatus;
  readonly detail: string;
}

export interface SqliteSmokeTestResult {
  readonly platformChecks: readonly SqliteSmokeCheck[];
  readonly overall: CheckStatus;
}

const CREATED_AT = '2026-12-30T04:00:00.000Z';
const UPDATED_AT = '2026-12-30T05:00:00.000Z';
const SMOKE_PREFIX = 'smoke-m2-';

function check(name: string, passed: boolean, detail: string): SqliteSmokeCheck {
  return { name, status: passed ? 'PASS' : 'FAIL', detail };
}

function errorDetail(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function runSqliteSmokeTest(): Promise<SqliteSmokeTestResult> {
  const checks: SqliteSmokeCheck[] = [];
  const stamp = Date.now().toString();
  const categoryId = `${SMOKE_PREFIX}category-${stamp}`;
  const activityId = `${SMOKE_PREFIX}activity-${stamp}`;
  const rollbackCategoryId = `${SMOKE_PREFIX}rollback-${stamp}`;
  const concurrentA = `${SMOKE_PREFIX}concurrent-a-${stamp}`;
  const concurrentB = `${SMOKE_PREFIX}concurrent-b-${stamp}`;
  const recoveryId = `${SMOKE_PREFIX}recovery-${stamp}`;

  try {
    const initialized = await initializeLoggerDatabase();
    const repositories = createSqliteRepositories(initialized.database);
    const transactions = new ExpoSqliteTransactionRunner();

    const foreignKeys = await initialized.database.getFirstAsync<{ foreign_keys: number }>(
      'PRAGMA foreign_keys;',
    );
    checks.push(
      check(
        'foreign-keys',
        foreignKeys?.foreign_keys === 1,
        `foreign_keys=${String(foreignKeys?.foreign_keys ?? 'missing')}`,
      ),
    );

    const journalMode = await initialized.database.getFirstAsync<{ journal_mode: string }>(
      'PRAGMA journal_mode;',
    );
    checks.push(
      check(
        'wal',
        journalMode?.journal_mode.toLowerCase() === 'wal',
        `journal_mode=${journalMode?.journal_mode ?? 'missing'}`,
      ),
    );

    checks.push(
      check(
        'migrations',
        initialized.schemaVersion === 2,
        `schemaVersion=${initialized.schemaVersion}`,
      ),
    );

    const appliedBefore = await initialized.database.getAllAsync<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    );
    const reinitialized = await initializeLoggerDatabase();
    const appliedAfter = await reinitialized.database.getAllAsync<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    );
    checks.push(
      check(
        'migrations-not-reapplied',
        reinitialized.schemaVersion === 2 &&
          appliedBefore.length === 2 &&
          appliedAfter.length === 2 &&
          appliedAfter[0]?.version === 1 &&
          appliedAfter[1]?.version === 2,
        `applied=${appliedAfter.map((row) => row.version).join(',')}`,
      ),
    );

    await repositories.categories.save({
      id: categoryId,
      parentId: null,
      name: 'Smoke Health',
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    const inserted = await repositories.categories.findById(categoryId);
    checks.push(
      check(
        'insert-query',
        inserted?.name === 'Smoke Health',
        `name=${inserted?.name ?? 'missing'}`,
      ),
    );

    await repositories.categories.save({
      id: categoryId,
      parentId: null,
      name: 'Smoke Health Updated',
      sortOrder: 1,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    const updated = await repositories.categories.findById(categoryId);
    checks.push(
      check(
        'update',
        updated?.name === 'Smoke Health Updated' && updated.sortOrder === 1,
        `name=${updated?.name ?? 'missing'}`,
      ),
    );

    let orphanRejected = false;
    try {
      await repositories.activities.save({
        id: `${SMOKE_PREFIX}orphan-${stamp}`,
        categoryId: `${SMOKE_PREFIX}missing-${stamp}`,
        name: 'Orphan',
        sortOrder: 0,
        archivedAt: null,
        deletedAt: null,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
      });
    } catch {
      orphanRejected = true;
    }
    checks.push(
      check(
        'foreign-key-reject',
        orphanRejected,
        orphanRejected ? 'orphan rejected' : 'orphan saved',
      ),
    );

    await createCategoryWithActivity(transactions, {
      category: {
        id: `${categoryId}-txn`,
        parentId: null,
        name: 'Txn Category',
        sortOrder: 0,
        archivedAt: null,
        deletedAt: null,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
      },
      activity: {
        id: activityId,
        categoryId: `${categoryId}-txn`,
        name: 'Txn Activity',
        sortOrder: 0,
        archivedAt: null,
        deletedAt: null,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
      },
    });
    const committedCategory = await repositories.categories.findById(`${categoryId}-txn`);
    const committedActivity = await repositories.activities.findById(activityId);
    checks.push(
      check(
        'transaction-commit',
        committedCategory !== null && committedActivity !== null,
        `category=${committedCategory ? 'present' : 'missing'} activity=${committedActivity ? 'present' : 'missing'}`,
      ),
    );

    let exclusiveFkValue: number | null = null;
    let exclusiveOrphanRejected = false;
    await initialized.database.withExclusiveTransactionAsync(async (transaction) => {
      const row = await transaction.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys;');
      exclusiveFkValue = row?.foreign_keys ?? null;
      try {
        await transaction.runAsync(
          `INSERT INTO activities (
            id, category_id, name, sort_order, archived_at, deleted_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `${SMOKE_PREFIX}txn-orphan-${stamp}`,
            `${SMOKE_PREFIX}missing-txn-${stamp}`,
            'Txn Orphan',
            0,
            null,
            null,
            CREATED_AT,
            UPDATED_AT,
          ],
        );
      } catch {
        exclusiveOrphanRejected = true;
      }
    });
    checks.push(
      check(
        'exclusive-transaction-foreign-keys',
        exclusiveFkValue === 1 && exclusiveOrphanRejected,
        `foreign_keys=${String(exclusiveFkValue)} orphanRejected=${String(exclusiveOrphanRejected)}`,
      ),
    );

    try {
      await transactions.run(async (txnRepositories) => {
        await txnRepositories.categories.save({
          id: rollbackCategoryId,
          parentId: null,
          name: 'Rollback',
          sortOrder: 0,
          archivedAt: null,
          deletedAt: null,
          createdAt: CREATED_AT,
          updatedAt: UPDATED_AT,
        });
        throw new Error('intentional rollback');
      });
      checks.push(check('transaction-rollback', false, 'rollback callback resolved'));
    } catch (error) {
      const rolledBack = await repositories.categories.findById(rollbackCategoryId);
      checks.push(
        check(
          'transaction-rollback',
          rolledBack === null && errorDetail(error) === 'intentional rollback',
          `remaining=${rolledBack ? 'present' : 'absent'} error=${errorDetail(error)}`,
        ),
      );
    }

    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstStarted: () => void = () => undefined;
    const firstHasStarted = new Promise<void>((resolve) => {
      firstStarted = resolve;
    });

    const first = transactions.run(async (txnRepositories) => {
      await txnRepositories.categories.save({
        id: concurrentA,
        parentId: null,
        name: 'Concurrent A',
        sortOrder: 0,
        archivedAt: null,
        deletedAt: null,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
      });
      firstStarted();
      await firstGate;
    });
    await firstHasStarted;
    const second = transactions.run(async (txnRepositories) => {
      await txnRepositories.categories.save({
        id: concurrentB,
        parentId: null,
        name: 'Concurrent B',
        sortOrder: 0,
        archivedAt: null,
        deletedAt: null,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
      });
    });
    releaseFirst();
    await Promise.all([first, second]);
    const concurrentFirst = await repositories.categories.findById(concurrentA);
    const concurrentSecond = await repositories.categories.findById(concurrentB);
    checks.push(
      check(
        'concurrent-transactions',
        concurrentFirst !== null && concurrentSecond !== null,
        `a=${concurrentFirst ? 'present' : 'missing'} b=${concurrentSecond ? 'present' : 'missing'}`,
      ),
    );

    await repositories.categories.save({
      id: recoveryId,
      parentId: null,
      name: 'Recovery',
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    const recovered = await repositories.categories.findById(recoveryId);
    checks.push(
      check(
        'usable-after-failure',
        recovered?.name === 'Recovery',
        `name=${recovered?.name ?? 'missing'}`,
      ),
    );

    await closeLoggerDatabase();
    const reopened = await initializeLoggerDatabase();
    const reopenedRepositories = createSqliteRepositories(reopened.database);
    const persisted = await reopenedRepositories.categories.findById(categoryId);
    checks.push(
      check(
        'reopen',
        reopened.schemaVersion === 2 && persisted?.name === 'Smoke Health Updated',
        `schemaVersion=${reopened.schemaVersion} name=${persisted?.name ?? 'missing'}`,
      ),
    );
  } catch (error) {
    checks.push(check('smoke-runner', false, errorDetail(error)));
  } finally {
    try {
      const { database } = await initializeLoggerDatabase();
      await database.runAsync(`DELETE FROM activities WHERE id LIKE ?`, [`${SMOKE_PREFIX}%`]);
      await database.runAsync(`DELETE FROM categories WHERE id LIKE ?`, [`${SMOKE_PREFIX}%`]);
    } catch {
      // Cleanup failure should not hide the smoke-test result.
    }
  }

  const result: SqliteSmokeTestResult = {
    platformChecks: checks,
    overall: checks.every((item) => item.status === 'PASS') ? 'PASS' : 'FAIL',
  };

  try {
    const { database } = await initializeLoggerDatabase();
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS logger_sqlite_smoke_result (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        payload TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
    `);
    await database.runAsync(
      `INSERT OR REPLACE INTO logger_sqlite_smoke_result (id, payload, recorded_at)
       VALUES (1, ?, ?)`,
      [JSON.stringify(result), new Date().toISOString()],
    );
  } catch {
    // Result persistence is only for native validation capture.
  }

  return result;
}

declare global {
  var runLoggerSqliteSmokeTest: (() => Promise<SqliteSmokeTestResult>) | undefined;
}

if (__DEV__) {
  globalThis.runLoggerSqliteSmokeTest = runSqliteSmokeTest;
  void runSqliteSmokeTest().then((result) => {
    console.log(`LOGGER_SQLITE_SMOKE_RESULT ${JSON.stringify(result)}`);
  });
}

export { runSqliteSmokeTest };
