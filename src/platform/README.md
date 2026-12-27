# Platform Adapters

Platform-specific capabilities (folder selection, persistent folder permissions, native file access,
background scheduling, share sheets, secure storage) are isolated behind stable TypeScript
interfaces defined in `shared/`.

- `shared/` — Cross-platform contracts/interfaces and platform-agnostic types.
- `ios/` — iOS-specific implementations (e.g., security-scoped bookmarks, document picker).
- `android/` — Android-specific implementations (e.g., Storage Access Framework persisted URIs).

Do not place business rules inside `ios/` or `android/`.
