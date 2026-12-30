
# Logger — Milestone 2 Architecture and Data Foundation

> **Status:** Architecture approved; Milestone 2 complete  
> **Date:** 30 December 2026
> **Scope:** Domain model, local database, persistence boundaries and data-integrity foundation  
> **Supersedes:** Nothing. This document refines the original Antigravity proposal; the original is retained unchanged as a reference.

---

## 1. Purpose and Scope

Milestone 2 establishes the domain and persistence foundation for Logger.

The objective is to create a reliable, platform-independent data model that supports the approved PRD without requiring major schema changes when category management, daily logging, targets, reports and backup functionality are implemented.

The architecture direction and consequential decisions recorded in Section 19 have been approved and implemented. Domain foundation, numeric and common validation, injectable UUIDv4 generation, unit conversion foundation, SQLite initialization (lazy), the migration runner, schema migrations v1 and v2, repository contracts, all 11 SQLite repository adapters, and application transaction management (including `withConfiguredExclusiveTransactionAsync` and a synchronous nested-transaction guard) are implemented and tested. Previously reported iOS simulator and Android emulator native SQLite smoke tests passed (13/13 checks on each platform after the exclusive-transaction fix).

### 1.1 In scope

- Pure TypeScript domain models and value types.
- Domain validation and business rules.
- Stable identifier generation through an injectable interface.
- SQLite database setup using Expo SQLite.
- Initial schema and versioned migration mechanism.
- Repository interfaces and SQLite implementations.
- Transaction management.
- Automated domain and persistence tests.
- A minimal application-level persistence bootstrap.
- Evaluation of lightweight UI state management.
- Evaluation of Node 26 built-in SQLite for repository integration tests.

### 1.2 Out of scope

- Category and activity management screens.
- Tracking-field management screens.
- Daily Log screens and inline editing.
- Schedule management UI.
- Target management UI.
- Reports and charts.
- CSV, Excel and PDF export.
- JSON backup and restore implementation.
- Native file-provider integration.
- Background backup scheduling.
- Final visual design and UX refinement.

These belong to later milestones. Milestone 2 should provide the foundation they will use, without implementing their screens prematurely.

---

## 2. Architectural Principles

The following principles are mandatory for Milestone 2 and subsequent development.

1. **Local-first:** SQLite is the persistent source of truth. Core functionality must not depend on a network connection.
2. **Cross-platform:** Domain logic, schema, repositories and business rules must work consistently on iOS and Android.
3. **Platform isolation:** React Native, Expo and native platform APIs must not leak into domain logic.
4. **Historical integrity:** Changes to current configuration must not silently alter historical logs, actual values or targets.
5. **Explicit empty states:** No recorded value must remain distinguishable from zero, false, Not Done and an explicitly recorded empty text value.
6. **Atomic persistence:** Related data changes must commit together or fail together.
7. **Minimal dependencies:** Add a library only when its value is justified.
8. **Testability:** Business rules must be independently testable without a running mobile application.
9. **Recoverability:** Deletion, undo, migrations and restore must preserve data integrity.
10. **Stable contracts:** Repository and domain interfaces should not expose SQLite-specific types.
11. **Implementation transparency:** A proposed schema, interface or test plan must never be described as implemented or tested until it actually is.

---

## 3. Domain Model

All domain models and business rules reside in `src/domain/`.

The domain layer must remain pure TypeScript. It must not import React, React Native, Expo, SQLite, filesystem APIs or platform-specific modules.

### 3.1 Core entities and relationships

```text
Category
  ├── Parent Category (optional)
  ├── Child Categories (0..*)
  └── Activities (0..*)

Activity
  ├── Category (optional; root-level activities are allowed)
  ├── Tracking Fields (0..*)
  ├── Schedule Versions (0..*)
  └── Daily Activity Entries (0..*)

Tracking Field
  ├── Activity
  ├── Daily Field Snapshots (0..*)
  ├── Targets (0..*)
  └── Daily Target Overrides (0..*)

Daily Activity Entry
  ├── Activity
  ├── Activity Name Snapshot
  ├── Category Path Snapshot
  ├── Daily Field Snapshots (0..*)
  └── Sessions (0..*)

Daily Entry Field Snapshot
  ├── Original Tracking Field
  └── Session Values (0..*)

Session
  ├── Daily Activity Entry
  └── Session Values (0..*)

Session Value
  └── Daily Entry Field Snapshot

Other independent entities:
  Shortcut
  Report Configuration
  Undo Record
  App Setting
  Schema Migration
```

### 3.2 Category

Represents a node in the user-defined hierarchy.

Properties:

- `id`
- `parentId` — nullable for root categories.
- `name`
- `sortOrder`
- `archivedAt`
- `deletedAt`
- `createdAt`
- `updatedAt`

Rules:

- Unlimited nesting depth at the product level.
- A category can contain subcategories and activities.
- A category cannot be its own parent or become its own descendant.
- Reordering must not change identifiers.
- Archiving and deletion must preserve historical logs.
- A category's current name or parent must not rewrite historical category-path snapshots.

### 3.3 Activity

Represents an item that can be scheduled and logged.

Properties:

- `id`
- `categoryId` — nullable.
- `name`
- `sortOrder`
- `archivedAt`
- `deletedAt`
- `createdAt`
- `updatedAt`

**Approved:** Activities can exist at the root level without belonging to a category.

Rules:

- An activity may have zero or more tracking fields.
- An activity may have multiple schedule versions.
- Deleting or moving an activity must not erase its historical entries.
- Renaming an activity must not change the name displayed in historical entries.

### 3.4 Tracking Field

Defines the information recorded for an activity.

Supported types:

- `boolean`
- `numeric`
- `text`
- `time`

Properties:

- `id`
- `activityId`
- `name`
- `type`
- `unitKind`
- `unitCode`
- `sortOrder`
- `archivedAt`
- `deletedAt`
- `createdAt`
- `updatedAt`

Unit kinds:

- `none`
- `predefined`
- `custom`

Rules:

- A field belongs to one activity.
- A field's type cannot be changed in a way that reinterprets existing values.
- Field type and unit configuration changes must preserve historical values.
- Deleting a field must preserve its historical snapshots and values.

### 3.5 Daily Activity Entry

Represents an activity's presence on a particular date.

Properties:

- `id`
- `activityId`
- `logDate`
- `source` — `scheduled`, `manual` or `duplicated`.
- `isEnabled`
- `activityNameSnapshot`
- `categoryPathSnapshot`
- `manualStatusOverride`
- `manualOverrideAt`
- `createdAt`
- `updatedAt`

`categoryPathSnapshot` preserves the historical hierarchy needed to display the activity in its original context. It should contain the relevant category IDs, names and ordering information, rather than relying on the current hierarchy.

Rules:

- One daily entry per activity per date.
- Generated entries must be idempotent.
- Opening the same date repeatedly must not create duplicate entries.
- Regeneration must not overwrite user edits or customisations.
- A schedule change must not silently modify previously generated daily entries.
- Manual status override is stored separately from calculated status.

### 3.6 Daily Entry Field Snapshot

Captures the tracking-field configuration expected for a particular daily entry.

Properties:

- `id`
- `dailyEntryId`
- `trackingFieldId`
- `fieldNameSnapshot`
- `fieldType`
- `unitKind`
- `unitCode`
- `sortOrder`

Rules:

- A snapshot belongs to exactly one daily entry.
- It preserves the field configuration as it existed when that entry was generated or explicitly updated.
- Historical session values must reference this snapshot.
- Current tracking-field configuration must not be used to reinterpret historical values.

### 3.7 Session

Represents one logging instance for an activity on a date.

Properties:

- `id`
- `dailyEntryId`
- `sortOrder`
- `deletedAt`
- `purgeAfter`
- `createdAt`
- `updatedAt`

Rules:

- An activity can have multiple sessions per date.
- A session may be empty.
- Empty sessions are valid and must not be interpreted as zero or Not Done.
- Session order must be preserved.
- Deleted historical sessions must be recoverable within the PRD's 30-day period.

### 3.8 Session Value

Represents one recorded value for one field in one session.

Properties:

- `id`
- `sessionId`
- `dailyEntryId`
- `fieldSnapshotId`
- `valueType`
- Type-specific value column
- Unit snapshot where applicable
- `createdAt`
- `updatedAt`

Value semantics:

| Situation | Representation |
|---|---|
| No value recorded | No Session Value row |
| Boolean Done | `boolValue = 1` |
| Boolean Not Done | `boolValue = 0` |
| Numeric zero | `numericMilli = 0` |
| Numeric negative | Negative `numericMilli` |
| Numeric positive | Positive `numericMilli` |
| Empty text explicitly recorded | Text row with empty string, if permitted by validation |
| No text recorded | No Session Value row |
| Time | Integer seconds |

A missing value must never be represented by a special numeric value or an empty database row.

### 3.9 Targets

Two concepts are required.

**Default Target**

- Belongs to a tracking field.
- Has an effective-from date and optional effective-to date.
- Applies to dates within its effective range.
- A future target change must not alter historical target interpretation.

**Daily Target Override**

- Belongs to a tracking field and a particular date.
- Can replace the default target for that date.
- Can explicitly remove the target for that date.
- Must not change the recurring default target.

Target types supported:

- Boolean
- Numeric
- Time

Text fields do not have numeric completion targets.

### 3.10 Other entities

**Shortcut**

Stores a short code and its expanded text. Short-code uniqueness is case-insensitive.

**Report Configuration**

Stores the user's single global report layout and configuration. It is updated in place and records `updatedAt` only.

**Undo Record**

Stores an eligible operation's sequence, summary, metadata and versioned restoration payload. Only the latest 10 eligible operations are retained.

**App Setting**

Stores application preferences and metadata that do not belong in dedicated domain entities.

---

## 4. Numeric Representation and Unit Handling

### 4.1 Storage representation

**Approved:** Numeric values use `numeric_milli INTEGER`.

The stored integer represents the original value multiplied by 1,000.

| User-entered value | Stored integer |
|---:|---:|
| 1.234 | 1234 |
| 0.100 | 100 |
| 0.001 | 1 |
| 0 | 0 |
| -2.500 | -2500 |
| -0.125 | -125 |

This provides exact storage for values with up to three decimal places without storing the original decimal as a binary floating-point value.

### 4.2 Validation

- Accept negative, zero and positive numeric values.
- Accept no more than three fractional digits.
- Reject excess precision; never silently round user input.
- Validate range before persistence.
- Convert validated decimal input to an integer milli-unit representation.
- Validate the scaled integer against JavaScript's safe integer range before persistence.

Exact decimal parsing requirement
- Numeric input must be parsed from its original decimal string representation.
- Do not use parseFloat, Number() or floating-point multiplication as the initial conversion mechanism.
- Validate the sign, integer digits and fractional digits before conversion.
- Convert the validated decimal string into an exact integer milli-unit representation.
- Validate the resulting integer against the approved range and JavaScript safe-integer limits before persistence.
- Convert the validated integer to a JavaScript number only after confirming it is a safe integer.
- Formatting a stored value back into a decimal string must also avoid unnecessary floating-point arithmetic.

**Approved numeric range:**

```text
-9,000,000,000,000 <= numeric value <= 9,000,000,000,000
```

The corresponding stored milli-value must remain within JavaScript's safe integer range. At the approved maximum, the scaled value is 9,000,000,000,000,000, which is within `Number.MAX_SAFE_INTEGER`.

SQLite INTEGER is a signed 64-bit integer. The application-level limit is intentionally narrower to preserve predictable behaviour in JavaScript.

### 4.3 Unit conversion

Predefined units must use a central, version-controlled unit catalogue in the domain layer.

Each predefined unit should have:

- Stable unit code.
- Dimension identifier.
- Display name and symbol.
- Exact conversion factor represented as a rational numerator/denominator where necessary.
- Supported precision/display rules.

Rules:

1. Only units with compatible dimensions can be converted.
2. Custom units are independent and must not be automatically converted.
3. Original entered values and units must always be preserved.
4. Conversion must not overwrite historical values.
5. Conversion arithmetic must avoid relying on repeated JavaScript floating-point operations.
6. Aggregation should use exact integer/rational arithmetic where practical.
7. Rounding should occur only at the presentation boundary according to an explicit display rule.

**Implementation recommendation:** Evaluate `BigInt`-based rational arithmetic inside the domain layer for conversion and aggregation where necessary. Do not store `BigInt` directly in SQLite; persist the original integer milli-value and unit code. This arithmetic approach remains an implementation detail to validate, not a separately approved dependency decision.

---

## 5. Proposed SQLite Schema

SQLite is the persistent source of truth.

**Approved database library direction:** `expo-sqlite`, installed using the version compatible with the project's Expo SDK through Expo's dependency tooling.

The schema below describes the approved logical design direction. Exact SQL, migration files, index definitions and database constraints must be validated during implementation. Do not treat this document as an already implemented schema.

### 5.1 Database-wide rules

- Enable foreign-key enforcement on every database connection.
- Use WAL journal mode where supported and appropriate.
- Use parameterised SQL statements.
- Store identifiers as UUID strings.
- Store calendar dates as `YYYY-MM-DD`.
- Store audit timestamps as UTC ISO-8601 strings.
- Use explicit transactions for related writes.
- Enforce important invariants in both TypeScript and SQLite where practical.

### 5.2 `categories`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| parent_id | TEXT | Nullable FK to categories.id |
| name | TEXT | Not null |
| sort_order | INTEGER | Not null |
| archived_at | TEXT | Nullable |
| deleted_at | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Indexes:

- `(parent_id, sort_order)`
- `(archived_at, deleted_at)`

Parent relationships must be validated to prevent cycles.

### 5.3 `activities`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| category_id | TEXT | Nullable FK to categories.id |
| name | TEXT | Not null |
| sort_order | INTEGER | Not null |
| archived_at | TEXT | Nullable |
| deleted_at | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Indexes:

- `(category_id, sort_order)`
- `(archived_at, deleted_at)`

A nullable `category_id` is intentional and approved.

### 5.4 `tracking_fields`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| activity_id | TEXT | FK to activities.id |
| name | TEXT | Not null |
| field_type | TEXT | Boolean, numeric, text or time |
| unit_kind | TEXT | None, predefined or custom |
| unit_code | TEXT | Nullable |
| sort_order | INTEGER | Not null |
| archived_at | TEXT | Nullable |
| deleted_at | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraints:

- `field_type` must be one of the four supported types.
- `unit_kind` must be valid.
- Unit configuration must be compatible with the field type.
- Numeric/time unit configuration must be validated in the domain layer.

Index:

- `(activity_id, sort_order)`

### 5.5 `activity_schedules`

Schedule definitions must be versioned rather than overwritten.

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| activity_id | TEXT | FK to activities.id |
| weekdays_json | TEXT | Validated weekday array |
| effective_from | TEXT | Required date |
| effective_to | TEXT | Nullable date |
| is_active | INTEGER | Boolean check |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Index:

- `(activity_id, effective_from, effective_to)`

The schedule definition is effective-dated. An edit creates a new version or closes the previous version and creates a replacement. Previously generated daily entries are not rewritten.

### 5.6 `schedule_date_exceptions`

Specific-date inclusions and exclusions should not be hidden inside an unvalidated JSON array.

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| schedule_id | TEXT | FK to activity_schedules.id |
| exception_date | TEXT | Required calendar date |
| is_scheduled | INTEGER | 1 = include, 0 = exclude |

Constraint:

- Unique `(schedule_id, exception_date)`.

This supports explicit date exceptions without complicating recurring weekday rules.

### 5.7 `daily_activity_entries`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| activity_id | TEXT | FK to activities.id |
| log_date | TEXT | Required `YYYY-MM-DD` |
| source | TEXT | Scheduled, manual or duplicated |
| is_enabled | INTEGER | Boolean check |
| activity_name_snapshot | TEXT | Required historical name |
| category_path_snapshot_json | TEXT | Required historical path |
| manual_status_override | TEXT | Nullable valid status |
| manual_override_at | TEXT | Nullable timestamp |
| deleted_at | TEXT | Nullable |
| purge_after | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraints:

- Unique `(activity_id, log_date)`.
- Valid source and status values.
- `is_enabled` restricted to 0 or 1.

Indexes:

- `(log_date, is_enabled, deleted_at)`
- `(activity_id, log_date)`
- `(deleted_at, purge_after)`

### 5.8 `daily_entry_field_snapshots`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| daily_entry_id | TEXT | FK to daily_activity_entries.id |
| tracking_field_id | TEXT | FK to tracking_fields.id |
| field_name_snapshot | TEXT | Required |
| field_type | TEXT | Required valid type |
| unit_kind | TEXT | Required valid unit kind |
| unit_code | TEXT | Nullable |
| sort_order | INTEGER | Not null |

Constraints:

- Unique `(daily_entry_id, tracking_field_id)`.
- Unique `(id, daily_entry_id)` to support composite references from session values.

### 5.9 `sessions`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| daily_entry_id | TEXT | FK to daily_activity_entries.id |
| sort_order | INTEGER | Not null |
| deleted_at | TEXT | Nullable |
| purge_after | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraint:

- Unique `(id, daily_entry_id)` to support composite references.

Indexes:

- `(daily_entry_id, deleted_at, sort_order)`
- `(deleted_at, purge_after)`

### 5.10 `session_values`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| session_id | TEXT | Session reference |
| daily_entry_id | TEXT | Daily entry reference |
| field_snapshot_id | TEXT | Daily field snapshot reference |
| value_type | TEXT | Boolean, numeric, text or time |
| bool_value | INTEGER | Nullable; 0 or 1 |
| numeric_milli | INTEGER | Nullable |
| text_value | TEXT | Nullable |
| time_seconds | INTEGER | Nullable |
| unit_kind | TEXT | Required unit snapshot |
| unit_code | TEXT | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraints:

- Unique `(session_id, field_snapshot_id)`.
- Foreign key `(session_id, daily_entry_id)` references `sessions(id, daily_entry_id)`.
- Foreign key `(field_snapshot_id, daily_entry_id)` references `daily_entry_field_snapshots(id, daily_entry_id)`.
- The composite references ensure a value cannot point to a field snapshot belonging to a different daily entry.
- `value_type` must match the field snapshot's type. This must be validated before insertion and, where practical, enforced using database triggers or equivalent constraints.
- Exactly one type-specific value column must be populated:
  - Boolean: only `bool_value`.
  - Numeric: only `numeric_milli`.
  - Text: only `text_value`.
  - Time: only `time_seconds`.
- `bool_value` must be 0 or 1.
- `time_seconds` must be non-negative.
- Text length must not exceed 5,000 characters.

Index:

- `(field_snapshot_id)`

The database must reject rows containing conflicting value columns. Domain validation remains mandatory as well.

### 5.11 `targets`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| tracking_field_id | TEXT | FK to tracking_fields.id |
| effective_from | TEXT | Required date |
| effective_to | TEXT | Nullable date |
| target_type | TEXT | Boolean, numeric or time |
| bool_target | INTEGER | Nullable |
| numeric_milli | INTEGER | Nullable |
| unit_kind | TEXT | Required |
| unit_code | TEXT | Nullable |
| time_seconds | INTEGER | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraints:

- Exactly one target value column must be populated.
- Boolean target must be valid.
- Numeric and time targets must pass domain validation.
- Effective date ranges for default targets on the same field must not overlap.

Index:

- `(tracking_field_id, effective_from, effective_to)`

Non-overlapping date ranges must be validated transactionally; a simple unique constraint is not sufficient.

### 5.12 `daily_target_overrides`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| tracking_field_id | TEXT | FK to tracking_fields.id |
| log_date | TEXT | Required date |
| is_removed | INTEGER | Boolean check |
| target_type | TEXT | Nullable when removed |
| bool_target | INTEGER | Nullable |
| numeric_milli | INTEGER | Nullable |
| unit_kind | TEXT | Required |
| unit_code | TEXT | Nullable |
| time_seconds | INTEGER | Nullable |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraint:

- Unique `(tracking_field_id, log_date)`.

When `is_removed = 1`, all target-value columns must be null. Otherwise exactly one valid target value must be populated.

### 5.13 `shortcuts`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| short_code | TEXT | Required |
| normalized_code | TEXT | Required, normalized |
| expanded_text | TEXT | Required |
| created_at | TEXT | Not null |
| updated_at | TEXT | Not null |

Constraint:

- Unique `normalized_code`.

**Approved:** Shortcut uniqueness is case-insensitive.

Normalization should be centralised in the domain layer. The database must enforce uniqueness on the normalized representation so that `wu` and `WU` cannot coexist.

The precise normalization policy, including whitespace handling and Unicode case normalization, will be defined in validation tests.

### 5.14 `report_configurations`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| singleton | INTEGER | Required `1`; unique so at most one row exists |
| config_json | TEXT | Required validated configuration |
| updated_at | TEXT | Not null |

The table stores zero or one global configuration. Saving a configuration with a different id replaces the existing row. Migration version 2 added the singleton constraint without editing version 1.

### 5.15 `undo_records`

| Column | Type | Constraint / Purpose |
|---|---|---|
| id | TEXT | Primary key |
| sequence_number | INTEGER | Unique monotonically increasing value |
| operation_type | TEXT | Required |
| payload_version | INTEGER | Required |
| summary | TEXT | Required |
| payload_json | TEXT | Required |
| created_at | TEXT | Not null |

Rules:

- Retain at most 10 eligible records.
- Persist undo history across application restarts.
- Record the operation and its restoration payload atomically with the operation itself.
- Exclude Delete All Data and import from the undo mechanism.
- Validate payload version before applying undo.

### 5.16 `app_settings`

| Column | Type | Constraint / Purpose |
|---|---|---|
| key | TEXT | Primary key |
| value_json | TEXT | Required |
| updated_at | TEXT | Not null |

Used for non-domain application preferences and metadata.

### 5.17 `schema_migrations`

| Column | Type | Constraint / Purpose |
|---|---|---|
| version | INTEGER | Primary key |
| name | TEXT | Required |
| applied_at | TEXT | Required |

Tracks successfully applied schema migrations.

---

## 6. Scheduling and Idempotent Daily Generation

Schedule behaviour is important because the Daily Log is a historical record, not merely a live view of the current schedule.

### 6.1 Schedule precedence

1. Determine the schedule version effective on the requested date.
2. If an explicit date exception exists, use its inclusion/exclusion value.
3. Otherwise, use the recurring weekday rule.
4. If no applicable schedule exists, do not generate an automatic entry.
5. A manually created entry is independent of recurring schedule eligibility.

An explicit date exclusion takes precedence over a recurring weekday inclusion. An explicit date inclusion can add an otherwise unscheduled date.

### 6.2 Generation behaviour

Daily entry generation must:

- Be safe to run repeatedly.
- Use a stable unique key `(activity_id, log_date)`.
- Create the entry and field snapshots in one transaction.
- Capture activity name, category path and field configuration.
- Avoid overwriting an existing entry.
- Avoid deleting user-created or manually customised entries.
- Preserve the original entry source.

### 6.3 Schedule changes

- A schedule edit creates a new effective version.
- Previously generated entries remain unchanged.
- Future dates may be generated using the new version.
- If a user explicitly chooses to apply a schedule change to existing future dates, that must be a separate, deliberate operation with defined undo behaviour.

The explicit future-date reapplication workflow can be implemented in a later milestone.

---

## 7. Historical Integrity

Historical data must not depend on the current activity or field configuration to retain its meaning.

The following information must be preserved:

- Activity name at the time of the daily entry.
- Category hierarchy path at the time of the daily entry.
- Tracking-field name and type at the time of the daily entry.
- Unit configuration at the time of the daily entry.
- Original numeric value and original unit for every session value.
- Original target and effective date.
- Manual status override separately from calculated status.

A rename, move, archive, field change or schedule change must not silently reinterpret existing logs.

Where an entity is deleted but referenced by historical data, its identity must remain available for referential integrity. Historical snapshots remain authoritative for historical display.

---

## 8. Deletion, Recently Deleted and Retention

The PRD distinguishes archive, deletion, undo and Recently Deleted.

### 8.1 Archive

- Reversible.
- Removes an entity from normal future-use views.
- Preserves historical data and configuration.
- Does not physically remove database records.

### 8.2 Category and activity deletion

- Must preserve historical daily entries and values.
- Must not cascade-delete historical records.
- Eligible deletion operations should be undoable.
- Their future-use behaviour must be handled separately from historical records.

### 8.3 Historical log deletion

- Individually deleted historical logs must be recoverable for 30 days.
- `deleted_at` records when deletion occurred.
- `purge_after` records the retention deadline.
- Deleted records are excluded from normal log queries.
- After the retention period, eligible deleted records are permanently purged.

### 8.4 Cascading and purge rules

- Deleting a daily entry must not immediately destroy related records needed for recovery.
- Session values and field snapshots must remain available during the recovery period.
- Permanent purge must remove dependent records in a controlled transaction.
- Foreign-key cascades may be used only where they cannot bypass the recovery policy.

### 8.5 Delete All Data

Delete All Data is a separate immediate permanent operation.

It must clear all application-owned local data and return the application to its initial empty state. It is not eligible for undo or Recently Deleted recovery.

---

## 9. Identifier Strategy

**Approved:** UUIDv4 identifiers stored as TEXT.

Reasons:

- Stable IDs across iOS and Android.
- Portable JSON backup and restore.
- No dependency on database-generated integer sequences.
- Straightforward duplication and import/export.
- Stable references across migrations.

ID generation must be behind an interface:

```ts
export interface IdGenerator {
  generate(): string;
}
```

The shared platform adapter is implemented using Expo Crypto:

```ts
import * as Crypto from 'expo-crypto';

export class ExpoCryptoIdGenerator implements IdGenerator {
  generate(): string {
    return Crypto.randomUUID();
  }
}

Domain logic and repositories must not generate IDs independently using platform-specific APIs.

Tests should inject a deterministic ID generator.

---

## 10. Migration Strategy

Use ordered, immutable, forward-only migrations.

Example structure:

```text
src/data/sqlite/
  database/
    SqliteDatabaseClient.ts
    MigrationRunner.ts
  migrations/
    001_initial_schema.ts
    002_next_schema_change.ts
```

Rules:

1. Each migration has a unique increasing version.
2. Applied migrations are never edited.
3. Schema changes are introduced through new migrations.
4. Migrations execute sequentially.
5. Migration execution is atomic.
6. A failed migration must roll back without leaving a partially upgraded schema.
7. Migration metadata is written only after successful application.
8. Destructive changes require explicit data-preservation logic.
9. Fresh-install and upgrade paths must both be tested.

Use SQLite transaction semantics appropriate to the migration operation. The implementation must verify the actual transaction behaviour supported by Expo SQLite rather than assuming a generic SQL transaction wrapper is safe.

JSON backup compatibility will later use schema-version metadata. Restore must validate compatibility before replacing existing data.

Keep migration definitions small, explicit and easy to inspect. Do not introduce a separate migration framework unless the native implementation demonstrates a genuine need.

---

## 11. Repository and Transaction Architecture

Use Ports and Adapters (Hexagonal Architecture).

### 11.1 Repository interfaces

Interfaces belong in the domain/application boundary, not in the SQLite implementation.

Implemented Step 6A interfaces, matching the proposed boundaries below. Child tables are grouped with the record that owns them. SQLite adapters for all 11 repository contracts are implemented.

Proposed interfaces:

- `CategoryRepository`
- `ActivityRepository`
- `TrackingFieldRepository`
- `ScheduleRepository`
- `DailyLogRepository`
- `SessionRepository`
- `TargetRepository`
- `ShortcutRepository`
- `ReportConfigurationRepository`
- `UndoRepository`
- `SettingsRepository`

Only introduce an interface when there is a real use case for it. Avoid creating empty abstractions for hypothetical future requirements.

### 11.2 SQLite adapters

Implementations reside in:

```text
src/data/sqlite/
  repositories/
  database/
  migrations/
  mappers/
```

All 11 SQLite repository adapters are implemented. They persist the complete domain entity, translate storage failures to `PersistenceError`, and keep the documented list scopes. Daily-log and session adapters also persist field snapshots and session values. Permanent deletion of a parent record deletes its children in multiple statements on the injected executor. Those statements become atomic when the caller runs them inside an application transaction. Adapter integration tests use Node `node:sqlite`. Native Expo SQLite validation remains pending.

Responsibilities:

- Execute parameterised SQL.
- Map database rows to domain models.
- Map domain models to database rows.
- Handle date and numeric serialization.
- Translate database constraint failures into meaningful application/domain errors.
- Keep SQLite-specific types out of the domain layer.

### 11.3 Transaction management

Transaction boundaries belong at the use-case/application-service level.

Examples:

**Create daily entry**

One transaction should create:

- Daily activity entry.
- Activity and category snapshots.
- Daily field snapshots.
- Related undo record, if applicable.

**Save session**

One transaction should save:

- Session changes.
- Session values.
- Any required ordering changes.

**Delete historical log**

One transaction should update deletion metadata and preserve all dependent data required for recovery.

**Change target**

One transaction should validate effective-date overlap, persist the target change and record its undo payload.

A partial success is not acceptable for operations that logically form one user action.

**Implemented (Step 7):** The application contract is `TransactionRunner` in `src/services/application/transaction/`. `run` executes one operation and supplies a `Repositories` collection of the existing domain interfaces. Those instances are bound to the transaction connection. The callback does not receive the non-transactional connection. Independent concurrent `run()` calls are allowed and serialized. Nested `run()` calls from inside a transaction callback are unsupported. There is no fallback to non-transactional execution.

`ExpoSqliteTransactionRunner` initializes the shared Logger database lazily, serializes application transactions, then calls `database.withExclusiveTransactionAsync` (backed by `withConfiguredExclusiveTransactionAsync` in `src/data/sqlite/database/exclusive-transaction.ts`). It builds a fresh repository collection from that transaction-scoped executor. Callback failures propagate so the transaction rolls back. A failed transaction releases the queue so the next transaction can run, and the original error is preserved. Repository methods continue to translate storage failures to `PersistenceError`. Synchronous nested `run()` calls inside an active callback throw immediately at runtime; async nesting after an `await` cannot be reliably distinguished from independent concurrent calls without async context propagation (not available in Hermes/React Native) and would deadlock on the queue.

`withConfiguredExclusiveTransactionAsync` opens a dedicated connection via `openDatabaseAsync(LOGGER_DATABASE_NAME, { useNewConnection: true })`, calls `configureSqliteConnection` (`PRAGMA foreign_keys = ON` and `WAL` verification) **before** issuing `BEGIN IMMEDIATE;`, then executes `COMMIT;` or `ROLLBACK;` and closes the connection in `finally`. This avoids Expo's built-in `withExclusiveTransactionAsync` starting `BEGIN` before foreign keys can be enabled. Previously reported iOS simulator and Android emulator native smoke tests verified all 13 checks passing on each platform.

The test-only Node implementation uses `NodeSqliteConnection`. It serializes exclusive transactions, issues `BEGIN IMMEDIATE` on the same database, gives the callback a distinct executor, and commits or rolls back for real. A failed callback leaves no committed rows and does not prevent the next queued transaction from running. Node tests do not mark iOS or Android transaction validation complete.

`createCategoryWithActivity` demonstrates the application boundary: the use case owns the transaction and saves a category and an activity through repository interfaces only.

Repository methods do not start their own transactions. Multi-statement permanent deletion of a daily entry or session joins the surrounding application transaction when the repository was constructed with the transaction executor. `deleteFieldSnapshotsForEntry` still fails with `PersistenceError` if session values still reference those snapshots.

---

## 12. State Management

SQLite remains the only persistent source of truth.

The application must not maintain a second independently persisted copy of all activities, sessions and logs in a client-side state store.

### 12.1 Options

- React Context and `useReducer`.
- Zustand.

**Approved direction:** Zustand is optional. Adopt it only if actual UI requirements demonstrate a clear benefit over React Context and local component state.

Potential UI state:

- Selected date.
- Expanded/collapsed category IDs.
- Current filters.
- Current view mode.
- Temporary form/editing state.
- Transient UI preferences.

Persistent business data must be loaded from and saved to repositories.

If Zustand is adopted, components should subscribe to focused selectors to avoid unnecessary re-renders.

No Zustand dependency should be installed solely because it appears in the original proposal.

---

## 13. Proposed Folder Structure

The existing project structure should be extended without moving or rewriting unrelated Milestone 1 files.

```text
src/
  domain/
    entities/
    value-objects/
    enums/
    validation/
    calculations/
    units/
    repositories/
    services/
    errors/

  data/
    sqlite/
      database/
      migrations/
      repositories/
      mappers/

  services/
    application/
      use-cases/
      transaction/

  platform/
    shared/
      ids/
    ios/
    android/

  app/
  components/
  theme/
  localization/
```

The exact subfolder layout can be adjusted during implementation if it improves clarity. The important requirement is the dependency direction:

```text
Presentation
     |
     v
Application / Use Cases
     |
     v
Domain Interfaces
     ^
     |
Data Adapters (SQLite)
     |
     v
SQLite / Expo

Platform adapters implement platform-specific capabilities
without introducing platform dependencies into the domain.
```

The domain must not import from `data`, `platform` or `app`.

---

## 14. Testing Strategy

Testing must cover both business rules and actual persistence behaviour.

### 14.1 Domain unit tests

Cover:

- Category parent-cycle prevention.
- Root-level activities.
- Field-type validation.
- Numeric precision and range.
- Numeric unit compatibility and conversion.
- Empty versus zero/false semantics.
- Time validation and aggregation.
- Target effective-date lookup.
- Target overlap rejection.
- Shortcut normalization and uniqueness.
- Schedule precedence.
- Daily-entry generation idempotency.
- Calculated status versus manual override.
- Historical snapshot behaviour.

### 14.2 SQLite integration tests

Cover:

- Fresh database creation.
- All foreign-key constraints.
- Invalid value-column combinations.
- Session values referencing the correct daily field snapshot.
- Unique constraints.
- Shortcut case-insensitive uniqueness.
- Root-level activity persistence.
- Target overlap validation.
- Atomic transaction rollback.
- Migration failure and recovery.
- Soft deletion and permanent purge.
- Repository mapping and round-trip persistence.

**Step 8 verification:** Existing domain and repository tests already covered most of these items. Node `node:sqlite` tests now also apply and reopen the registered migrations, persist representative repository data across a file-backed reopen, roll back a failed migration, commit or roll back a transactional permanent delete, and exercise uniqueness, self-parent, cross-entry snapshot, stored numeric-range, text-length and malformed stored-row handling. Fake-query migration tests remain useful for runner control flow; they do not replace Node SQLite verification. Native Expo SQLite smoke tests remain pending.

Known limitations: domain shortcut normalization is not implemented, so case-insensitive shortcut uniqueness currently depends on callers supplying a normalized code. Category-cycle prevention, target-overlap rejection, schedule precedence, daily-entry generation and domain ID validation are later use-case work and are not claimed as tested here.

### 14.3 Test database driver

The current development environment uses Node 26.

**Approved:** Evaluate Node's built-in `node:sqlite` for repository integration tests.

**Evaluation result (2026-12-30):** Node 26.9.0 `node:sqlite` is suitable for repository integration tests. A test-only `SqliteExecutor` runs the same adapter SQL used in production. Parameterized queries, foreign keys, CHECK constraints and file-backed WAL worked. In-memory databases remain on the `memory` journal and cannot enable WAL. Transaction tests use a test-only connection wrapper that issues real `BEGIN IMMEDIATE`, `COMMIT` and `ROLLBACK`. Exclusive Expo transactions are still unproven on device. This evaluation did not add a production persistence implementation.

Do not add a second SQLite package merely for testing unless the built-in driver proves unsuitable.

The production implementation must still use Expo SQLite.

If sharing the SQL/repository implementation between Node tests and Expo requires an overly complicated abstraction, prefer simpler production code and test the actual Expo implementation through platform smoke tests.

### 14.4 Platform tests

- Run a persistence smoke test on the iOS development build.
- Verify database creation, insertion, query, update and transaction rollback.
- Repeat relevant persistence tests on Android before declaring cross-platform readiness.
- Verify migrations on both platforms.

### 14.5 Quality gates

Every implementation increment must pass:

```bash
npm run typecheck
npm run lint
npm run format:check
npm test -- --watchAll=false
```

Platform build/export checks should be run when the change affects native dependencies or application bootstrap.

Do not mark a test as passed unless it has actually been executed.

---

## 15. Cross-Platform Compatibility Requirements

- Use standard SQLite features supported by the Expo SQLite runtime on both platforms.
- Do not use Apple-only database or filesystem assumptions.
- Do not store iOS file URLs or Android content URIs in domain entities.
- Use stable IDs independent of platform.
- Store calendar dates as local calendar dates (`YYYY-MM-DD`), not UTC timestamps.
- Store audit timestamps in UTC.
- Keep platform-specific permissions and file access behind adapters.
- Validate native SQLite behaviour on iOS and Android.
- Do not make the domain depend on device locale for persisted values or business calculations.

The existing iOS-first strategy does not permit architecture choices that force a later Android rewrite.

---

## 16. Dependency Decisions

| Dependency / Technology | Decision | Status |
|---|---|---|
| Expo SQLite | Local persistent database | Installed as `expo-sqlite` `~58.0.20`; initialization (lazy), migration runner, migrations v1–v2, 11 adapters and configured exclusive transactions implemented; previously reported iOS/Android smoke tests passed (13/13 checks each) |
| Expo-compatible UUID generation | Secure UUIDv4 generation | Approved approach; exact API/package verification pending |
| Zustand | Lightweight UI state | Optional; adopt only if justified by actual UI needs |
| React Hook Form | Form management | Deferred until UI milestone |
| Zod | Runtime validation | Evaluate against existing validation needs |
| Node built-in SQLite | Repository integration testing | Evaluated on Node 26.9.0; suitable for repository integration tests |
| Additional SQLite test package | Avoid unless necessary | Not approved |
| Migration framework | Do not add initially | Preferred approach |
| Cloud/backend database | Not required | Excluded |

Before installing dependencies:

1. Verify compatibility with the current Expo SDK.
2. Prefer Expo's supported installation mechanism for Expo modules.
3. Review package size, maintenance and native requirements.
4. Record consequential choices in `docs/DECISIONS.md`.

---

## 17. Milestone 2 Implementation Sequence

Implement in small, reviewable increments.

| Step | Deliverable |
|---|---|
| 1 | Domain enums, entities and value types |
| 2 | Validation rules, numeric representation and ID abstraction |
| 3 | Unit catalogue and conversion foundation |
| 4 | SQLite initialization and migration runner |
| 5 | Initial schema and constraints |
| 6 | Repository interfaces and SQLite implementations |
| 7 | Transaction management and application use-case boundary |
| 8 | Domain and SQLite integration tests |
| 9 | iOS persistence smoke test |
| 10 | Android compatibility validation |
| 11 | Documentation and implementation-status update |

Each step should be reviewed before proceeding to the next where a design or implementation decision materially changes the architecture.

No Milestone 3 UI work should be mixed into this milestone.

---

## 18. Decision Register

| Decision | Status | Notes |
|---|---|---|
| Activities may exist at root level | Approved | `category_id` nullable |
| Shortcut uniqueness is case-insensitive | Approved | Unique normalized code |
| Numeric storage uses `numeric_milli INTEGER` | Approved | Three decimal places |
| Numeric range maximum absolute value ±9 trillion | Approved | Reject excess precision; no rounding |
| Pure TypeScript domain layer | Approved direction | Existing architecture principle |
| SQLite as local source of truth | Approved direction | Existing project direction |
| Expo SQLite implementation | Approved direction | Verify SDK compatibility during implementation |
| UUIDv4 IDs | Approved | Injectable ID-generation interface |
| `BigInt`/rational conversion arithmetic | Recommended | Validate implementation complexity |
| Versioned immutable migrations | Approved direction | Implementation pending |
| Ports and Adapters repositories | Approved direction | Contracts and all 11 SQLite adapters implemented; native Expo SQLite validation pending |
| Zustand | Optional | Only if actual UI need is demonstrated |
| Node built-in SQLite for tests | Evaluated | Suitable for repository integration tests; Expo SQLite remains production |
| Historical category-path snapshot | Design requirement | Preserve hierarchy meaning |
| Session values reference field snapshots | Design requirement | Enforce historical consistency |
| Schedule versioning and date exceptions | Design direction | Preserve generated entries |
| 30-day log recovery metadata | Required by PRD | Implementation details to validate |

---

## 19. Approval Record

The following consequential decisions were explicitly reviewed and approved by the product owner.

1. **UUIDv4 identifiers:** Approved UUIDv4 strings for entity IDs, generated through an injectable ID-generation interface.
2. **Numeric range:** Approved the maximum absolute numeric value of 9 trillion, with up to three decimal places. Values with excess precision must be rejected, not rounded.
3. **Persistence architecture:** Approved Expo SQLite, versioned migrations and Ports and Adapters as the implementation direction.
4. **Testing approach:** Approved evaluation of Node 26's built-in SQLite for repository integration tests, with Expo SQLite smoke tests on actual platform builds. This is permission to evaluate, not confirmation that Node's driver is suitable.
5. **State management:** Approved keeping Zustand optional and adopting it only if the UI implementation demonstrates a clear need.

The remaining implementation details can be settled within these approved boundaries without repeatedly interrupting development for minor choices. Any consequential deviation must be discussed and recorded.

---

## 20. Completion Criteria

Milestone 2 is complete when:

- Domain models and validation are implemented.
- Domain code has no React Native, Expo or SQLite imports.
- SQLite schema and migrations are implemented.
- Database constraints protect critical relationships and value integrity.
- Repository implementations support the required domain operations.
- Multi-table operations use atomic transactions.
- Numeric precision and historical unit semantics are tested.
- Schedule generation is idempotent.
- Historical snapshots preserve names, hierarchy and field configuration.
- Undo and deletion metadata are structurally supported.
- Automated tests pass.
- iOS persistence smoke tests pass.
- Android compatibility is validated.
- README, architecture, decisions and implementation status accurately reflect what is proposed, implemented and tested.

**No feature should be marked implemented merely because its schema or interface exists.**

---

## Appendix A — Reference Documents

- `docs/PRD.md` — Approved functional requirements.
- `docs/ARCHITECTURE.md` — Living architecture overview.
- `docs/DECISIONS.md` — Architecture decision records.
- `docs/IMPLEMENTATION_STATUS.md` — Actual implementation progress.
- `docs/reference/Architectural_Plan_Antigravity.md` — Original proposal retained unchanged.
