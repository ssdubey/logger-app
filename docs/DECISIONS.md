# Logger — Architecture Decision Records (ADRs)

This file records consequential architectural and tooling decisions. Do not silently change an
`accepted` decision; instead, add a new decision that supersedes it and update the old status.

---

## ADR-001: Cross-Platform Framework — React Native + TypeScript + Expo Development Builds

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Logger targets iOS first with mandatory Android compatibility and shared business
  logic. Native folder-permission integrations (iOS security-scoped bookmarks, Android SAF) will be
  required in later milestones.
- **Problem:** Select a mobile application stack that balances delivery speed, cross-platform reuse,
  long-term maintainability, and the owner's background (strong Java backend, prior React/TS
  exposure, newer to mobile).
- **Alternatives Considered:**
  1. Separate native apps (SwiftUI + Kotlin) — best native ergonomics, but duplicates all domain
     logic, DB schema, reports, and UI across two codebases.
  2. Flutter (Dart) — strong cross-platform UI, but introduces a new language and separate native
     bridging model without leveraging prior React/TS experience.
  3. Expo Go only — fastest start, but cannot add custom native modules needed for persistent folder
     access and background backup scheduling.
  4. React Native + TypeScript + Expo SDK 58 development builds.
- **Selected Decision:** React Native (`0.88.2`) + TypeScript (`~6.0.3`) + Expo SDK 58 (`~58.1.5`)
  with `expo-dev-client` development builds and CNG (`expo prebuild`).
- **Reasons:**
  - Single shared codebase for domain logic, SQLite access, exports, reports, and UI.
  - Leverages the owner's existing TypeScript/React familiarity.
  - `expo-dev-client` removes Expo Go's native-module ceiling while keeping fast Metro reload.
  - Expo SDK 58 officially supports Node 26 and Xcode 27 / iOS 27.
- **Consequences:** Requires native toolchains (Xcode + CocoaPods for iOS; Android Studio/JDK +
  Android SDK for Android) to compile development builds. Native folders (`/ios`, `/android`) are
  generated and gitignored.
- **Platform Implications:** High parity between iOS and Android; custom Swift/Kotlin modules remain
  isolated inside `src/platform/{ios,android}/` or local Expo modules.

---

## ADR-002: Navigation — Expo Router (File-Based Routing) with Four Primary Tabs

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** PRD §10.3 and §15.1 specify a four-section bottom navigation (`Daily Log`, `Reports`,
  `Activities`, `Settings`) opening directly into Daily Log with no dashboard.
- **Problem:** Select a maintainable navigation solution supporting deep/typed navigation, tabs, and
  future stack/modal flows.
- **Alternatives Considered:**
  1. Raw React Navigation configuration — flexible, more boilerplate, no built-in typed file routes.
  2. Expo Router (`~58.1.2`) built on React Navigation — file-based routing under `src/app/`, typed
     routes, first-class Expo SDK integration.
- **Selected Decision:** Use Expo Router with classic cross-platform `Tabs` and `@expo/vector-icons`
  (`Ionicons`) for tab icons.
- **Reasons:** Reduces routing boilerplate, enforces compile-time route safety (`typedRoutes: true`),
  and keeps tab icons consistent across iOS and Android without custom asset sets or experimental
  platform-only tab APIs.
- **Consequences:** Route files under `src/app/` must stay thin and delegate business logic to
  services and domain modules.
- **Platform Implications:** Works identically on iOS and Android with native stack transitions.

---

## ADR-003: Strict TypeScript & Enforced Domain Layer Boundary

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Master Prompt §5 prohibits leaking platform-specific code or UI frameworks into the
  domain layer.
- **Problem:** Prevent accidental coupling between business logic and React Native / Expo / native OS
  APIs as the codebase grows.
- **Alternatives Considered:**
  1. Informal team convention only — easy to violate accidentally over multiple sessions.
  2. ESLint `no-restricted-imports` rule on `src/domain/**` plus strict TypeScript compiler options.
- **Selected Decision:** Enable `strict: true`, `noUncheckedIndexedAccess: true`,
  `noImplicitOverride: true`, and `forceConsistentCasingInFileNames: true` in `tsconfig.json`, and
  enforce domain import restrictions in `eslint.config.js`.
- **Reasons:** `noUncheckedIndexedAccess` catches undefined-access bugs common in financial/metric
  arrays; ESLint automatically flags boundary violations before review.
- **Consequences:** Slight extra explicitness when indexing arrays/records; strong long-term safety.
- **Platform Implications:** Guarantees `src/domain/` compiles and unit-tests purely in Node/Jest
  and stays 100% portable between iOS and Android.

---

## ADR-004: Minimal Dependency Policy for Milestone 1

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The default `create-expo-app` template includes packages Logger does not yet need
  (`@expo/ui`, `expo-glass-effect`, `expo-image`, `expo-web-browser`, `expo-device`,
  `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`,
  `react-native-web`).
- **Problem:** Keep builds fast, RAM usage low on an 8 GB M1 Mac, and dependency risk minimal.
- **Alternatives Considered:**
  1. Install the full template and future libraries (SQLite, Zustand, RHF, Zod, charts) upfront.
  2. Install only packages required for Milestone 1 (navigation, dev-client, theming, icons, lint,
     format, unit/component tests).
- **Selected Decision:** Trim unused template dependencies and defer data/state/form/export/chart
  libraries until the milestones that need them.
- **Reasons:** Smaller `node_modules`, faster native builds, lower memory pressure, and cleaner ADRs
  for each future dependency.
- **Consequences:** Packages like `react-native-gesture-handler` or `react-native-reanimated` will be
  added explicitly when drag-and-drop reordering or animations are introduced.
- **Platform Implications:** Reduces native compilation surface on both iOS and Android.

---

## ADR-005: Linting, Formatting, and Testing Toolchain

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Master Prompt §8–9 require consistent formatting, static checks, and automated tests
  from Milestone 1.
- **Problem:** Select a low-overhead, SDK-58-compatible quality toolchain.
- **Alternatives Considered:**
  1. Biome — fast, but less mature integration with React Native / Expo-specific ESLint plugins.
  2. ESLint 9 (`eslint-config-expo/flat`) + Prettier 3 + Jest 30 (`jest-expo`) + React Native
     Testing Library 14.
- **Selected Decision:** Use ESLint 9 flat config with `eslint-config-expo/flat`, Prettier 3, Jest
  30 with `jest-expo`, and `@testing-library/react-native` 14.
- **Reasons:** Official Expo preset compatibility, strong TypeScript and React Hooks checks, familiar
  industry standard, and supports pure unit tests plus RN component tests.
- **Consequences:** `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm test`
  form the standard verification gate for every task.
- **Platform Implications:** Tests run identically on macOS/Linux/CI without launching an emulator.

---

## ADR-006: Centralised Localisation & Semantic Theme Tokens from Day One

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** PRD §15.2 and §15.3 require Light/Dark/System themes, dynamic text scaling, and zero
  hardcoded UI strings.
- **Problem:** Retrofitting localisation and dark mode after building screens is error-prone.
- **Alternatives Considered:**
  1. Hardcode English strings and colors initially and refactor in Milestone 8.
  2. Introduce lightweight `src/localization/en.ts` and `src/theme/` tokens immediately, deferring a
     full i18n library until multiple languages are needed.
- **Selected Decision:** Store all strings in `src/localization/en.ts` accessed via `strings`, and
  semantic colors/spacing in `src/theme/` accessed via `useAppTheme()`.
- **Reasons:** Zero extra runtime dependencies while strictly meeting PRD §15.2–15.3 readiness
  requirements.
- **Consequences:** Easy future swap to `i18next`/`expo-localization` and user-persisted theme mode in
  Milestone 8.
- **Platform Implications:** Both iOS and Android respect OS Light/Dark mode (`userInterfaceStyle:
"automatic"`) and dynamic text sizing.

---

## ADR-007: CocoaPods Prerequisite for Native iOS Development Builds

- **Date:** 2026-12-27
- **Status:** Accepted (installed `1.17.0` via Homebrew)
- **Context:** Inspection showed Xcode 27.3 and iOS 27.3 simulators are installed, but CocoaPods
  (`pod`) is not installed on this Mac. Although Expo SDK 58 adds groundwork for Swift Package
  Manager (SPM), **CocoaPods remains the default dependency manager** for Expo native iOS builds.
- **Problem:** Running `npx expo run:ios` requires CocoaPods to resolve and link React Native and
  Expo iOS pods.
- **Alternatives Considered:**
  1. Install CocoaPods via Homebrew (`brew install cocoapods`) — recommended; avoids touching macOS
     system Ruby 2.6.10, easy to maintain on Apple Silicon.
  2. Install via system Ruby (`sudo gem install cocoapods`) — frequently hits permission/version
     conflicts on newer macOS versions.
  3. Attempt experimental SPM opt-in — higher risk of third-party library incompatibility in future
     milestones (SQLite, share sheet, PDF, native modules).
- **Selected Decision:** Installed CocoaPods (`1.17.0`) via Homebrew (`brew install cocoapods`)
  following owner approval.
- **Consequences:** Adds one standard CLI tool via Homebrew; preserves existing system Ruby and
  Android/Xcode installations untouched. `npx expo prebuild --platform ios --clean` and
  `npm run ios` compiled and launched `Logger.app` (`com.logger.personal`) on the iPhone 18 Pro
  (iOS 27.3) Simulator.
- **Platform Implications:** iOS build toolchain only; does not affect Android (Gradle uses Android
  Studio JBR / JDK).

---

## ADR-008: Pin Optional Native Peer Dependencies via `package.json` `overrides`

- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** During the first `npm run ios` build, `ExpoModulesWorkletsAdapter` failed to compile
  with `Define WORKLETS_STABLE_API_TARGET as a SemVer string in your native build settings`. npm 12
  automatically installed optional `*` peer dependencies at `react-native-worklets@0.15.0` and
  `react-native-reanimated@4.9.0`, whereas `expo@58.1.5` (`bundledNativeModules.json`) targets
  `react-native-worklets@0.13.3`, `react-native-reanimated@4.7.1`, and
  `react-native-gesture-handler@~3.3.0`.
- **Problem:** Prevent npm from resolving incompatible newer optional peer versions without bloating
  direct `dependencies`.
- **Alternatives Considered:**
  1. Add `react-native-worklets`, `react-native-reanimated`, and `react-native-gesture-handler` as
     direct `dependencies`.
  2. Pin them (and `react-dom: 19.3.0` to match `react: 19.3.0`) in `package.json` `overrides`.
- **Selected Decision:** Pin them in `package.json` `overrides`.
- **Reasons:** Keeps direct `dependencies` minimal (ADR-004) while guaranteeing exact Expo SDK 58
  native compatibility across clean installs.
- **Consequences:** `npm install` + `npx expo prebuild --platform ios --clean` resolved cleanly and
  the Xcode build succeeded.
- **Platform Implications:** Protects both iOS CocoaPods and Android Gradle native builds from
  unexpected C++/CMake version skew.
