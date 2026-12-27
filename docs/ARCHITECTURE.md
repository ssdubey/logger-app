# Logger — Architecture Overview

> **Status:** Milestone 1 Baseline (Project Foundation)  
> **Updated:** 27 December 2026

This document describes the architectural design of Logger. Sections covering future milestones
(database schema, state management, backup adapters) define the target boundaries and will be
expanded as each milestone is approved and implemented.

---

## 1. Architecture Principles

1. **Local-first and offline-first:** No app-owned backend. All core workflows execute on-device.
2. **iOS-first, Android-compatible from day one:** Shared TypeScript/React Native code implements all
   business rules, data access, validation, and UI. Platform-specific OS integrations live behind
   interfaces.
3. **Strict layer separation:** Comparable to clean layered architecture in Java backends
   (controller/UI → application service → domain model → repository port/adapter → platform adapter).
4. **Historical data integrity:** Immutable stable IDs, explicit distinction between `null`/missing
   and recorded `0`/`false`, future-only defaults for configuration changes, and transactional writes.
5. **Minimal, proven dependencies:** Every major dependency is evaluated and recorded in
   `docs/DECISIONS.md` before adoption.
6. **Maintainability over cleverness:** Clear modules, strict TypeScript, enforced import rules, and
   automated tests.

---

## 2. Application Layers

```
src/
  app/                 Presentation routes (Expo Router file-based navigation)
  components/          Reusable UI components
  theme/               Semantic Light/Dark theme tokens and hooks
  localization/        Centralised UI strings (English baseline, future-locale ready)
  services/            Platform-independent application services (Milestones 3–7)
  domain/              Pure TypeScript domain models, validation & calculations (Milestone 2+)
  data/                Local SQLite schema, migrations & repositories (Milestone 2+)
  platform/
    shared/            Cross-platform adapter interfaces & contracts
    ios/               iOS-only native integration adapters (e.g., security-scoped bookmarks)
    android/           Android-only native integration adapters (e.g., SAF persisted URIs)
```

### Analogy for Java Backend Developers

| Mobile / Logger Layer                | Java / Spring Equivalent                                          |
| ------------------------------------ | ----------------------------------------------------------------- |
| `src/app/` (Expo Router screens)     | Thin controllers / view handlers                                  |
| `src/components/`                    | Reusable view templates / UI widgets                              |
| `src/services/`                      | `@Service` application orchestration & transaction boundaries     |
| `src/domain/`                        | Plain POJOs, value objects, domain rules (zero framework imports) |
| `src/data/`                          | `@Repository` interfaces, JDBC/Flyway-style SQLite migrations     |
| `src/platform/{shared,ios,android}/` | Ports & Adapters (Hexagonal Architecture) for OS capabilities     |

### Enforced Import Boundary

ESLint enforces `no-restricted-imports` on `src/domain/**/*.{ts,tsx}` so domain code cannot import
`react`, `react-native`, `expo`, `expo-*`, `@/platform/ios/*`, `@/platform/android/*`, `@/app/*`,
or `@/components/*`. This keeps business logic fast to unit test in Jest and guaranteed reusable
across iOS and Android.

---

## 3. Navigation Architecture

Implemented with **Expo Router** (file-based routing, analogous to URL-mapped routes):

- Root stack: `src/app/_layout.tsx` (wraps `SafeAreaProvider`, `StatusBar`, and `Stack`).
- Primary four-tab navigation (`src/app/(tabs)/_layout.tsx`) per PRD §10.3 & §15.1:
  - `index.tsx` → **Daily Log** (default landing screen; no dashboard)
  - `reports.tsx` → **Reports**
  - `activities.tsx` → **Activities**
  - `settings.tsx` → **Settings**
- Typed routes enabled (`experiments.typedRoutes: true` in `app.json`) so invalid route links fail
  at compile time.

---

## 4. Theme, Accessibility, and Localisation

- **Theme:** `app.json` configures `userInterfaceStyle: "automatic"`. `src/theme/` exposes semantic
  Light and Dark color tokens resolved via `useAppTheme()`. Milestone 8 will persist an explicit
  Light / Dark / System Default override in local storage.
- **Accessibility:** React Native's default `allowFontScaling` stays enabled, screens use `ScrollView`
  containers and semantic `accessibilityRole` attributes so OS dynamic text sizes do not clip content.
- **Localisation:** All user-facing copy lives under `src/localization/` (starting with `en.ts`). No
  UI strings are hardcoded in components or routes, enabling future locale bundles and device-locale
  selection without rewriting screens.

---

## 5. Planned Domain, Data, and State Layers (Milestone 2+)

Not yet implemented. To be designed, reviewed, and recorded in `docs/DECISIONS.md` in Milestone 2:

- **Domain model:** `Category`, `Activity`, `TrackingField` (Boolean, Numeric, Text, Time),
  `Schedule`, `DailyActivityEntry` (per-date snapshot), `Session`, `Target` (effective-dated +
  override), `Shortcut`, `ReportConfiguration`, `UndoEntry`, `DeletedLog`.
- **Database:** Local SQLite database with versioned migrations and transaction helpers. Schema will
  avoid platform-specific identifiers so backups and database files remain portable.
- **Repositories:** Platform-independent interfaces and SQLite implementations.
- **State management:** Lightweight client state library to be evaluated before adoption.
- **Validation & forms:** To be evaluated (e.g., React Hook Form + Zod) before adoption.

---

## 6. Planned Backup & Platform Adapter Architecture (Milestone 7+)

Not yet implemented. Based on validated native SwiftUI and Kotlin PoCs:

1. **Platform-independent Backup Service (`src/services/`):** Builds a consistent JSON snapshot,
   serialises with schema/version metadata, generates non-overwriting timestamped filenames
   (`Logger_Backup_YYYY-MM-DD_HH-mm-ss.json`), and performs full validation prior to restore.
2. **Destination Adapter Interface (`src/platform/shared/`):** Defines destination selection,
   permission persistence, capability checks, and non-overwriting file writes.
   - `src/platform/ios/`: Security-scoped bookmarks and document provider access (including local
     folders and iCloud Drive).
   - `src/platform/android/`: Storage Access Framework (SAF) persisted content URIs.
3. **Scheduling Abstraction (`src/platform/shared/`):** Separate from backup generation so OS
   background deferral never couples to or corrupts backup creation.

> Deferred capabilities: Google Drive SDK integration, other cloud providers, and complete scheduled
> background execution with reboot testing.

---

## 7. Data Flow (Target)

```
User Interaction (Screen)
  → Application Service (validates, opens DB transaction)
    → Domain Logic (precision rules, unit conversion, aggregation, status calculation)
    → Repository (SQLite persistence, snapshot & undo recording)
  ← Updated State / UI feedback (auto-save indicator, accessible errors)
```

---

## 8. Error Handling & Security Considerations

- **Current baseline (Milestone 1):** Strict TypeScript (`strict`, `noUncheckedIndexedAccess`,
  `noImplicitOverride`), no network calls, no credentials, no analytics or telemetry SDKs.
- **Planned:**
  - Rely on platform device security (iOS Data Protection, Android file-based encryption) in v1.
  - Explicit error boundaries and non-destructive failure handling for backup/import/export.
  - Disclose clearly that JSON backup files are not app-encrypted in v1.
  - Never log personal observations or activity names in diagnostic payloads (opt-in crash/perf
    diagnostics remain disabled by default).

---

## 9. Cross-Platform Compatibility & Build Strategy

- **Expo Continuous Native Generation (CNG):** `/ios` and `/android` are generated on demand by
  `expo prebuild` and ignored in Git. Native configuration is declared in `app.json` and Expo config
  plugins rather than hand-edited Xcode/Gradle files.
- **Why Expo development builds (not Expo Go):** Expo Go ships a fixed set of native modules and
  cannot host custom Swift/Kotlin adapters (security-scoped bookmarks, SAF persistent permissions,
  background tasks). Development builds compile a custom dev client containing the exact native
  modules Logger requires.
- **Android readiness check:** All dependencies selected in Milestone 1 explicitly support both iOS
  and Android. No Apple-only APIs are referenced in shared code.
