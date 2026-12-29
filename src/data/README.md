# Data Layer

This directory contains local SQLite infrastructure.

Current Step 4 contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/` — empty application migration registry, ready for Step 5.

`schema_migrations` is migration infrastructure only. Application tables, repositories and
row mappers are not implemented yet.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
