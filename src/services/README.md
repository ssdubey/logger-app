# Services Layer

This directory contains platform-independent application services.

Current contents:

- `application/transaction/` — `TransactionRunner` and the `Repositories` collection supplied to a transaction callback.
- `application/use-cases/create-category-with-activity.ts` — a small example that saves a category and an activity in one transaction.

Application use cases own transaction boundaries. They depend on repository interfaces and `TransactionRunner`. They must not import Expo, SQLite adapters or concrete repository classes.

Backup generation, import/export transformations, report calculations and undo coordination remain later-milestone work.
