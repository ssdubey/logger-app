# Platform Adapters

Platform adapters implement infrastructure and operating-system capabilities behind stable interfaces.

## Structure

- `shared/` — Cross-platform adapters and shared platform capabilities.
- `ios/` — iOS-specific implementations.
- `android/` — Android-specific implementations.

## Current Shared Implementation

- `ExpoCryptoIdGenerator` — Implements the domain `IdGenerator` interface using Expo Crypto's `Crypto.randomUUID()` API.

The shared UUID implementation is compatible with the cross-platform Expo runtime. It does not introduce an Expo dependency into the domain layer.

## Architectural Rules

- Domain interfaces must not depend on concrete platform implementations.
- Business rules must not be placed inside platform adapters.
- Platform-specific native APIs must remain isolated in their respective platform directories.
- Shared implementations must remain compatible with both iOS and Android.