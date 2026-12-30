# Data Layer

This directory contains local SQLite infrastructure.

Current contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/001_initial_schema.ts` — migration version 1, creating the approved application tables.
- `sqlite/mappers/` and `sqlite/repositories/` — SQLite adapters for categories, activities and tracking fields.

`schema_migrations` is migration infrastructure only. The remaining repository adapters are not implemented yet.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
