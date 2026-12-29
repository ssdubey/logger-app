import { configureSqliteConnection } from '../database/database-initialization';
import { DatabaseInitializationError } from '../database/errors';
import { FakeSqliteDatabase } from './fake-sqlite-database';

describe('configureSqliteConnection', () => {
  it('enables and verifies foreign-key enforcement', async () => {
    const database = new FakeSqliteDatabase();

    await configureSqliteConnection(database);

    expect(database.statements.some((sql) => sql.includes('PRAGMA foreign_keys = ON'))).toBe(true);
    await expect(database.getFirstAsync('PRAGMA foreign_keys;')).resolves.toEqual({
      foreign_keys: 1,
    });
  });

  it('requests and verifies WAL journal mode', async () => {
    const database = new FakeSqliteDatabase();

    await configureSqliteConnection(database);

    expect(database.statements.some((sql) => sql.includes('PRAGMA journal_mode = WAL'))).toBe(true);
    await expect(database.getFirstAsync('PRAGMA journal_mode;')).resolves.toEqual({
      journal_mode: 'wal',
    });
  });

  it('is safe to run more than once', async () => {
    const database = new FakeSqliteDatabase();

    await configureSqliteConnection(database);
    await expect(configureSqliteConnection(database)).resolves.toBeUndefined();
  });

  it('fails when foreign-key enforcement cannot be enabled', async () => {
    const database = new FakeSqliteDatabase();
    database.failForeignKeys = true;

    await expect(configureSqliteConnection(database)).rejects.toBeInstanceOf(
      DatabaseInitializationError,
    );
  });

  it('fails when WAL journal mode cannot be enabled', async () => {
    const database = new FakeSqliteDatabase();
    database.failWal = true;

    await expect(configureSqliteConnection(database)).rejects.toBeInstanceOf(
      DatabaseInitializationError,
    );
  });

  it('preserves the underlying configuration error', async () => {
    const database = new FakeSqliteDatabase();
    database.failOnSql = 'PRAGMA foreign_keys = ON';

    await expect(configureSqliteConnection(database)).rejects.toMatchObject({
      name: 'DatabaseInitializationError',
      cause: expect.any(Error),
    });
  });
});
