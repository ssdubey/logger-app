# Logger — Architecture Overview

**Status:** Milestone 1 complete; Milestone 2 complete

> **Updated:** 30 December 2026

This document describes the architectural design of Logger. It distinguishes implemented foundations from approved future architecture. The detailed Milestone 2 design is maintained in `docs/reference/Logger_Milestone_2_Architecture.md`.

---

## 1. Architecture Principles

1. **Local-first and offline-first:** No app-owned backend. All core workflows execute on-device.
2. **iOS-first, Android-compatible from day one:** Shared TypeScript/React Native code implements business rules, data access, validation and UI. Platform-specific OS integrations live behind interfaces.
3. **Strict layer separation:** Comparable to clean layered architecture in Java backends (presentation → application service → domain model → repository port/adapter → platform adapter).
4. **Historical data integrity:** Stable identifiers, explicit distinction between missing and recorded values, future-only defaults for configuration changes, snapshots and transactional writes.
5. **Minimal, proven dependencies:** Every major dependency is evaluated and recorded in `docs/DECISIONS.md` before adoption.
6. **Maintainability over cleverness:** Clear modules, strict TypeScript, enforced import rules and automated tests.
7. **No false completion claims:** Architecture approval, implementation and successful verification are tracked separately.

---

## 2. Application Layers

```text
src/
  app/                 Presentation routes (Expo Router file-based navigation)
  components/          Reusable UI components
  theme/               Semantic Light/Dark theme tokens and hooks
  localization/        Centralised UI strings (English baseline, future-locale ready)
  services/            Platform-independent application services and use cases
  domain/              Pure TypeScript domain models, validation and calculations
  data/                Local SQLite schema, migrations and repository adapters
  platform/
    shared/            Cross-platform adapter interfaces and contracts
    ios/               iOS-only native integration adapters
    android/           Android-only native integration adapters
```

### 2.1 Layer responsibilities

| Layer                   | Responsibility                                                             |
| ----------------------- | -------------------------------------------------------------------------- |
| `src/app/`              | Navigation and screen composition; keep routes thin                        |
| `src/components/`       | Reusable presentation components                                           |
| `src/services/`         | Application use cases, orchestration and transaction boundaries            |
| `src/domain/`           | Entities, value objects, validation, calculations and repository contracts |
| `src/data/`             | SQLite implementation, migrations, row mapping and repository adapters     |
| `src/platform/shared/`  | Shared contracts for native capabilities                                   |
| `src/platform/ios/`     | iOS-specific implementations                                               |
| `src/platform/android/` | Android-specific implementations                                           |

### Analogy for Java Backend Developers

| Mobile / Logger Layer | Java / Spring Equivalent                                               |
| --------------------- | ---------------------------------------------------------------------- |
| `src/app/`            | Thin controllers / view handlers                                       |
| `src/components/`     | Reusable view templates / UI widgets                                   |
| `src/services/`       | `@Service` application orchestration and transaction boundaries        |
| `src/domain/`         | Plain POJOs, value objects and domain rules                            |
| `src/data/`           | `@Repository` implementations and JDBC/Flyway-style SQLite persistence |
| `src/platform/`       | Ports and Adapters for operating-system capabilities                   |

### 2.2 Dependency direction

```text
Presentation
     |
     v
Application / Use Cases
     |
     v
Domain Interfaces
     ^
     |
Data Adapters (SQLite)
     |
     v
SQLite / Expo

Platform adapters implement platform-specific capabilities
without introducing platform dependencies into the domain.
```

The domain must not import from `data`, `platform`, `app` or `components`.

### 2.3 Enforced import boundary

ESLint enforces `no-restricted-imports` on `src/domain/**/*.{ts,tsx}` so domain code cannot import `react`, `react-native`, `expo`, `expo-*`, `@/platform/ios/*`, `@/platform/android/*`, `@/app/*` or `@/components/*`.

This keeps business logic independently testable and reusable across iOS and Android.

---

## 3. Navigation Architecture

Implemented with **Expo Router** (file-based routing):

- Root stack: `src/app/_layout.tsx` (wraps `SafeAreaProvider`, `AppDependenciesProvider`, `StatusBar` and `Stack`).
- Primary four-tab navigation (`src/app/(tabs)/_layout.tsx`) per PRD §10.3 and §15.1:
  - `index.tsx` → **Daily Log** (default landing screen; no dashboard)
  - `reports.tsx` → **Reports**
  - `activities.tsx` → **Activities** (hierarchical expand/collapse view, flat path view, manual sibling ordering, loading/error/empty states, refresh on focus)
  - `settings.tsx` → **Settings**
- Supporting modal/form routes:
  - `src/app/category-form.tsx` — create (root or nested), rename, and move categories (with self/descendant cycle exclusion)
  - `src/app/activity-form.tsx` — create (root or category-owned with initial tracking fields), rename, and move activities, plus manage tracking fields (create, edit, soft-delete, reorder)
- Typed routes enabled (`experiments.typedRoutes: true` in `app.json`).

The navigation shell is implemented. Functional feature screens belong to later milestones.

---

## 4. Theme, Accessibility and Localisation

- **Theme:** `app.json` configures `userInterfaceStyle: "automatic"`. `src/theme/` exposes semantic Light and Dark color tokens resolved via `useAppTheme()`. Milestone 8 will persist an explicit Light / Dark / System Default override in local storage.
- **Accessibility:** React Native's default `allowFontScaling` stays enabled. Screens must use appropriate scroll containers and semantic accessibility attributes so OS dynamic text sizes do not clip content.
- **Localisation:** All user-facing copy lives under `src/localization/` (starting with `en.ts`). UI strings must not be hardcoded in components or routes.

---

## 5. Domain, Data and Persistence Architecture

**Status:** Architecture approved and Milestone 2 implemented. Domain foundation, validation, unit catalogue and conversion, Expo SQLite initialization, migration infrastructure, the application schema through migration version 2, repository contracts, all 11 SQLite repository adapters, and application transaction management are implemented and tested. Native iOS simulator and Android emulator SQLite smoke tests were previously reported passing (13/13 checks on each platform after the exclusive-transaction fix).

The detailed design is maintained in `docs/reference/Logger_Milestone_2_Architecture.md`.

### 5.1 Domain model

The domain layer will contain:

- `Category`
- `Activity`
- `TrackingField`
- `ActivitySchedule`
- `DailyActivityEntry`
- `DailyEntryFieldSnapshot`
- `Session`
- `SessionValue`
- `Target`
- `DailyTargetOverride`
- `Shortcut`
- `ReportConfiguration`
- `UndoRecord`
- Supporting value objects, enums and validation rules.

Important domain rules:

- Categories support unlimited nesting.
- Activities may exist at the root level without a category.
- Tracking types are Boolean, Numeric, Text and Time.
- Multiple sessions per activity per date are supported.
- Missing values remain distinct from zero, false and empty text.
- Historical entries preserve activity, category and field snapshots.
- Schedule and target changes must not silently rewrite history.
- Shortcut uniqueness is case-insensitive.

The initial domain foundation is implemented in `src/domain/`, including enums, entities, value objects, numeric validation, common validation rules and the injectable `IdGenerator` port.

UUID generation is implemented through `ExpoCryptoIdGenerator` in `src/platform/shared/`, using Expo Crypto's cryptographically secure UUIDv4 API. The domain layer does not depend on Expo.

### 5.2 Numeric representation

Approved numeric storage uses `numeric_milli INTEGER`.

- User-facing values support negative, zero and positive numbers.
- Maximum absolute value is 9 trillion.
- Maximum precision is three decimal places.
- Excess precision is rejected; input is never silently rounded.
- The scaled integer is validated against JavaScript's safe integer range.
- Migration version 1 also checks stored `numeric_milli` values in `session_values`, `targets` and `daily_target_overrides`: the column may be NULL, and a populated value must be an integer from `-9000000000000000` through `9000000000000000`.

Predefined unit conversions belong in the domain layer. Custom units remain independent.

### 5.3 Persistence

**Approved:** Expo SQLite is the local persistent source of truth.

- Use versioned, immutable, forward-only migrations.
- Keep SQL and SQLite-specific details inside `src/data/`.
- Use parameterised SQL.
- Enable and validate foreign-key enforcement.
- Use transactions for logically atomic operations.
- Store calendar dates as local `YYYY-MM-DD` values.
- Store audit timestamps in UTC.
- Preserve historical records and snapshots.

**Implemented infrastructure (Step 4):**

- Production dependency: `expo-sqlite` `~58.0.20`, installed with `npx expo install expo-sqlite`.
- Database file: `logger.db`, opened through `src/data/sqlite/database/database-client.ts`.
- Initialization enables `PRAGMA foreign_keys = ON` and verifies the result, then requests and verifies `WAL` journal mode.
- The migration runner creates the infrastructure table `schema_migrations` (`version`, `name`, `applied_at`). This table is not the application schema.
- Registered migrations are validated, sorted by version, and applied only when pending. Each migration and its metadata insert run in `withExclusiveTransactionAsync`. Concurrent migration runs on the same connection are serialized, and applied versions are re-read inside the exclusive transaction so a migration cannot be applied twice.
- Migration version 1, `initial_schema`, creates the 15 approved application tables. Migration version 2, `report_configuration_singleton`, enforces zero or one global report-configuration row. After a successful initialization the schema version is `2`. Populated `numeric_milli` columns are constrained to the approved stored integer range.
- Database initialization is wired into the application composition root (`AppDependenciesProvider` in `src/providers/AppDependenciesProvider.tsx`, mounted in `src/app/_layout.tsx`). It runs `initializeLoggerDatabase()` on mount, exposes `repositories`, `transactions`, `idGenerator` and `schemaVersion` via React Context, and handles failures with an explicit `error` state and `retry()` action without leaving partial state.
- Previously reported iOS simulator and Android emulator SQLite smoke tests passed (13/13 checks on each platform after the exclusive-transaction fix). Jest unit tests use a fake query surface for fast control-flow verification.

Exclusive transactions are handled by `withConfiguredExclusiveTransactionAsync` in `src/data/sqlite/database/exclusive-transaction.ts`, which opens a separate connection (`useNewConnection: true`), runs `configureSqliteConnection` (`PRAGMA foreign_keys = ON` and `WAL` verification) **before** issuing `BEGIN IMMEDIATE;`, commits or rolls back, and closes the connection in `finally`. This avoids SQLite ignoring `PRAGMA foreign_keys` inside Expo's built-in `withExclusiveTransactionAsync` transaction callback.

### 5.4 Repository architecture

Use Ports and Adapters:

- Repository contracts belong at the domain/application boundary.
- SQLite implementations belong in `src/data/sqlite/repositories/`.
- Mappers translate between database rows and domain models.
- SQLite-specific types must not leak into the domain.

Application use cases own transaction boundaries for operations spanning multiple repositories.

**Implemented contracts (Step 6A):** interfaces live in `src/domain/ports/repositories/`.

**Implemented adapters (Steps 6B–6D):** all 11 repository adapters live in `src/data/sqlite/repositories/`, with row mappers in `src/data/sqlite/mappers/`. They use the shared Logger database connection and parameterized SQL. `save` upserts the complete domain entity. Daily-entry and session lookups keep the documented soft-deletion, disabled-entry and purge scopes. Permanent deletion of a daily entry or session removes child rows in multiple statements on the injected executor. Those statements become atomic when the caller runs them inside an application transaction. Adapter behaviour has been integration-tested with Node `node:sqlite`. Native Expo SQLite validation is completed successfully.

**Implemented transactions (Step 7):** `TransactionRunner` in `src/services/application/transaction/` is the application contract. `run` gives the callback a `Repositories` collection bound to that transaction. Application code cannot obtain the non-transactional connection from that callback. `ExpoSqliteTransactionRunner` serializes independent `run()` calls via `createAsyncQueue()`, calls `database.withExclusiveTransactionAsync` (backed by `withConfiguredExclusiveTransactionAsync`, which opens a dedicated connection, enables and verifies `PRAGMA foreign_keys = ON` and `WAL`, then issues `BEGIN IMMEDIATE;`), builds a fresh repository collection from that transaction connection, commits or rolls back, and closes the connection in `finally`. A failed transaction does not block the next queued transaction. Nested `run()` calls are unsupported: synchronous re-entry inside an active callback throws immediately at runtime, while async nesting after an `await` cannot be reliably distinguished from independent concurrent calls without async context propagation (not available in Hermes/React Native) and would deadlock on the queue. The shared `logger.db` connection and lazy initialization path are unchanged.

Because `withConfiguredExclusiveTransactionAsync` opens a dedicated connection and configures `PRAGMA foreign_keys = ON` before `BEGIN IMMEDIATE;`, foreign-key enforcement is guaranteed inside exclusive transactions rather than relying on Expo's built-in wrapper. Previously reported iOS simulator and Android emulator native smoke tests verified this behaviour (13/13 checks passing on each platform).

Node integration tests use a test-only `NodeSqliteConnection`. It serializes exclusive transactions, issues `BEGIN IMMEDIATE`, runs the callback on a distinct executor over the same database, then `COMMIT` or `ROLLBACK`. Writes through the outer executor are refused while the transaction is open. These tests prove rollback, commit and queued concurrent transactions on Node SQLite. They do not prove Expo SQLite transaction behaviour on device.

`createCategoryWithActivity` is the application-boundary example. It saves a category and an activity in one transaction using only repository contracts and `TransactionRunner`.

| Repository                      | Tables                                                  |
| ------------------------------- | ------------------------------------------------------- |
| `CategoryRepository`            | `categories`                                            |
| `ActivityRepository`            | `activities`                                            |
| `TrackingFieldRepository`       | `tracking_fields`                                       |
| `ScheduleRepository`            | `activity_schedules`, `schedule_date_exceptions`        |
| `DailyLogRepository`            | `daily_activity_entries`, `daily_entry_field_snapshots` |
| `SessionRepository`             | `sessions`, `session_values`                            |
| `TargetRepository`              | `targets`, `daily_target_overrides`                     |
| `ShortcutRepository`            | `shortcuts`                                             |
| `ReportConfigurationRepository` | `report_configurations`                                 |
| `UndoRepository`                | `undo_records`                                          |
| `SettingsRepository`            | `app_settings`                                          |

Lookups return `null` when a record is absent. Persistence failures throw `PersistenceError`. Date queries use `CalendarDate`.

Normal activity, category and tracking-field lists exclude archived and deleted records. `listArchived` returns archived records that are not soft-deleted, and `listDeleted` returns soft-deleted records that have not been purged. `listEntriesByDate` and `listSessionsByDailyEntry` exclude soft-deleted records. `listDeletedEntries` and `listDeletedSessions` return those records for recovery. `listEntriesPurgeableAt` and `listSessionsPurgeableAt` return soft-deleted records whose retention deadline has passed. Lookups by id still return archived or deleted records.

`ReportConfiguration` stores `updatedAt` only, matching `report_configurations`. The table holds at most one global record. Saving a configuration with a different id replaces that record. `UndoRecord` includes `sequenceNumber` and `summary` as well as the versioned JSON payload. Boolean targets may be true or false.

### 5.5 State management

SQLite is the only persistent source of truth.

Zustand is optional. It may be adopted only if actual UI requirements justify it. UI state such as selected date, expanded categories, filters and temporary editing state must not become a second persistent copy of business data.

### 5.6 Testing architecture

- Pure domain rules are unit-tested independently.
- Repository persistence is integration-tested.
- Node 26 `node:sqlite` is suitable for repository integration tests through a test-only `SqliteExecutor`. It supports parameterized SQL, foreign keys, CHECK constraints and file-backed WAL. In-memory databases stay on the `memory` journal. Expo SQLite remains the production database.
- Expo SQLite must receive actual platform smoke tests.
- The Node driver evaluation must not create a second production persistence implementation.
- iOS and Android compatibility must be validated.

---

## 6. Backup and Platform Adapter Architecture (Milestone 7+)

**Status:** Native proof-of-concept work completed; production implementation deferred.

Based on native SwiftUI and Kotlin PoCs:

1. **Platform-independent Backup Service (`src/services/`):** Builds a consistent JSON snapshot, serialises with schema/version metadata, generates non-overwriting timestamped filenames (`Logger_Backup_YYYY-MM-DD_HH-mm-ss.json`) and performs full validation prior to restore.
2. **Destination Adapter Interface (`src/platform/shared/`):** Defines destination selection, permission persistence, capability checks and non-overwriting file writes.
   - `src/platform/ios/`: Security-scoped bookmarks and document provider access, including local folders and iCloud Drive.
   - `src/platform/android/`: Storage Access Framework (SAF) persisted content URIs.
3. **Scheduling Abstraction (`src/platform/shared/`):** Separate from backup generation so OS background deferral never couples to or corrupts backup creation.

Deferred capabilities:

- Google Drive SDK integration.
- Other cloud-provider integrations.
- Complete scheduled background execution with reboot testing.

Background execution is OS-dependent and best-effort. Exact execution time cannot be guaranteed.

---

## 7. Data Flow

Target flow:

```text
User Interaction (Screen)
  → Application Service / Use Case
    → Domain Validation and Business Rules
      → Repository Interface
        → SQLite Repository Adapter
          → SQLite Database
    ← Result / Domain Error
  ← Updated UI State and Feedback
```

For multi-entity operations, the application use case owns the transaction boundary. The UI must not execute SQL directly.

---

## 8. Error Handling and Security Considerations

### Current baseline (Milestone 1)

- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`).
- No app-owned backend or network dependency.
- No credentials.
- No analytics or telemetry SDKs.

### Planned

- Rely on platform device security (iOS Data Protection and Android file-based encryption) in v1.
- Use explicit error boundaries and non-destructive failure handling for backup/import/export.
- Disclose clearly that JSON backup files are not app-encrypted in v1.
- Never log personal observations or activity names in diagnostic payloads.
- Opt-in crash/performance diagnostics remain disabled by default.
- Avoid logging raw SQL parameters that may contain personal data.

---

## 9. Cross-Platform Compatibility and Build Strategy

- **Expo Continuous Native Generation (CNG):** `/ios` and `/android` are generated on demand by `expo prebuild` and ignored in Git. Native configuration is declared in `app.json` and Expo config plugins rather than hand-edited Xcode/Gradle files.
- **Why Expo development builds (not Expo Go):** Expo Go ships a fixed set of native modules and cannot host custom native adapters needed for persistent folder access and future background work. Development builds compile a custom dev client containing the native modules Logger requires.
- **Android readiness:** All shared business logic and data contracts must remain platform-independent. No Apple-only APIs may be referenced in shared code.
- **Database parity:** SQLite features, migrations, transaction behaviour and persistence must be validated on both platforms.
- **iOS-first does not mean iOS-only:** Architecture decisions must not force a later Android rewrite.

---

## 10. Architecture Decision Records

Consequential decisions are recorded in `docs/DECISIONS.md`.

Accepted decisions currently include:

- React Native + TypeScript + Expo development builds.
- Expo Router with four primary tabs.
- Strict TypeScript and enforced domain boundaries.
- Minimal dependency policy.
- ESLint, Prettier and Jest toolchain.
- Centralised localisation and semantic theme tokens.
- CocoaPods installation for native iOS builds.
- Expo-compatible optional peer dependency overrides.
- UUIDv4 identifiers through an injectable interface.
- Numeric milli-unit storage and approved numeric range.
- Expo SQLite, versioned migrations and Ports and Adapters.
- Node built-in SQLite evaluation for tests.
- Zustand remaining optional.

---

## 11. Implementation Status

The current implementation status is maintained in `docs/IMPLEMENTATION_STATUS.md`.

Milestone 1 — Project Foundation is complete and verified.

Milestone 2 — Architecture and Data Foundation is complete. Domain foundation and validation, the unit catalogue and conversion foundation, Expo SQLite initialization (lazy) and migration infrastructure, the application schema through migration version 2, repository contracts, all 11 SQLite repository adapters, and application transaction management (with `withConfiguredExclusiveTransactionAsync` and a synchronous nested-transaction guard) are implemented and tested. Domain and SQLite integration tests (including Node `node:sqlite` migration, constraint, reopen and transaction coverage) pass, and previously reported iOS simulator and Android emulator native SQLite smoke tests passed (13/13 checks on each platform). Shortcut case-insensitive normalization in the domain layer remains upcoming work before Milestone 4.

Do not infer implementation completion from this architecture document.
