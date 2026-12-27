# Logger

> **Last updated:** 2026-12-27 15:45 IST  
> **Current milestone:** Milestone 1 — Project Foundation (awaiting owner approval for Milestone 2)  
> **Branch:** `feature/initial-dev`

---

## 1. Project Overview

Logger is a personal activity and data logging mobile application for **iPhone (iOS)** and
**Android**. This repository is the single living source of project context so any developer or AI
assistant can understand the architecture, baseline requirements, current implementation state, and
next steps without relying on prior conversations.

- **Functional source of truth:** [docs/PRD.md](docs/PRD.md) (transcribed from
  [docs/reference/Logger_Functional_PRD_v2.0.docx](docs/reference/Logger_Functional_PRD_v2.0.docx))
- **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Decision log (ADRs):** [docs/DECISIONS.md](docs/DECISIONS.md)
- **Feature tracker:** [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)
- **Changelog:** [docs/CHANGELOG.md](docs/CHANGELOG.md)

## 2. Product Vision

Allow one individual per installation to define custom categories and subcategories (unlimited
depth), configure activities with flexible tracking fields (Boolean, Numeric, Text, Time), schedule
recurring routines, configure optional targets, log one or more daily sessions over time, and review
history through reports, exports, and user-owned backups—all without fixed templates or a mandatory
cloud backend.

Examples (not restrictions): exercise and fitness, reading and learning, personal routines,
health-related observations, time spent, quantitative measurements, and general notes.

## 3. Core Product Principles

1. Local-first data storage.
2. Offline functionality for all core workflows.
3. User ownership and control of personal data.
4. Flexible category and activity structures.
5. Historical data integrity (missing/empty is never `0`, `false`, or `Not Done`).
6. Reliable, non-overwriting backup and validated full restore.
7. Simple, intuitive inline daily logging.
8. Cross-platform compatibility (iOS-first delivery, Android-compatible from day one).
9. Maintainable, layered architecture.
10. No app-owned backend, multi-user accounts, social features, or analytics.

## 4. Technology Stack

| Area                       | Choice                                               | Version                            |
| -------------------------- | ---------------------------------------------------- | ---------------------------------- |
| Framework                  | React Native                                         | `0.88.2`                           |
| UI Runtime                 | React                                                | `19.3.0`                           |
| Language                   | TypeScript (strict)                                  | `~6.0.3`                           |
| Platform Tooling           | Expo SDK 58 + Development Builds (`expo-dev-client`) | `~58.1.5` / `~58.0.23`             |
| Navigation                 | Expo Router (typed file-based routes)                | `~58.1.2`                          |
| Icons                      | `@expo/vector-icons` (`Ionicons`)                    | `^15.1.1`                          |
| Linting                    | ESLint 9 (`eslint-config-expo/flat`)                 | `^9.39.1`                          |
| Formatting                 | Prettier                                             | `^3.10.3`                          |
| Testing                    | Jest + `jest-expo` + React Native Testing Library    | `^30.5.2` / `~58.0.18` / `^14.1.1` |
| Database                   | SQLite (to be selected & configured in Milestone 2)  | Pending                            |
| State / Forms / Validation | To be evaluated in Milestone 2                       | Pending                            |

## 5. Architecture Overview

Logger uses a layered, cross-platform architecture modeled after clean backend layering:

- **`src/app/`** — Expo Router screens (thin presentation layer). Four primary bottom tabs:
  `Daily Log` (landing screen), `Reports`, `Activities`, `Settings`.
- **`src/components/`** — Reusable UI components.
- **`src/theme/`** — Semantic Light/Dark theme tokens following OS appearance.
- **`src/localization/`** — Centralised UI strings (English baseline; future-locale ready).
- **`src/services/`** — Platform-independent application services (Milestones 3–7).
- **`src/domain/`** — Pure TypeScript domain models, validation, unit conversions, aggregations,
  and status rules (ESLint blocks React Native, Expo, UI, and platform imports).
- **`src/data/`** — Local SQLite schema, migrations, and repositories (Milestone 2+).
- **`src/platform/{shared,ios,android}/`** — Platform-specific OS integrations (folder selection,
  persistent folder permissions, background scheduling) isolated behind shared TypeScript
  interfaces.

Native `ios/` and `android/` folders are generated via Expo Continuous Native Generation (CNG)
using `expo prebuild` and are ignored in Git. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 6. Repository Structure

```text
logger-app/
├── assets/images/             # Placeholder app icon and splash assets
├── docs/
│   ├── reference/             # Approved original Logger_Functional_PRD_v2.0.docx
│   ├── PRD.md                 # Markdown transcription of approved PRD v2.0
│   ├── ARCHITECTURE.md        # Architecture layers, boundaries & backup design
│   ├── DECISIONS.md           # Architecture Decision Records (ADR-001 .. ADR-007)
│   ├── IMPLEMENTATION_STATUS.md
│   └── CHANGELOG.md
├── prompts/                   # Project master development prompt
├── src/
│   ├── __tests__/             # App-level unit tests
│   ├── app/
│   │   ├── _layout.tsx        # Root stack + SafeAreaProvider + StatusBar
│   │   └── (tabs)/            # Daily Log, Reports, Activities, Settings
│   ├── components/            # Shared UI components + tests
│   ├── data/                  # Layer placeholder (Milestone 2+)
│   ├── domain/                # Pure TS layer placeholder (Milestone 2+)
│   ├── localization/          # Centralised UI strings (en.ts)
│   ├── platform/              # shared/, ios/, android/ adapter boundaries
│   ├── services/              # Application services placeholder (Milestone 3+)
│   └── theme/                 # Semantic Light/Dark tokens & useAppTheme hook
├── app.json                   # Expo app configuration & plugins
├── eslint.config.js           # ESLint flat config + domain boundary enforcement
├── jest.config.js             # Jest / jest-expo config
├── package.json
├── tsconfig.json              # Strict TypeScript config
└── README.md
```

## 7. Current Implementation Status

**Milestone 1 — Project Foundation** is complete, including native iOS development build
compilation (`npm run ios`) and verified launch on the iPhone 18 Pro (iOS 27.3) Simulator.

Verified on 2026-12-27:

- `pod --version`: `1.17.0` (installed via Homebrew per ADR-007)
- `npm run typecheck`: passed (0 errors)
- `npm run lint`: passed (0 errors, 0 warnings)
- `npm run format:check`: passed
- `npm test -- --watchAll=false`: passed (2/2 suites, 3/3 tests)
- `EXPO_OFFLINE=1 npx expo config --type public`: passed
- `EXPO_OFFLINE=1 npx expo export --platform ios`: passed (`2.9MB` Hermes bundle)
- `EXPO_OFFLINE=1 npx expo export --platform android`: passed (`2.9MB` Hermes bundle)
- `npx expo prebuild --platform ios --clean`: passed (CocoaPods installed cleanly)
- `npm run ios` + Simulator launch (`com.logger.personal` on iPhone 18 Pro, iOS 27.3): Xcode build
  succeeded, app installed, Metro bundled 1,405 modules (`8891ms`), and the `Daily Log` root
  screen rendered cleanly.

See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for full details.

## 8. Completed Features

- Repository & environment inspection (Node, npm, Git, Xcode, iOS simulators, Android SDK, JBR,
  Homebrew, CocoaPods check).
- Expo SDK 58 + React Native 0.88 + strict TypeScript + `expo-dev-client` project scaffold with
  minimal dependencies.
- Four-tab Expo Router navigation shell (`Daily Log`, `Reports`, `Activities`, `Settings`) opening
  directly onto `Daily Log`.
- Centralised English localisation module (`src/localization/`) and semantic Light/Dark theme tokens
  (`src/theme/`).
- Enforced architectural layer directories (`domain`, `data`, `services`, `platform/{shared,ios,android}`).
- ESLint 9 flat config, Prettier 3, Jest 30 + RNTL 14 setup with initial smoke tests.
- Complete documentation suite (`README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`,
  `docs/DECISIONS.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/CHANGELOG.md`).
- Updated `.gitignore` for React Native / Expo / CNG / macOS (replacing the initial Visual Studio
  template).

## 9. Features Currently in Development

- Milestone 1 is complete and awaiting owner approval to begin Milestone 2.

## 10. Pending Features

- **Milestone 2:** Domain models, SQLite selection/schema/migrations, repositories, state
  management, persistence tests.
- **Milestone 3:** Category/activity CRUD, unlimited nesting, reorder, duplicate, archive/restore,
  delete, hierarchical & flat views.
- **Milestone 4:** Recurring schedules, daily snapshots, date navigation, Boolean/Numeric/Text/Time
  fields, shortcut dictionary, multi-session inline editing, auto-save, daily list duplication.
- **Milestone 5:** Effective-dated targets, daily overrides, manual status overrides, unit
  conversions, aggregation & completion rules.
- **Milestone 6:** Search, filters, global report config, charts, Summary/Detailed PDF, CSV/Excel/JSON
  export & strict ID import, Recently Deleted (30 days), Undo (10 ops), bulk ops, Delete All.
- **Milestone 7:** Shared backup service, timestamped JSON backups, iOS & Android destination
  adapters, validated full restore.
- **Milestone 8:** UI polish, persisted Light/Dark/System themes, dynamic text audit, onboarding
  walkthrough, storage management, optional opt-in crash/perf diagnostics, release prep.
- **Milestone 9:** Android dev build, SAF adapter, DB/UI validation, background scheduling
  feasibility, regression testing.

## 11. Deferred Features

- Google Drive SDK backup destination.
- Other cloud-provider integrations.
- Complete scheduled background backup implementation and reboot testing.
- Application-level encryption and app PIN/biometric lock (excluded from initial release).

## 12. Important Architectural Decisions

- **ADR-001:** React Native + TypeScript + Expo SDK 58 development builds (accepted).
- **ADR-002:** Expo Router four-tab navigation with `Ionicons` (accepted).
- **ADR-003:** Strict TypeScript + ESLint-enforced domain layer boundary (accepted).
- **ADR-004:** Minimal dependency policy for Milestone 1 (accepted).
- **ADR-005:** ESLint 9 + Prettier 3 + Jest 30 + RNTL 14 toolchain (accepted).
- **ADR-006:** Centralised localisation & semantic theme tokens from day one (accepted).
- **ADR-007:** Installed CocoaPods (`1.17.0`) via Homebrew for native iOS dev builds (accepted).
- **ADR-008:** Pinned Expo SDK 58 optional peer versions (`react-native-worklets@0.13.3`,
  `react-native-reanimated@4.7.1`, `react-native-gesture-handler@~3.3.0`, `react-dom@19.3.0`) via
  `package.json` `overrides` (accepted).

## 13. Known Limitations and Risks

- **Java not on default `PATH`:** Android Studio bundles JBR at
  `/Applications/Android Studio.app/Contents/jbr/Contents/Home`; set `JAVA_HOME` when building
  Android in Milestone 9.
- **Limited RAM (8 GB on M1):** Avoid running iOS Simulator and Android Emulator simultaneously.
- **Placeholder bundle IDs:** `com.logger.personal` is set in `app.json` for development; confirm
  final Apple/Google reverse-DNS identifiers before signing/store setup.
- **`npm` install-script warning:** npm 12 blocked optional native file-watcher scripts (`fsevents`,
  `@parcel/watcher`). Metro still works; optional to review via `npm install-scripts ls`.
- **Android SDK version:** `platforms/android-37.0` and `build-tools/36.0.0` are installed; verify
  Gradle/Expo SDK 58 compatibility when running Android builds in Milestone 9.
- **No app-level encryption in v1:** Initial release relies on OS device security; backups are not
  app-encrypted and this must be clearly disclosed in the UI.
- **Watchman not installed:** Optional; Metro falls back without it.

## 14. Development Environment Setup

Inspected on this machine (2026-12-27):

| Component          | Detected Value                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hardware / OS      | MacBook Pro M1, 8 GB RAM, macOS `27.0.1` (`26A434`)                                                                                                    |
| Node.js / npm      | `v26.9.0` / `12.2.0`                                                                                                                                   |
| Git                | `2.54.0`                                                                                                                                               |
| Xcode / Simulators | Xcode `27.3` (`27C47`), iOS `27.3` simulators available                                                                                                |
| Physical iPhone    | Paired (`iOS 27.2.1`, offline during inspection)                                                                                                       |
| Android SDK        | `ANDROID_HOME=/Users/shashank/Library/Android/sdk`, `adb`, `build-tools/36.0.0`, `platforms/android-37.0`, `system-images/android-34` & `android-37.0` |
| Java               | Not on default `PATH`; Android Studio JBR present at `/Applications/Android Studio.app/Contents/jbr/Contents/Home`                                     |
| Homebrew           | Installed (`/opt/homebrew/bin/brew`)                                                                                                                   |
| CocoaPods          | `1.17.0` (installed via `brew install cocoapods`)                                                                                                      |
| Watchman           | Not installed (optional)                                                                                                                               |

## 15. Installation Instructions

```bash
npm install
```

Before running a native iOS development build (if CocoaPods is not yet installed):

```bash
brew install cocoapods
```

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

## 17. Commands to Execute Tests & Quality Checks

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
  2. Run `npm run ios` (triggers `expo prebuild` if `ios/` is missing, installs pods, compiles in
     Xcode, and launches on the booted/selected iOS Simulator).
- **Android development build (Milestone 9):**
  1. Export `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
  2. Run `npm run android`.
- **JS Bundle smoke check (no native compile required):**
  - `npx expo export --platform ios --output-dir dist/ios`
  - `npx expo export --platform android --output-dir dist/android`

## 19. Current Milestone

**Milestone 1 — Project Foundation** (complete; verified on iOS Simulator, awaiting owner approval
for Milestone 2).

## 20. Next Recommended Task

1. Review Milestone 1 and commit the baseline on `feature/initial-dev`.
2. Approve starting **Milestone 2 — Architecture and Data Foundation** (domain models, SQLite
   selection/schema/migrations, repositories, state management evaluation, and persistence tests).

## 21. Last Updated

`2026-12-27 15:45 IST`
