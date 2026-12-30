# Logger — Implementation Status Tracker

> **Last updated:** 2026-12-30  
> **Current milestone:** Milestone 3 — Category and Activity Management (in progress)  
> **Milestone 1:** Complete and verified  
> **Milestone 2:** Complete and verified (architecture approved, implemented, and tested)

Statuses: `Not started` | `In progress` | `Implemented` | `Tested` | `Deferred` | `Blocked`

**Status policy:** `Implemented` means the code or documentation exists. `Tested` means the relevant verification was actually executed and passed. Architecture approval alone does not make an implementation item complete.

---

## Milestone 1 — Project Foundation

| Feature / Area                            | Status      | Details & Files                                                                                                                            | Tests / Verification                                                          | Remaining Work / Gaps                                               |
| ----------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Repository and environment inspection     | Tested      | Audited Node 26.9.0, npm 12.2.0, Git 2.54.0, Xcode 27.3, iOS 27.3 simulators, Android SDK, Android Studio JBR, Homebrew and CocoaPods      | Environment inspected                                                         | Recheck only when environment changes                               |
| Expo + RN + TypeScript scaffold           | Tested      | Expo SDK 58 (`~58.1.5`), RN `0.88.2`, React `19.3.0`, `expo-dev-client`, strict `tsconfig.json`, trimmed dependencies and CNG `.gitignore` | Expo config passed; typecheck passed; iOS and Android Hermes bundles exported | Native dependencies added in future milestones require fresh builds |
| Four-tab navigation foundation            | Tested      | Expo Router under `src/app/`: Daily Log, Reports, Activities and Settings                                                                  | Bundled in iOS and Android exports; typecheck and lint passed                 | Functional screens in later milestones                              |
| Centralised localisation and theme tokens | Tested      | `src/localization/en.ts`, `src/theme/`, `ScreenPlaceholder.tsx`                                                                            | 2/2 Jest suites and 3/3 tests passed                                          | User-selectable theme persistence in Milestone 8                    |
| Architectural layer boundaries            | Implemented | `src/domain/`, `src/data/`, `src/services/`, `src/platform/{shared,ios,android}/`; ESLint domain import restriction                        | `npm run lint` passed                                                         | Actual domain models and persistence in Milestone 2                 |
| Lint, format and test toolchain           | Tested      | ESLint 9, Prettier 3, Jest 30 (`jest-expo`), React Native Testing Library 14                                                               | Typecheck, lint, format check and tests passed                                | Maintain on every task                                              |
| Documentation suite                       | Implemented | README, PRD, architecture, ADRs, implementation status and changelog                                                                       | Format check passed at the time of verification                               | Keep updated as milestones progress                                 |
| Native iOS development build launch       | Tested      | CocoaPods `1.17.0` installed via Homebrew; Expo SDK 58 peer dependency overrides; app launched on iPhone 18 Pro simulator                  | `npm run ios` compiled; Metro bundled; Daily Log placeholder rendered         | Rebuild when native dependencies change                             |
| Android compatibility baseline            | Tested      | Shared dependencies selected for Android; no Apple-only APIs in shared code                                                                | Expo Android export succeeded                                                 | Full Android build, SQLite and SAF validation in Milestones 2 and 9 |

### Milestone 1 verification record

Verified on 2026-12-27:

- `pod --version`: `1.17.0`
- `npm run typecheck`: passed, 0 errors
- `npm run lint`: passed, 0 errors and 0 warnings
- `npm run format:check`: passed
- `npm test -- --watchAll=false`: passed, 2/2 suites and 3/3 tests
- `EXPO_OFFLINE=1 npx expo config --type public`: passed
- `EXPO_OFFLINE=1 npx expo export --platform ios`: passed
- `EXPO_OFFLINE=1 npx expo export --platform android`: passed
- `npx expo prebuild --platform ios --clean`: passed
- `npm run ios`: native build and simulator launch succeeded

These results describe the Milestone 1 baseline. Milestone 2 has since begun; see the implementation tracker below for its verified progress.

---

## Milestone 2 — Architecture and Data Foundation

**Architecture status:** Approved on 2026-12-28.  
**Implementation status:** Complete (ready for closure).

| Feature / Area                   | Status      | Details / Files                                                                                                                                                                                                               | Verification                                                                                                                                                                                            |
| -------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain model foundation          | Tested      | `src/domain/enums/`, `entities/`, `value-objects/`                                                                                                                                                                            | Typecheck, lint and domain tests passed                                                                                                                                                                 |
| Numeric representation           | Tested      | `src/domain/validation/numeric.ts`; exact decimal parsing and formatting using integer milli-units                                                                                                                            | Numeric boundary, precision, negative, zero and safe-integer tests passed                                                                                                                               |
| Common domain validation         | Tested      | `src/domain/validation/common.ts`                                                                                                                                                                                             | Calendar dates, timestamps, durations, units, sessions and targets validated                                                                                                                            |
| Identifier generation            | Tested      | `src/domain/ports/id-generator.ts`; `src/platform/shared/expo-crypto-id-generator.ts`                                                                                                                                         | Injectable UUIDv4 generator tests passed                                                                                                                                                                |
| Expo Crypto dependency           | Tested      | `expo-crypto` in `package.json`                                                                                                                                                                                               | iOS native development build compiled and launched                                                                                                                                                      |
| Unit catalogue and conversion    | Tested      | `src/domain/units/` catalogue, rational arithmetic, conversion, aggregation and display-unit selection                                                                                                                        | Domain unit tests passed                                                                                                                                                                                |
| Expo SQLite dependency           | Tested      | `expo-sqlite` `~58.0.20` installed with `npx expo install expo-sqlite`; config plugin added                                                                                                                                   | Package version matches Expo SDK 58; previously reported iOS and Android native smoke tests passed (13/13 checks each)                                                                                  |
| Database initialization          | Tested      | `src/data/sqlite/database/`: open `logger.db` lazily, enable and verify foreign keys, request and verify WAL                                                                                                                  | Jest tests passed; previously reported iOS and Android native smoke tests passed (not rerun in this pass)                                                                                               |
| Versioned migrations             | Tested      | Registry includes versions 1 and 2; `schema_migrations` infrastructure and configured exclusive-transaction runner                                                                                                            | Fake-query runner tests and Node `node:sqlite` tests passed; previously reported iOS and Android native smoke tests passed                                                                              |
| Initial logical schema           | Tested      | `001_initial_schema.ts` creates the 15 tables; `002_report_configuration_singleton.ts` enforces one report configuration                                                                                                      | Node `node:sqlite` applied both migrations, reopened a file-backed database, and exercised uniqueness, foreign-key and CHECK constraints; previously reported iOS and Android native smoke tests passed |
| Repository contracts             | Implemented | `src/domain/ports/repositories/`                                                                                                                                                                                              | Typecheck and lint passed                                                                                                                                                                               |
| SQLite repositories              | Tested      | All 11 adapters and row mappers are in `src/data/sqlite/`                                                                                                                                                                     | Node `node:sqlite` CRUD, list, constraint, malformed-row and reopen tests passed; previously reported iOS and Android native smoke tests passed                                                         |
| Transaction management           | Tested      | `TransactionRunner` in `src/services/application/transaction/`; `withConfiguredExclusiveTransactionAsync` + `ExpoSqliteTransactionRunner` (with sync nested-transaction guard); example use case `createCategoryWithActivity` | Node `node:sqlite` and Jest tests (incl. exclusive-transaction FK-before-`BEGIN IMMEDIATE` and sync nested guard) passed; previously reported iOS and Android native smoke tests passed (13/13 each)    |
| Node built-in SQLite evaluation  | Tested      | Node 26.9.0 `node:sqlite` via a test-only `SqliteExecutor`; Expo SQLite remains the production database                                                                                                                       | Parameterized SQL, foreign keys, CHECK constraints, in-memory journal mode and file-backed WAL were verified                                                                                            |
| Expo SQLite platform smoke tests | Tested      | `src/dev/sqlite-smoke-test.ts` (temporary dev helper)                                                                                                                                                                         | Previously reported passing on iOS simulator and Android emulator (13/13 checks on each platform after the exclusive-transaction fix; not rerun in this pass)                                           |
| UI state management              | Deferred    | Zustand optional per ADR-014; not installed                                                                                                                                                                                   | Re-evaluate only if Milestone 3+ UI requirements justify it                                                                                                                                             |

### Milestone 2 implementation sequence

| Step | Deliverable                                                  | Status |
| ---- | ------------------------------------------------------------ | ------ |
| 1    | Domain enums, entities and value types                       | Tested |
| 2.1  | Numeric representation and validation                        | Tested |
| 2.2  | Common domain validation rules                               | Tested |
| 2.3  | Injectable UUIDv4 ID generator                               | Tested |
| 3    | Unit catalogue and conversion foundation                     | Tested |
| 4    | SQLite initialization and migration runner                   | Tested |
| 5    | Initial schema and constraints                               | Tested |
| 6    | Repository interfaces and SQLite implementations             | Tested |
| 7    | Transaction management and application use-case boundary     | Tested |
| 8    | Domain and SQLite integration tests                          | Tested |
| 9    | iOS persistence smoke test                                   | Tested |
| 10   | Android compatibility validation                             | Tested |
| 11   | Final documentation and implementation-status reconciliation | Tested |

No Milestone 3 UI work should be mixed into this milestone.

---

## Upcoming Milestones

| Milestone                                         | Scope                                                                                                                                                                                                                                                                                                                                                                                     | Status      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Milestone 3 — Category and activity management    | Step 3.1 tested (`AppDependenciesProvider`, `loadActivitiesOverview`, `useActivitiesOverview`). Step 3.2 tested (category/activity create & rename, tracking-field create/edit/soft-delete/reorder, forms). Step 3.3 tested (expand/collapse, atomic combined update/move with cycle checks, sibling reordering, hierarchical/flat views). Duplication and archive/delete remain pending. | In progress |
| Milestone 4 — Daily logging                       | Recurring schedules, daily snapshots, date navigation, Boolean/Numeric/Text/Time fields, shortcuts, multi-session inline editing, auto-save, daily list duplication                                                                                                                                                                                                                       | Not started |
| Milestone 5 — Targets and calculations            | Effective-dated targets, daily overrides, manual status overrides, unit conversions, aggregation and completion rules                                                                                                                                                                                                                                                                     | Not started |
| Milestone 6 — Search, reports and data management | Search, filters, global report layout, charts, Summary/Detailed PDF, CSV/Excel/JSON export and strict ID import, Recently Deleted (30 days), Undo (10 ops), bulk operations, Delete All                                                                                                                                                                                                   | Not started |
| Milestone 7 — Backup and restore                  | Platform-independent backup service, timestamped non-overwriting JSON backups, iOS and Android destination adapters, validated full restore                                                                                                                                                                                                                                               | Not started |
| Milestone 8 — UI refinement and release readiness | Visual polish, persisted Light/Dark/System themes, accessibility/dynamic text audit, onboarding walkthrough, storage management, opt-in diagnostics evaluation, production build preparation                                                                                                                                                                                              | Not started |
| Milestone 9 — Android validation and completion   | Android development build, SAF adapter, database/UI validation, background scheduling feasibility, regression tests                                                                                                                                                                                                                                                                       | Not started |

---

## Deferred Features

| Capability                                              | Status   | Notes                                                                        |
| ------------------------------------------------------- | -------- | ---------------------------------------------------------------------------- |
| Google Drive SDK backup destination                     | Deferred | Parked; not blocking core development                                        |
| Other cloud-provider integrations                       | Deferred | Parked                                                                       |
| Complete scheduled background backup and reboot testing | Deferred | OS-dependent best-effort timing; isolated behind scheduling interface        |
| Application-level encryption and app lock               | Deferred | Explicitly excluded from initial release                                     |
| Zustand                                                 | Optional | No dependency until actual UI requirements justify it                        |
| Additional SQLite test package                          | Deferred | Consider only if Node built-in SQLite evaluation fails to meet testing needs |
| React Hook Form                                         | Deferred | Evaluate when forms are implemented                                          |
| Zod                                                     | Deferred | Evaluate against domain validation needs                                     |

---

## Implementation Rules

1. Update this tracker when work is actually implemented or tested.
2. Do not mark a task `Tested` without an executed verification result.
3. Record important test commands and outcomes.
4. Keep architecture approval separate from implementation status.
5. If a design change is required, update the relevant ADR and architecture reference.
6. Do not begin the next milestone until the current milestone's completion criteria are met and the product owner approves proceeding.
