# Changelog

All notable changes to Logger are documented in this file.

## [Unreleased] — Milestone 3 (Steps 3.1, 3.2 & 3.3)

### Added (Step 3.3 — Hierarchy Organisation and Navigation)

- Added domain hierarchy validation (`src/domain/validation/hierarchy.ts`): `assertValidCategoryMove` and `assertExactReorderSet`.
- Added application use cases: `moveCategory` (rejecting self/descendant cycles), `reorderCategories`, `moveActivity` (preserving tracking fields), `reorderActivities`, `flattenActivityHierarchy`, and `collectDescendantCategoryIds`.
- Updated `src/app/(tabs)/activities.tsx` with local expand/collapse state, Up/Down manual sibling ordering, and Hierarchy / Flat view toggle displaying full category paths.
- Updated `src/app/category-form.tsx` and `src/app/activity-form.tsx` to allow moving existing categories and activities between parents when editing.
- Added domain, Node SQLite integration, and UI tests for expand/collapse, moves, cycle rejection, reordering, rollback, and flat-view path display.
- Added atomic `updateCategory` and `updateActivity` use cases (single `transactions.run(...)` for combined name + parent edits) and updated `category-form.tsx` and `activity-form.tsx` to use them, preventing partial commits when a move fails.

### Added (Step 3.2 — Category, Activity and Tracking-Field CRUD)

- Added domain validation helpers (`src/domain/validation/organization.ts`): `normalizeRequiredName`, `assertSortOrder`, and `normalizeTrackingFieldUnit`.
- Added application use cases (`src/services/application/use-cases/`):
  - `loadActivityHierarchy` (recursive unlimited-depth loader)
  - `createCategory`, `renameCategory`
  - `createActivity` (atomic with initial tracking fields), `renameActivity`, `loadActivityDetail`
  - `createTrackingField`, `updateTrackingField`, `deleteTrackingField` (soft delete preserving snapshots), `reorderTrackingFields`
- Added `useActivityHierarchy` hook (`src/hooks/useActivityHierarchy.ts`), `TrackingFieldEditorModal` (`src/components/activities/TrackingFieldEditorModal.tsx`), `src/app/category-form.tsx`, and `src/app/activity-form.tsx`.
- Updated `src/app/(tabs)/activities.tsx` to render the recursive category/activity hierarchy, inline quick actions, and focus-triggered refresh.
- Added domain validation, Node SQLite transactional CRUD, and Activities screen tests.

### Added (Step 3.1 — Application Integration Foundation)

- Added `AppDependenciesProvider` and `useAppDependencies` (`src/providers/`) to initialize `logger.db` on startup and provide `repositories`, `transactions`, `idGenerator`, and `schemaVersion` via React Context with safe error/retry handling.
- Wired `AppDependenciesProvider` into `src/app/_layout.tsx`.
- Added `loadActivitiesOverview` application use case (`src/services/application/use-cases/load-activities-overview.ts`) and `useActivitiesOverview` hook (`src/hooks/useActivitiesOverview.ts`).
- Replaced the placeholder Activities tab (`src/app/(tabs)/activities.tsx`) with a functional foundation supporting loading, error (with retry), empty, and root category/activity list states with pull-to-refresh.
- Added semantic `error` color token (`src/theme/colors.ts`) and `activities` strings (`src/localization/en.ts`).
- Added unit and component tests for `loadActivitiesOverview`, `AppDependenciesProvider`, and `ActivitiesScreen`.

## [0.2.0] — 2026-12-30 (Milestone 2 — Architecture and Data Foundation)

### Added

- Added pure TypeScript domain enums, entities and value objects.
- Added exact numeric parsing and formatting using integer milli-units, supporting up to three decimal places and the approved ±9 trillion range.
- Added common domain validation for dates, timestamps, durations, units, sessions and targets.
- Added the injectable `IdGenerator` domain port.
- Added `ExpoCryptoIdGenerator` using Expo Crypto's cryptographically secure UUIDv4 generation.
- Added unit tests for numeric validation, common validation and UUID generation.
- Added the predefined unit catalogue, exact rational conversion arithmetic, unit conversion, aggregation and display-unit selection.
- Added Expo SQLite `~58.0.20`, database connection initialization, and a versioned migration runner.
- Added migration version 1, which creates the approved application tables and constraints.
- Added migration version 2, which enforces a single global report configuration.
- Added database-independent repository contracts.
- Added SQLite adapters and row mappers for categories, activities and tracking fields.
- Added SQLite adapters and row mappers for daily logs, field snapshots, sessions and session values.
- Added SQLite adapters and row mappers for schedules, targets, settings, shortcuts, report configuration and undo records.
- Evaluated Node 26 `node:sqlite` for repository integration tests. Expo SQLite remains the production database.
- Added an application `TransactionRunner` contract, an Expo SQLite transaction adapter, and a test-only Node SQLite transaction runner.
- Added `createCategoryWithActivity` as an application-boundary example that saves a category and an activity in one transaction.

### Changed

- Added `withConfiguredExclusiveTransactionAsync` and `createLoggerSqliteConnection` (`src/data/sqlite/database/exclusive-transaction.ts`) so exclusive transactions open a dedicated connection (`useNewConnection: true`), enable and verify `PRAGMA foreign_keys = ON` and `WAL` before `BEGIN IMMEDIATE;`, commit/rollback, and always close the connection.
- Added synchronous nested-transaction re-entry guard and unit tests in `ExpoSqliteTransactionRunner` (`expo-sqlite-transaction-runner.test.ts`).
- Added temporary development-only SQLite smoke test (`src/dev/sqlite-smoke-test.ts`).
- Serialized independent concurrent application transactions instead of rejecting a second `run()` call as nested.
- Added missing domain validation edge cases and Node SQLite tests for uniqueness, cross-entry snapshot references, stored numeric range, migration rollback and database reopening.
- Consolidated Step 8 coverage with reopen persistence, malformed stored schedule and undo data, remaining uniqueness checks, list ordering, and a successful transactional permanent delete.
- Reconciled Milestone 2 documentation across `README.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/CHANGELOG.md`, and `docs/reference/Logger_Milestone_2_Architecture.md`.

### Verified

- `npm run typecheck`
- `npm run lint`
- `npm run format:check`
- `npm test -- --watchAll=false`
- `npm run ios` — native iOS build and simulator launch succeeded.
- Previously reported iOS simulator and Android emulator native SQLite smoke tests passed (13/13 checks on each platform after the exclusive-transaction fix; not rerun in the final closure pass).

## [0.1.0] — 2026-12-27 (Milestone 1 — Project Foundation)

### Added

- Initialized React Native (`0.88.2`) + TypeScript (`~6.0.3`) + Expo SDK 58 (`~58.1.5`) project
  configured for Expo development builds (`expo-dev-client` `~58.0.23`) and Continuous Native
  Generation (CNG).
- Set up Expo Router (`~58.1.2`) four-tab navigation foundation under `src/app/(tabs)/`:
  - `index.tsx` (Daily Log — landing screen)
  - `reports.tsx` (Reports)
  - `activities.tsx` (Activities)
  - `settings.tsx` (Settings)
- Added centralised localisation baseline under `src/localization/` (`en.ts`, `index.ts`).
- Added minimal semantic Light/Dark theme tokens and `useAppTheme` hook under `src/theme/`.
- Added reusable accessible `ScreenPlaceholder` component under `src/components/`.
- Created architectural layer directories and boundary guides: `src/domain/`, `src/data/`,
  `src/services/`, and `src/platform/{shared,ios,android}/`.
- Added strict TypeScript config (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`,
  `forceConsistentCasingInFileNames`).
- Added ESLint 9 flat config (`eslint-config-expo/flat`) with `no-restricted-imports` enforcing
  platform independence in `src/domain/**`.
- Added Prettier 3 config (`.prettierrc.json`, `.prettierignore`) and `.vscode/settings.json`.
- Added Jest 30 (`jest-expo`) and `@testing-library/react-native` 14 with initial smoke tests:
  - `src/__tests__/localization.test.ts`
  - `src/components/__tests__/ScreenPlaceholder.test.tsx`
- Added documentation suite: `docs/PRD.md` (transcribed from `docs/reference/Logger_Functional_PRD_v2.0.docx`),
  `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` (ADR-001 through ADR-007),
  `docs/IMPLEMENTATION_STATUS.md`, and `docs/CHANGELOG.md`.
- Updated `README.md` into the comprehensive living project context document.
- Copied placeholder app icon and splash assets into `assets/images/`.

### Changed

- Replaced Visual Studio `.gitignore` template with a React Native / Expo / CNG / macOS `.gitignore`.
- Trimmed unused packages from the default Expo SDK 58 template (ADR-004).

### Notes

- Installed CocoaPods `1.17.0` via Homebrew (ADR-007 accepted).
- Added `package.json` `overrides` for `react-native-worklets@0.13.3`,
  `react-native-reanimated@4.7.1`, `react-native-gesture-handler@~3.3.0`, and `react-dom@19.3.0`
  to resolve an `ExpoModulesWorkletsAdapter` (`WORKLETS_STABLE_API_TARGET`) C++ build error
  caused by npm auto-resolving optional `*` peer dependencies (ADR-008).
- Verified `npx expo prebuild --platform ios --clean`, Xcode iOS Simulator build (`npm run ios`),
  Metro bundle delivery (1,405 modules), and launch on iPhone 18 Pro (iOS 27.3).
