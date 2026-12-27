# Domain Layer

This directory will contain platform-independent domain models, value objects, validation rules,
unit conversions, aggregation logic, and completion status calculations (Milestone 2 onward).

Boundary rule (enforced by ESLint):

- Do NOT import `react`, `react-native`, `expo`, `expo-*`, `@/platform/ios/*`, `@/platform/android/*`,
  `@/app/*`, or `@/components/*` from this directory.
