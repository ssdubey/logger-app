# Data Layer

This directory contains local SQLite infrastructure.

Current contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/001_initial_schema.ts` — migration version 1, creating the approved application tables.
- `sqlite/migrations/002_report_configuration_singleton.ts` — migration version 2, enforcing a single global report configuration.
- `sqlite/mappers/` and `sqlite/repositories/` — SQLite adapters for all 11 domain repository contracts.
- `sqlite/transactions/expo-sqlite-transaction-runner.ts` — production `TransactionRunner` using `withExclusiveTransactionAsync`.

`schema_migrations` is migration infrastructure only. Application use cases own transaction boundaries. The transaction callback receives repositories bound to the exclusive-transaction connection. Independent concurrent transactions are serialized. Nested transactions are unsupported. Permanent parent deletion issues multiple statements on that executor and does not start a nested transaction. Adapter, constraint, migration, reopen and transaction integration tests use Node `node:sqlite`. Shortcut uniqueness is enforced on the stored `normalized_code`; domain normalization is not implemented yet. Native Expo SQLite validation remains pending.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
