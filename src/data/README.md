# Data Layer

This directory contains local SQLite infrastructure.

Current contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/001_initial_schema.ts` — migration version 1, creating the approved application tables.

`schema_migrations` is migration infrastructure only. Repositories and row mappers are not implemented yet.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
