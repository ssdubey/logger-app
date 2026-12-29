# Domain Layer

The domain layer contains platform-independent business concepts and rules.

Current implementation:

- `enums/` — Domain enumerations.
- `entities/` — Domain entities and related types.
- `value-objects/` — Domain value types.
- `ports/` — Domain-facing interfaces, including `IdGenerator` and repository contracts.
- `validation/` — Numeric and common domain validation.
- `__tests__/` — Domain unit tests.

## Architectural Rules

- Pure TypeScript only.
- Do not import React, React Native, Expo, SQLite or platform-specific APIs.
- Domain entities and business logic must not depend on concrete infrastructure implementations.
- External capabilities must be represented through interfaces where appropriate.

ESLint enforces the domain import boundary.
