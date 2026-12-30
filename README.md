# Logger

> **Last updated:** 2026-12-30  
> **Current milestone:** Milestone 2 — Architecture and Data Foundation (complete)  
> **Milestone 1:** Complete and verified  
> **Milestone 2 architecture:** Approved and implemented  
> **Branch:** `feature/helium-dev-2`

---

## 1. Project Overview

Logger is a personal activity and data logging mobile application for **iPhone (iOS)** and **Android**.

This repository is the single living source of project context so any developer or AI assistant can understand the architecture, baseline requirements, current implementation state and next steps without relying on prior conversations.

- **Functional source of truth:** [docs/PRD.md](docs/PRD.md)
- **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Detailed Milestone 2 architecture:** [docs/reference/Logger_Milestone_2_Architecture.md](docs/reference/Logger_Milestone_2_Architecture.md)
- **Decision log (ADRs):** [docs/DECISIONS.md](docs/DECISIONS.md)
- **Feature tracker:** [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)
- **Changelog:** [docs/CHANGELOG.md](docs/CHANGELOG.md)

## 2. Product Vision

Allow one individual per installation to define custom categories and subcategories (unlimited depth), configure activities with flexible tracking fields (Boolean, Numeric, Text, Time), schedule recurring routines, configure optional targets, log one or more daily sessions over time, and review history through reports, exports and user-owned backups—all without fixed templates or a mandatory cloud backend.

Examples (not restrictions): exercise and fitness, reading and learning, personal routines, health-related observations, time spent, quantitative measurements and general notes.

## 3. Core Product Principles

1. Local-first data storage.
2. Offline functionality for all core workflows.
3. User ownership and control of personal data.
4. Flexible category and activity structures.
5. Historical data integrity: missing/empty is never `0`, `false` or `Not Done`.
6. Reliable, non-overwriting backup and validated full restore.
7. Simple, intuitive inline daily logging.
8. Cross-platform compatibility: iOS-first delivery, Android-compatible from day one.
9. Maintainable, layered architecture.
10. No app-owned backend, multi-user accounts, social features or analytics.

## 4. Technology Stack

| Area                    | Choice                                               | Version / Status                         |
| ----------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Framework               | React Native                                         | `0.88.2`                                 |
| UI Runtime              | React                                                | `19.3.0`                                 |
| Language                | TypeScript (strict)                                  | `~6.0.3`                                 |
| Platform Tooling        | Expo SDK 58 + Development Builds (`expo-dev-client`) | `~58.1.5` / `~58.0.23`                   |
| Navigation              | Expo Router (typed file-based routes)                | `~58.1.2`                                |
| Icons                   | `@expo/vector-icons` (`Ionicons`)                    | `^15.1.1`                                |
| Linting                 | ESLint 9 (`eslint-config-expo/flat`)                 | `^9.39.1`                                |
| Formatting              | Prettier                                             | `^3.10.3`                                |
| Testing                 | Jest + `jest-expo` + React Native Testing Library    | `^30.5.2` / `~58.0.18` / `^14.1.1`       |
| Database                | Expo SQLite (`expo-sqlite`)                          | `~58.0.20`; implemented and tested       |
| Migrations              | Versioned, immutable SQLite migrations (v1, v2)      | Implemented and tested                   |
| Repository Architecture | Ports and Adapters (11 SQLite adapters + mappers)    | Implemented and tested                   |
| Identifier Strategy     | UUIDv4 through injectable interface                  | Implemented and tested                   |
| Numeric Storage         | `numeric_milli INTEGER`                              | Implemented and tested                   |
| Domain Validation       | Pure TypeScript validation + unit conversion         | Implemented and tested                   |
| Expo Crypto             | Cryptographically secure UUIDv4 generation           | `~58.0.9`; implemented and tested        |
| UI State                | React state/Context; Zustand optional                | No decision to install Zustand           |
| Test SQLite Driver      | Node 26 built-in `node:sqlite`                       | Evaluated and used for integration tests |

Dependencies must be installed only when the implementation step requires them. Verify Expo SDK compatibility before installing Expo modules.

## 5. Architecture Overview

Logger uses a layered, cross-platform architecture modelled after clean backend layering.

- **`src/app/`** — Expo Router screens (thin presentation layer). Four primary bottom tabs: `Daily Log` (landing screen), `Reports`, `Activities`, `Settings`.
- **`src/components/`** — Reusable UI components.
- **`src/theme/`** — Semantic Light/Dark theme tokens following OS appearance.
- **`src/localization/`** — Centralised UI strings (English baseline; future-locale ready).
- **`src/services/`** — Platform-independent application services and use cases.
- **`src/domain/`** — Pure TypeScript domain models, validation, unit conversions, aggregations and status rules. ESLint blocks React Native, Expo, UI and platform imports.
- **`src/data/`** — Local SQLite schema, migrations and repositories.
- **`src/platform/{shared,ios,android}/`** — Platform-specific OS integrations isolated behind shared TypeScript interfaces.

Native `ios/` and `android/` folders are generated via Expo Continuous Native Generation (CNG) using `expo prebuild` and are ignored in Git.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/reference/Logger_Milestone_2_Architecture.md](docs/reference/Logger_Milestone_2_Architecture.md).

### 5.1 Approved Milestone 2 architecture

Milestone 2 implementation is complete. Domain foundation, numeric and common validation, injectable UUIDv4 generation, unit catalogue/conversion, Expo SQLite initialization (lazy), migrations v1–v2, all 11 repository contracts/adapters/mappers, and transaction management with a configured exclusive connection are implemented and tested.

**Domain**

- Pure TypeScript.
- No React Native, Expo, SQLite or platform imports.
- Entities, value objects, validation and business rules remain independent of persistence.

**Persistence**

- Expo SQLite is the approved production database direction.
- SQLite is the persistent source of truth.
- Use versioned, immutable, forward-only migrations.
- Use parameterised SQL and transactions for logically atomic operations.

**Repositories**

- Use Ports and Adapters.
- Repository contracts remain independent of SQLite.
- SQLite implementations and row mappers live in `src/data/`.

**Identifiers**

- UUIDv4 strings for entity IDs.
- ID generation through an injectable `IdGenerator` interface.

**Numeric values**

- Store numeric values as integer thousandths using `numeric_milli INTEGER`.
- Maximum absolute numeric value: 9 trillion.
- Maximum precision: three decimal places.
- Reject excess precision; never silently round.
- Preserve negative, zero and positive values.

**State management**

- SQLite remains the persistent source of truth.
- Zustand is optional and will only be adopted if actual UI requirements justify it.

**Testing**

- Evaluate Node 26 built-in `node:sqlite` for repository integration tests.
- Run Expo SQLite persistence smoke tests on actual iOS and Android builds.
- The Node driver evaluation must not create a second production persistence implementation.

## 6. Repository Structure

```text
logger-app/
├── assets/images/             # Placeholder app icon and splash assets
├── docs/
│   ├── reference/             # Original and detailed architecture references
│   ├── PRD.md                 # Markdown transcription of approved PRD
│   ├── ARCHITECTURE.md        # Architecture layers, boundaries and backup design
│   ├── DECISIONS.md           # Architecture Decision Records
│   ├── IMPLEMENTATION_STATUS.md
│   └── CHANGELOG.md
├── prompts/                   # Project master development prompt
├── src/
│   ├── __tests__/             # App-level unit tests
│   ├── app/
│   │   ├── _layout.tsx        # Root stack + SafeAreaProvider + StatusBar
│   │   └── (tabs)/            # Daily Log, Reports, Activities, Settings
│   ├── components/            # Shared UI components + tests
│   ├── data/                  # SQLite persistence layer (Milestone 2)
│   ├── domain/                # Pure TypeScript domain layer (Milestone 2)
│   ├── localization/          # Centralised UI strings (en.ts)
│   ├── platform/
│   │   ├── shared/            # Shared adapter contracts
│   │   ├── ios/               # iOS-specific adapters
│   │   └── android/           # Android-specific adapters
│   ├── services/              # Application services and use cases
│   └── theme/                 # Semantic Light/Dark tokens and useAppTheme hook
├── app.json                   # Expo app configuration and plugins
├── eslint.config.js           # ESLint flat config + domain boundary enforcement
├── jest.config.js             # Jest / jest-expo config
├── package.json
├── tsconfig.json              # Strict TypeScript config
└── README.md
```

The detailed subfolder structure for domain and data implementation will be introduced incrementally in Milestone 2.

## 7. Current Implementation Status

**Milestone 1 — Project Foundation** is complete, including native iOS development build compilation (`npm run ios`) and verified launch on the iPhone 18 Pro (iOS 27.3) Simulator.

**Milestone 2 — Architecture and Data Foundation** is in progress. The initial domain foundation, numeric validation, common domain validation and injectable UUIDv4 generation have been implemented and tested. SQLite persistence has not yet been implemented.

Verified on 2026-12-27:

- `pod --version`: `1.17.0` (installed via Homebrew per ADR-007)
- `npm run typecheck`: passed (0 errors)
- `npm run lint`: passed (0 errors, 0 warnings)
- `npm run format:check`: passed
- `npm test -- --watchAll=false`: passed (2/2 suites, 3/3 tests)
- `EXPO_OFFLINE=1 npx expo config --type public`: passed
- `EXPO_OFFLINE=1 npx expo export --platform ios`: passed (`2.9MB` Hermes bundle)
- `EXPO_OFFLINE=1 npx expo export --platform android`: passed (`2.9MB` Hermes bundle)
- `npx expo prebuild --platform ios --clean`: passed
- `npm run ios` + Simulator launch (`com.logger.personal` on iPhone 18 Pro, iOS 27.3): Xcode build succeeded, app installed, Metro bundled 1,405 modules and the `Daily Log` placeholder screen rendered cleanly.

See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for full details.

## 8. Completed Features

- Repository and environment inspection (Node, npm, Git, Xcode, iOS simulators, Android SDK, JBR, Homebrew, CocoaPods).
- Expo SDK 58 + React Native 0.88 + strict TypeScript + `expo-dev-client` project scaffold with minimal dependencies.
- Four-tab Expo Router navigation shell (`Daily Log`, `Reports`, `Activities`, `Settings`) opening directly onto `Daily Log`.
- Centralised English localisation module (`src/localization/`) and semantic Light/Dark theme tokens (`src/theme/`).
- Enforced architectural layer directories (`domain`, `data`, `services`, `platform/{shared,ios,android}`).
- ESLint 9 flat config, Prettier 3, Jest 30 + RNTL 14 setup with initial smoke tests.
- Documentation suite (`README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/CHANGELOG.md`).
- Updated `.gitignore` for React Native / Expo / CNG / macOS.

## 9. Features Currently in Development

- Milestone 2: Unit catalogue, conversion foundation and SQLite persistence architecture.
- Continued implementation and documentation reconciliation.

## 10. Pending Features

- **Milestone 2:** Complete — domain models, validation, unit conversions, UUID generation, SQLite initialization/migrations (v1–v2), 11 repository contracts/adapters, transaction management, Node `node:sqlite` integration tests, and previously reported iOS/Android native SQLite smoke tests (13/13 checks passing on each platform).
- **Milestone 3:** Category/activity CRUD, unlimited nesting, reorder, duplicate, archive/restore, delete, hierarchical and flat views.
- **Milestone 4:** Recurring schedules, daily snapshots, date navigation, Boolean/Numeric/Text/Time fields, shortcut dictionary, multi-session inline editing, auto-save, daily list duplication.
- **Milestone 5:** Effective-dated targets, daily overrides, manual status overrides, unit conversions, aggregation and completion rules.
- **Milestone 6:** Search, filters, global report config, charts, Summary/Detailed PDF, CSV/Excel/JSON export and strict ID import, Recently Deleted (30 days), Undo (10 ops), bulk operations and Delete All.
- **Milestone 7:** Shared backup service, timestamped JSON backups, iOS and Android destination adapters, validated full restore.
- **Milestone 8:** UI polish, persisted Light/Dark/System themes, dynamic text audit, onboarding walkthrough, storage management, optional opt-in crash/performance diagnostics and release preparation.
- **Milestone 9:** Android development build, SAF adapter, database/UI validation, background scheduling feasibility and regression testing.

## 11. Deferred Features

- Google Drive SDK backup destination.
- Other cloud-provider integrations.
- Complete scheduled background backup implementation and reboot testing.
- Application-level encryption and app PIN/biometric lock (excluded from initial release).
- Zustand unless actual UI requirements justify it.
- Additional SQLite testing package unless Node built-in SQLite proves unsuitable.

## 12. Important Architectural Decisions

- **ADR-001:** React Native + TypeScript + Expo SDK 58 development builds (accepted).
- **ADR-002:** Expo Router four-tab navigation with `Ionicons` (accepted).
- **ADR-003:** Strict TypeScript + ESLint-enforced domain layer boundary (accepted).
- **ADR-004:** Minimal dependency policy for Milestone 1 (accepted).
- **ADR-005:** ESLint 9 + Prettier 3 + Jest 30 + RNTL 14 toolchain (accepted).
- **ADR-006:** Centralised localisation and semantic theme tokens from day one (accepted).
- **ADR-007:** Installed CocoaPods (`1.17.0`) via Homebrew for native iOS development builds (accepted).
- **ADR-008:** Pinned Expo SDK 58 optional peer versions via `package.json` overrides (accepted).
- **ADR-009:** UUIDv4 identifiers through an injectable ID-generation interface (accepted).
- **ADR-010:** Numeric milli-unit storage, three decimal places and ±9 trillion range (accepted).
- **ADR-011:** Expo SQLite and versioned migrations as the persistence architecture (accepted direction).
- **ADR-012:** Ports and Adapters repository architecture (accepted).
- **ADR-013:** Node built-in SQLite evaluation for repository tests (evaluation approved; feasibility pending).
- **ADR-014:** Zustand optional, based on demonstrated UI need (accepted).
- **ADR-015:** Root-level activities and case-insensitive shortcut uniqueness (accepted).

See [docs/DECISIONS.md](docs/DECISIONS.md) for full records.

## 13. Known Limitations and Risks

- **Java not on default `PATH`:** Android Studio bundles JBR at `/Applications/Android Studio.app/Contents/jbr/Contents/Home`; set `JAVA_HOME` when building Android.
- **Limited RAM (8 GB on M1):** Avoid running iOS Simulator and Android Emulator simultaneously.
- **Placeholder bundle IDs:** `com.logger.personal` is set in `app.json` for development; confirm final Apple/Google reverse-DNS identifiers before signing/store setup.
- **npm install-script warning:** npm 12 blocked optional native file-watcher scripts (`fsevents`, `@parcel/watcher`). Metro still works; optional to review via `npm install-scripts ls`.
- **Android SDK version:** `platforms/android-37.0` and `build-tools/36.0.0` are installed; verify Gradle/Expo SDK compatibility when running Android builds.
- **No app-level encryption in v1:** Initial release relies on OS device security; backups are not app-encrypted and this must be clearly disclosed in the UI.
- **Watchman not installed:** Optional; Metro falls back without it.
- **SQLite not yet installed:** Expo SQLite is approved but must be installed through Expo-compatible dependency tooling in Milestone 2.
- **Android native validation pending:** Android bundle export passed, but a full native Android build and SQLite validation remain future work.

## 14. Development Environment Setup

Inspected on this machine (2026-12-27):

| Component          | Detected Value                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Hardware / OS      | MacBook Pro M1, 8 GB RAM, macOS `27.0.1` (`26A434`)                                                                                        |
| Node.js / npm      | `v26.9.0` / `12.2.0`                                                                                                                       |
| Git                | `2.54.0`                                                                                                                                   |
| Xcode / Simulators | Xcode `27.3` (`27C47`), iOS 27.3 simulators available                                                                                      |
| Physical iPhone    | Paired (`iOS 27.2.1`, offline during inspection)                                                                                           |
| Android SDK        | `ANDROID_HOME=/Users/shashank/Library/Android/sdk`, `adb`, `build-tools/36.0.0`, `platforms/android-37.0`, system images Android 34 and 37 |
| Java               | Not on default `PATH`; Android Studio JBR at `/Applications/Android Studio.app/Contents/jbr/Contents/Home`                                 |
| Homebrew           | Installed (`/opt/homebrew/bin/brew`)                                                                                                       |
| CocoaPods          | `1.17.0` (installed via `brew install cocoapods`)                                                                                          |
| Watchman           | Not installed (optional)                                                                                                                   |

## 15. Installation Instructions

```bash
npm install
```

Before running a native iOS development build, if CocoaPods is not installed:

```bash
brew install cocoapods
```

When adding Expo modules, prefer Expo's dependency tooling and verify compatibility with the current SDK.

## 16. Commands to Run the Application

```bash
# Start Metro bundler for Expo development build
npm start

# Generate native iOS project (CNG)
npm run prebuild:ios

# Build and launch iOS development build (requires CocoaPods)
npm run ios

# Build and launch Android development build (requires JAVA_HOME)
npm run android
```

## 17. Commands to Execute Tests and Quality Checks

```bash
npm run typecheck     # Strict TypeScript check
npm run lint          # ESLint + domain layer boundary checks
npm run format:check  # Prettier formatting check
npm run format        # Auto-format files with Prettier
npm test              # Jest + React Native Testing Library
```

## 18. Build Instructions

- **iOS development build (local):**
  1. Ensure CocoaPods is installed (`brew install cocoapods`).
  2. Run `npm run ios` (triggers `expo prebuild` if `ios/` is missing, installs pods, compiles in Xcode and launches on the booted/selected iOS Simulator).

- **Android development build:**
  1. Export `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
  2. Run `npm run android`.
  3. Full Android native build and SQLite validation are tracked in Milestone 9 and Milestone 2 respectively.

- **JS Bundle smoke check (no native compile required):**
  - `npx expo export --platform ios --output-dir dist/ios`
  - `npx expo export --platform android --output-dir dist/android`

## 19. Current Milestone

**Milestone 2 — Architecture and Data Foundation**

- Architecture approved on 2026-12-28.
- Domain foundation, numeric validation, common validation, injectable UUIDv4 generation, and unit catalogue/conversion implemented and tested.
- Expo SQLite (`~58.0.20`), database initialization (lazy), versioned migrations (v1, v2), all 11 repository contracts/adapters/mappers, and transaction management (`withConfiguredExclusiveTransactionAsync` + `ExpoSqliteTransactionRunner`) implemented and tested.
- Synchronous nested-transaction runtime guard added to `ExpoSqliteTransactionRunner`.
- Previously reported iOS simulator and Android emulator native SQLite smoke tests passed (13/13 checks on each platform after the exclusive-transaction fix).

## 20. Next Recommended Task

Milestone 2 is complete and ready for closure. Next steps:

1. Remove temporary development smoke-test files (`src/dev/bigint-smoke-test.ts`, `src/dev/sqlite-smoke-test.ts`) and the import in `src/app/_layout.tsx` when ready.
2. Begin Milestone 3 (Category and activity management UI and use cases), including wiring `initializeLoggerDatabase()` into startup when screens need persisted data.

## 21. Last Updated

`2026-12-30`
