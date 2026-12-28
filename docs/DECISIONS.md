# Logger — Architecture Decision Records (ADRs)

This file records consequential architectural and tooling decisions. Do not silently change an `Accepted` decision; instead, add a new decision that supersedes it and update the old status.

---

## ADR-001: Cross-Platform Framework — React Native + TypeScript + Expo Development Builds

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Logger targets iOS first with mandatory Android compatibility and shared business logic. Native folder-permission integrations (iOS security-scoped bookmarks, Android SAF) will be required in later milestones.
- **Problem:** Select a mobile application stack that balances delivery speed, cross-platform reuse, long-term maintainability and the owner's existing technical background.
- **Alternatives Considered:**
  1. Separate native apps (SwiftUI + Kotlin) — best native ergonomics, but duplicates domain logic, DB schema, reports and UI across two codebases.
  2. Flutter (Dart) — strong cross-platform UI, but introduces a new language and separate native bridging model.
  3. Expo Go only — fastest start, but cannot add custom native modules needed for persistent folder access and background backup scheduling.
  4. React Native + TypeScript + Expo SDK 58 development builds.
- **Selected Decision:** React Native (`0.88.2`) + TypeScript (`~6.0.3`) + Expo SDK 58 (`~58.1.5`) with `expo-dev-client` development builds and CNG (`expo prebuild`).
- **Reasons:**
  - Single shared codebase for domain logic, SQLite access, exports, reports and UI.
  - Leverages existing TypeScript/React familiarity.
  - `expo-dev-client` removes Expo Go's native-module ceiling while keeping fast Metro reload.
  - Fits the selected project toolchain.
- **Consequences:** Requires native toolchains (Xcode + CocoaPods for iOS; Android Studio/JDK + Android SDK for Android) to compile development builds. Native folders (`/ios`, `/android`) are generated and gitignored.
- **Platform Implications:** High parity between iOS and Android; custom Swift/Kotlin modules remain isolated inside `src/platform/{ios,android}/` or local Expo modules.

---

## ADR-002: Navigation — Expo Router with Four Primary Tabs

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** PRD §10.3 and §15.1 specify four bottom-navigation sections (`Daily Log`, `Reports`, `Activities`, `Settings`) opening directly into Daily Log with no dashboard.
- **Problem:** Select a maintainable navigation solution supporting deep/typed navigation, tabs and future stack/modal flows.
- **Alternatives Considered:**
  1. Raw React Navigation configuration.
  2. Expo Router (`~58.1.2`) built on React Navigation.
- **Selected Decision:** Use Expo Router with classic cross-platform `Tabs` and `@expo/vector-icons` (`Ionicons`) for tab icons.
- **Reasons:** Reduces routing boilerplate, enforces compile-time route safety (`typedRoutes: true`) and keeps tab icons consistent across iOS and Android.
- **Consequences:** Route files under `src/app/` must stay thin and delegate business logic to services and domain modules.
- **Platform Implications:** Works across iOS and Android.

---

## ADR-003: Strict TypeScript and Enforced Domain Layer Boundary

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The project architecture prohibits leaking platform-specific code or UI frameworks into the domain layer.
- **Problem:** Prevent accidental coupling between business logic and React Native, Expo or native OS APIs.
- **Alternatives Considered:**
  1. Informal team convention.
  2. ESLint `no-restricted-imports` on `src/domain/**` plus strict TypeScript compiler options.
- **Selected Decision:** Enable `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` and `forceConsistentCasingInFileNames: true` in `tsconfig.json`, and enforce domain import restrictions in `eslint.config.js`.
- **Reasons:** Strong compile-time checks and automatic enforcement of architectural boundaries.
- **Consequences:** Slight extra explicitness when indexing arrays/records; stronger long-term safety.
- **Platform Implications:** Keeps `src/domain/` portable between iOS and Android and independently testable.

---

## ADR-004: Minimal Dependency Policy for Milestone 1

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The default Expo template includes packages Logger does not initially need.
- **Problem:** Keep builds fast, RAM usage low on an 8 GB M1 Mac and dependency risk minimal.
- **Alternatives Considered:**
  1. Install the full template and future libraries upfront.
  2. Install only packages required for Milestone 1.
- **Selected Decision:** Trim unused template dependencies and defer data/state/form/export/chart libraries until the milestones that need them.
- **Reasons:** Smaller `node_modules`, faster native builds, lower memory pressure and clearer dependency decisions.
- **Consequences:** Packages such as gesture and animation libraries will be added when a concrete feature requires them.
- **Platform Implications:** Reduces native compilation surface on both iOS and Android.

---

## ADR-005: Linting, Formatting and Testing Toolchain

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The project requires consistent formatting, static checks and automated tests from Milestone 1.
- **Problem:** Select a low-overhead, Expo-compatible quality toolchain.
- **Alternatives Considered:**
  1. Biome.
  2. ESLint 9 (`eslint-config-expo/flat`) + Prettier 3 + Jest 30 (`jest-expo`) + React Native Testing Library 14.
- **Selected Decision:** Use ESLint 9 flat config with `eslint-config-expo/flat`, Prettier 3, Jest 30 with `jest-expo` and `@testing-library/react-native` 14.
- **Reasons:** Expo preset compatibility, TypeScript and React Hooks checks, and support for pure unit tests plus React Native component tests.
- **Consequences:** `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test` form the standard verification gate.
- **Platform Implications:** Tests can run without launching an emulator.

---

## ADR-006: Centralised Localisation and Semantic Theme Tokens

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** PRD requires Light/Dark/System themes, dynamic text scaling and centralised UI strings.
- **Problem:** Retrofitting localisation and dark mode after building screens is error-prone.
- **Alternatives Considered:**
  1. Hardcode English strings and colors initially.
  2. Introduce lightweight `src/localization/en.ts` and `src/theme/` tokens immediately.
- **Selected Decision:** Store strings in `src/localization/en.ts` accessed via `strings`, and semantic colors/spacing in `src/theme/` accessed via `useAppTheme()`.
- **Reasons:** No extra runtime dependencies while establishing localisation and theme readiness.
- **Consequences:** A full i18n library and user-persisted theme mode can be introduced when needed.
- **Platform Implications:** Both iOS and Android respect OS Light/Dark mode and dynamic text sizing.

---

## ADR-007: CocoaPods Prerequisite for Native iOS Development Builds

- **Date:** 2026-12-27
- **Status:** Accepted — installed `1.17.0` via Homebrew
- **Context:** Xcode 27.3 and iOS 27.3 simulators were installed, but CocoaPods was initially missing.
- **Problem:** Expo native iOS builds require dependency resolution and linking.
- **Alternatives Considered:**
  1. Install CocoaPods via Homebrew.
  2. Install via system Ruby.
  3. Attempt experimental SPM opt-in.
- **Selected Decision:** Installed CocoaPods (`1.17.0`) via Homebrew.
- **Consequences:** `npx expo prebuild --platform ios --clean` and `npm run ios` compiled and launched the app on the iPhone 18 Pro (iOS 27.3) Simulator.
- **Platform Implications:** iOS build toolchain only; does not affect Android.

---

## ADR-008: Pin Optional Native Peer Dependencies via `package.json` Overrides

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The first iOS build exposed an incompatible optional worklets/reanimated peer dependency resolution.
- **Problem:** Prevent npm from resolving incompatible newer optional peer versions without bloating direct dependencies.
- **Alternatives Considered:**
  1. Add the native peer packages as direct dependencies.
  2. Pin compatible versions in `package.json` `overrides`.
- **Selected Decision:** Pin `react-native-worklets`, `react-native-reanimated`, `react-native-gesture-handler` and `react-dom` compatibility versions in `package.json` `overrides`.
- **Reasons:** Keeps direct dependencies minimal while protecting Expo SDK 58 native compatibility.
- **Consequences:** Clean install and iOS native build succeeded.
- **Platform Implications:** Protects iOS and Android native dependency resolution.

---

## ADR-009: Stable Entity Identifiers — UUIDv4

- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Logger needs stable identifiers across local persistence, duplication, export/import and future backup/restore.
- **Problem:** Database-generated sequential IDs would couple identity to a particular database instance and complicate portable data exchange.
- **Alternatives Considered:**
  1. SQLite auto-increment integer identifiers.
  2. UUIDv4 identifiers generated by a central injectable abstraction.
- **Selected Decision:** Use UUIDv4 strings stored as SQLite `TEXT` for entity identifiers. ID generation must be behind an injectable interface:
  ```ts
  export interface IdGenerator {
    generate(): string;
  }
  ```
- **Reasons:** Stable cross-platform identity, portable backup data, independent testability and no dependency on database sequences.
- **Consequences:** IDs are generated through an adapter rather than independently inside domain entities or repositories. The domain defines the `IdGenerator` interface, while the shared platform adapter uses Expo Crypto's `Crypto.randomUUID()` API. Tests can inject deterministic generators. The implementation uses cryptographically secure UUIDv4 generation.
- **Platform Implications:** The same ID contract is used on iOS and Android.

---

## ADR-010: Numeric Representation and Validation

- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Numeric tracking values must support negative, zero and positive values with exact storage and predictable cross-platform behaviour.
- **Problem:** Binary floating-point storage can introduce representation and aggregation errors.
- **Alternatives Considered:**
  1. Store user-entered values as floating-point numbers.
  2. Store values as integer thousandths (`numeric_milli`).
- **Selected Decision:** Store numeric values as SQLite INTEGER `numeric_milli`, where the persisted integer equals the entered value multiplied by 1,000. Accept at most three decimal places and reject excess precision without rounding. The approved numeric range is -9 trillion through +9 trillion inclusive.
- **Reasons:** Exact representation for the supported precision, clear validation and compatibility with SQLite INTEGER and JavaScript safe integers.
- **Consequences:** Validate the scaled integer against JavaScript's safe integer range before persistence. Unit conversion and aggregation must avoid unnecessary floating-point drift. The original entered value and unit must remain recoverable.
- **Platform Implications:** Identical numeric semantics on iOS and Android.

---

## ADR-011: Local Persistence — Expo SQLite and Versioned Migrations

- **Date:** 2026-12-28
- **Status:** Accepted architecture direction
- **Context:** Logger is local-first and requires reliable offline persistence on iOS and Android.
- **Problem:** Select a shared persistence implementation that supports transactions, constraints and future migrations.
- **Alternatives Considered:**
  1. Platform-specific databases and repository implementations.
  2. Expo SQLite with shared schema and migration logic.
- **Selected Decision:** Use Expo SQLite as the production local database. Use ordered, immutable, forward-only schema migrations. SQLite is the persistent source of truth.
- **Reasons:** Shared persistence model, SQLite relational integrity, offline operation and Expo ecosystem integration.
- **Consequences:** Exact Expo SQLite API and SDK compatibility must be verified during implementation. Migration execution, foreign-key enforcement and transaction behaviour require tests. No second production persistence implementation is permitted.
- **Platform Implications:** Shared schema and repository contracts; actual runtime behaviour must be smoke-tested on both platforms.

---

## ADR-012: Repository Architecture — Ports and Adapters

- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Domain rules must remain independent of the database and mobile framework.
- **Problem:** Avoid SQLite-specific types and persistence logic leaking into business rules.
- **Alternatives Considered:**
  1. Screens and domain services directly call SQLite.
  2. Repository contracts with SQLite adapters.
- **Selected Decision:** Use Ports and Adapters. Repository interfaces reside at the domain/application boundary; SQLite implementations, row mappers and SQL live in `src/data/`.
- **Reasons:** Testability, platform independence, explicit dependency direction and maintainable persistence boundaries.
- **Consequences:** Application use cases own transaction boundaries for multi-repository operations. Avoid creating interfaces without a real use case.
- **Platform Implications:** The same repository contracts and domain logic apply on iOS and Android.

---

## ADR-013: Repository Integration Test Driver Evaluation

- **Date:** 2026-12-28
- **Status:** Accepted for evaluation; technical feasibility pending
- **Context:** The development environment uses Node 26, which includes built-in SQLite functionality.
- **Problem:** Test repository persistence without adding another SQLite package unnecessarily.
- **Alternatives Considered:**
  1. Add a third-party SQLite driver solely for tests.
  2. Evaluate Node's built-in `node:sqlite`.
  3. Test all persistence behaviour only through Expo platform builds.
- **Selected Decision:** Evaluate Node 26 built-in `node:sqlite` for repository integration tests, and run Expo SQLite persistence smoke tests on actual platform builds.
- **Reasons:** Potentially reduces test dependencies while preserving validation of the production runtime.
- **Consequences:** This is permission to evaluate, not proof of suitability. If driver differences require a complicated abstraction or duplicate production code, prefer simpler production architecture and test Expo SQLite directly.
- **Platform Implications:** iOS and Android smoke tests remain mandatory regardless of Node test-driver suitability.

---

## ADR-014: UI State Management — Zustand Optional

- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Logger needs transient UI state, but persistent business data belongs in SQLite.
- **Problem:** Avoid unnecessary dependencies and duplicated state.
- **Alternatives Considered:**
  1. React local state and Context/`useReducer`.
  2. Zustand for shared UI state.
- **Selected Decision:** Keep Zustand optional. Adopt it only if actual UI requirements demonstrate a clear benefit.
- **Reasons:** Avoid introducing a global state library before the application's needs justify it.
- **Consequences:** SQLite remains the only persistent source of truth. A UI state store, if later adopted, must not independently persist or become authoritative for business entities.
- **Platform Implications:** Both approaches remain compatible with iOS and Android.

---

## ADR-015: Root-Level Activities and Shortcut Uniqueness

- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The PRD allows flexible activity organisation and shortcut lookup.
- **Problem:** Prevent unnecessary category requirements and inconsistent shortcut collisions.
- **Selected Decision:**
  - Activities may exist without a category; `activities.category_id` is nullable.
  - Shortcut codes are unique case-insensitively through a normalised representation.
- **Consequences:** Domain validation and database constraints must both preserve these rules. The exact Unicode and whitespace normalisation policy will be specified in tests.
- **Platform Implications:** Identical behaviour on iOS and Android.

---

## Decision Change Policy

- Do not silently modify an accepted ADR.
- If implementation reveals a material issue, document the evidence and propose a superseding ADR.
- Distinguish approved architecture direction from implementation details that still require validation.
- Update `docs/ARCHITECTURE.md`, the Milestone 2 architecture reference and `docs/IMPLEMENTATION_STATUS.md` when a decision materially changes.
