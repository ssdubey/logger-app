Ran check Expo SDK 58 bundled SQLite and Crypto versions
Ran check expo-sqlite, zustand, and expo-crypto versions

Here is the proposed **Milestone 2 — Architecture and Data Foundation** design for your review. No packages have been installed and no database or domain code has been written yet.

---

## 1. Proposed Domain Model and Entity Relationships

The domain model maps directly to **PRD v2.0 (§3–§13)** and stays 100% pure TypeScript (zero React Native, Expo, or SQLite imports).

### Core Entities & Relationships

```text
Category (1) ──< (0..*) Category        [self-referencing parentId; unlimited nesting]
Category (0..1) ──< (0..*) Activity     [activities can sit at any nesting depth]
Activity (1) ──< (0..*) TrackingField   [boolean | numeric | text | time]
Activity (1) ──< (0..*) ActivitySchedule [recurring weekday/date rules]

Activity (1) ──< (0..*) DailyActivityEntry  [per-date snapshot & manual status override]
DailyActivityEntry (1) ──< (0..*) DailyEntryFieldSnapshot [preserves expected fields on that date]
DailyActivityEntry (1) ──< (0..*) Session   [multiple sessions per activity per date; empty allowed]
Session (1) ──< (0..*) SessionValue         [value + type/unit snapshot per field]

TrackingField (1) ──< (0..*) Target              [effective-dated default targets]
TrackingField (1) ──< (0..*) DailyTargetOverride [per-date target override or removal]

Shortcut             [independent unique shortCode -> expandedText]
ReportConfiguration  [single global saved report layout]
UndoRecord           [persisted stack of up to 10 eligible operations]
AppSetting           [key/value preferences & metadata]
```

### How Key PRD Semantics Are Modeled
- **Empty vs. Zero/False (`PRD §4.2, §7.1`):** A `Session` with no `SessionValue` row for a field means **no log**. Explicit `0` (`numeric_milli = 0`) or `Not Done` (`bool_value = 0`) is a persisted `SessionValue` row.
- **Multiple Tracking Types (`PRD §4.1`):** Each `TrackingField` has `type: 'boolean' | 'numeric' | 'text' | 'time'`. Each `SessionValue` stores its own `valueType` (and `unitKind`/`unitCode` for numeric) so changing a field's type or unit in the future never corrupts historical records.
- **Multiple Sessions per Day (`PRD §7.1–7.2`):** `Session` rows belong to a `DailyActivityEntry` ordered by `sortOrder` / `createdAt`. Daily aggregates (Numeric sum with unit conversion, Time sum in seconds, Boolean all-Done check, Text kept separate in session order) are computed deterministically in the domain layer—not duplicated as stale cached columns.
- **Historical Daily Snapshots (`PRD §6.1, §6.5`):** `DailyActivityEntry` + `DailyEntryFieldSnapshot` capture the expected activity list and field configuration for a specific `logDate` (`YYYY-MM-DD`). Changing a recurring schedule or field configuration later defaults to future-only and does not rewrite past dates.
- **Targets & Manual Overrides (`PRD §7.4, §8`):** `Target` is effective-dated (`effectiveFrom`, `effectiveTo`), `DailyTargetOverride` handles single-date overrides/removals, and `DailyActivityEntry.manualStatusOverride` is stored separately from calculated status.

---

## 2. Proposed SQLite Database Schema

Global pragmas enabled on every connection:
- `PRAGMA foreign_keys = ON;`
- `PRAGMA journal_mode = WAL;` (better concurrency and crash safety for auto-save)

### Tables, Columns, Constraints, and Indexes

1. **`categories`**
   - `id TEXT PRIMARY KEY`
   - `parent_id TEXT NULL REFERENCES categories(id)`
   - `name TEXT NOT NULL`
   - `sort_order INTEGER NOT NULL`
   - `archived_at TEXT NULL`, `deleted_at TEXT NULL`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_categories_parent_order(parent_id, sort_order)`, `idx_categories_active(archived_at, deleted_at)`

2. **`activities`**
   - `id TEXT PRIMARY KEY`
   - `category_id TEXT NULL REFERENCES categories(id)`
   - `name TEXT NOT NULL`
   - `sort_order INTEGER NOT NULL`
   - `archived_at TEXT NULL`, `deleted_at TEXT NULL`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_activities_category_order(category_id, sort_order)`, `idx_activities_active(archived_at, deleted_at)`

3. **`tracking_fields`**
   - `id TEXT PRIMARY KEY`
   - `activity_id TEXT NOT NULL REFERENCES activities(id)`
   - `name TEXT NOT NULL`
   - `field_type TEXT NOT NULL CHECK (field_type IN ('boolean', 'numeric', 'text', 'time'))`
   - `unit_kind TEXT NOT NULL DEFAULT 'none' CHECK (unit_kind IN ('none', 'predefined', 'custom'))`
   - `unit_code TEXT NULL`
   - `sort_order INTEGER NOT NULL`
   - `archived_at TEXT NULL`, `deleted_at TEXT NULL`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_tracking_fields_activity_order(activity_id, sort_order)`

4. **`activity_schedules`**
   - `id TEXT PRIMARY KEY`
   - `activity_id TEXT NOT NULL REFERENCES activities(id)`
   - `weekdays_json TEXT NOT NULL DEFAULT '[]'` (e.g. `[1,3,5]` for Mon/Wed/Fri)
   - `specific_dates_json TEXT NOT NULL DEFAULT '[]'` (e.g. `["2026-12-31"]`)
   - `effective_from TEXT NOT NULL` (`YYYY-MM-DD`)
   - `effective_to TEXT NULL`
   - `is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_schedules_activity_active(activity_id, is_active, effective_from)`

5. **`daily_activity_entries`**
   - `id TEXT PRIMARY KEY`
   - `activity_id TEXT NOT NULL REFERENCES activities(id)`
   - `log_date TEXT NOT NULL` (`YYYY-MM-DD`)
   - `source TEXT NOT NULL CHECK (source IN ('scheduled', 'manual', 'duplicated'))`
   - `is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))`
   - `manual_status_override TEXT NULL CHECK (manual_status_override IN ('not_started', 'partially_completed', 'completed'))`
   - `manual_override_at TEXT NULL`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Constraints: `UNIQUE(activity_id, log_date)`
   - Indexes: `idx_daily_entries_date(log_date, is_enabled)`, `idx_daily_entries_activity_date(activity_id, log_date)`

6. **`daily_entry_field_snapshots`**
   - `id TEXT PRIMARY KEY`
   - `daily_entry_id TEXT NOT NULL REFERENCES daily_activity_entries(id) ON DELETE CASCADE`
   - `tracking_field_id TEXT NOT NULL REFERENCES tracking_fields(id)`
   - `field_name_snapshot TEXT NOT NULL`
   - `field_type TEXT NOT NULL CHECK (field_type IN ('boolean', 'numeric', 'text', 'time'))`
   - `unit_kind TEXT NOT NULL DEFAULT 'none' CHECK (unit_kind IN ('none', 'predefined', 'custom'))`
   - `unit_code TEXT NULL`
   - `sort_order INTEGER NOT NULL`
   - Constraints: `UNIQUE(daily_entry_id, tracking_field_id)`

7. **`sessions`**
   - `id TEXT PRIMARY KEY`
   - `daily_entry_id TEXT NOT NULL REFERENCES daily_activity_entries(id)`
   - `sort_order INTEGER NOT NULL`
   - `deleted_at TEXT NULL` (supports 30-day **Recently Deleted** recovery, `PRD §13.2`)
   - `purge_after TEXT NULL`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_sessions_entry_order(daily_entry_id, deleted_at, sort_order)`, `idx_sessions_deleted(deleted_at, purge_after)`

8. **`session_values`**
   - `id TEXT PRIMARY KEY`
   - `session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE`
   - `tracking_field_id TEXT NOT NULL REFERENCES tracking_fields(id)`
   - `value_type TEXT NOT NULL CHECK (value_type IN ('boolean', 'numeric', 'text', 'time'))`
   - `bool_value INTEGER NULL CHECK (bool_value IN (0, 1))`
   - `numeric_milli INTEGER NULL` *(fixed-point scaled by `1000` for exact 3-decimal arithmetic without IEEE-754 float drift, `PRD §4.3`)*
   - `unit_kind TEXT NOT NULL DEFAULT 'none' CHECK (unit_kind IN ('none', 'predefined', 'custom'))`
   - `unit_code TEXT NULL`
   - `text_value TEXT NULL` *(validated ≤ 5,000 chars in domain)*
   - `time_seconds INTEGER NULL CHECK (time_seconds >= 0)`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Constraints: `UNIQUE(session_id, tracking_field_id)`
   - Indexes: `idx_session_values_field(tracking_field_id)`

9. **`targets`**
   - `id TEXT PRIMARY KEY`
   - `tracking_field_id TEXT NOT NULL REFERENCES tracking_fields(id)`
   - `effective_from TEXT NOT NULL` (`YYYY-MM-DD`)
   - `effective_to TEXT NULL`
   - `target_type TEXT NOT NULL CHECK (target_type IN ('boolean', 'numeric', 'time'))`
   - `bool_target INTEGER NULL CHECK (bool_target = 1)`
   - `numeric_milli INTEGER NULL`
   - `unit_kind TEXT NOT NULL DEFAULT 'none' CHECK (unit_kind IN ('none', 'predefined', 'custom'))`
   - `unit_code TEXT NULL`
   - `time_seconds INTEGER NULL CHECK (time_seconds >= 0)`
   - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
   - Indexes: `idx_targets_field_effective(tracking_field_id, effective_from, effective_to)`

10. **`daily_target_overrides`**
    - `id TEXT PRIMARY KEY`
    - `tracking_field_id TEXT NOT NULL REFERENCES tracking_fields(id)`
    - `log_date TEXT NOT NULL` (`YYYY-MM-DD`)
    - `is_removed INTEGER NOT NULL DEFAULT 0 CHECK (is_removed IN (0, 1))`
    - `target_type TEXT NULL CHECK (target_type IN ('boolean', 'numeric', 'time'))`
    - `bool_target INTEGER NULL CHECK (bool_target = 1)`
    - `numeric_milli INTEGER NULL`
    - `unit_kind TEXT NOT NULL DEFAULT 'none' CHECK (unit_kind IN ('none', 'predefined', 'custom'))`
    - `unit_code TEXT NULL`
    - `time_seconds INTEGER NULL CHECK (time_seconds >= 0)`
    - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
    - Constraints: `UNIQUE(tracking_field_id, log_date)`

11. **`shortcuts`**
    - `id TEXT PRIMARY KEY`
    - `short_code TEXT NOT NULL UNIQUE`
    - `expanded_text TEXT NOT NULL`
    - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`

12. **`report_configurations`**
    - `id TEXT PRIMARY KEY` *(singleton row `'default'`)*
    - `config_json TEXT NOT NULL`
    - `updated_at TEXT NOT NULL`

13. **`undo_records`**
    - `id TEXT PRIMARY KEY`
    - `seq INTEGER NOT NULL UNIQUE` *(monotonically increasing; keep latest 10)*
    - `operation_type TEXT NOT NULL`
    - `summary TEXT NOT NULL`
    - `payload_json TEXT NOT NULL`
    - `created_at TEXT NOT NULL`

14. **`app_settings`**
    - `key TEXT PRIMARY KEY`
    - `value_json TEXT NOT NULL`
    - `updated_at TEXT NOT NULL`

15. **`schema_migrations`**
    - `version INTEGER PRIMARY KEY`
    - `name TEXT NOT NULL`
    - `applied_at TEXT NOT NULL`

---

## 3. Identifier Strategy

- **Format:** **UUIDv4** stored as `TEXT PRIMARY KEY` (e.g. `550e8400-e29b-41d4-a716-446655440000`).
- **Generation:** Behind a pure `IdGenerator` interface in `src/domain/`, implemented in `src/platform/shared/` using `expo-crypto` (`Crypto.randomUUID()`), which uses native CSPRNG on both iOS and Android. Tests can inject a deterministic `IdGenerator`.
- **Why UUIDv4 over SQLite `INTEGER AUTOINCREMENT`:**
  1. **Export/Import/Restore (`PRD §12.5–12.6`):** CSV, Excel, and JSON exports must preserve exact internal IDs so re-importing matches existing records without ID collisions.
  2. **Duplication (`PRD §6.5, §9.2`):** Duplicating hierarchies or daily lists generates fresh IDs cleanly in-memory before persistence.
  3. **Cross-platform:** Zero dependency on Apple-specific or Android-specific identifiers.

---

## 4. Database Migration and Versioning Strategy

Comparable to **Flyway** in Java:
- Ordered, immutable migration modules (`001_initial_schema.ts`, `002_...`) registered in `src/data/sqlite/migrations/`.
- On startup, a `MigrationRunner` ensures `schema_migrations` exists, reads applied versions, and runs any pending migrations sequentially inside an exclusive transaction (`BEGIN IMMEDIATE ... COMMIT` / `ROLLBACK` on error).
- **Rules:**
  1. Never edit an already-applied migration.
  2. Migrations are forward-only; destructive changes require explicit data-preservation logic.
  3. `schema_migrations.version` is also exported in JSON backups (`PRD §12.5`) so restore validates schema compatibility before replacing local data.

---

## 5. Repository Architecture

Modeled on Hexagonal Architecture (Ports & Adapters):
- **Ports (`src/domain/repositories/`):** Platform-independent TypeScript interfaces (`CategoryRepository`, `ActivityRepository`, `DailyLogRepository`, `SessionRepository`, `TargetRepository`, `ShortcutRepository`, `SettingsRepository`, `UndoRepository`) plus a `UnitOfWork` / `TransactionManager` interface so multi-table writes (e.g., creating a `DailyActivityEntry` + its `DailyEntryFieldSnapshot` rows, or recording an `UndoRecord` alongside a mutation) execute atomically.
- **Adapters (`src/data/sqlite/`):**
  - `SqliteDatabaseClient` wrapping `expo-sqlite` (`~58.0.20`).
  - Concrete SQLite repository implementations mapping rows ↔ domain objects (keeping `numeric_milli` ↔ decimal string/number conversion and `YYYY-MM-DD` date handling isolated and tested).
  - Integration tests running the exact migrations and repositories against an SQLite test database (or `better-sqlite3` / mockable driver if Jest runs in Node — we will verify the cleanest test runner setup in Milestone 2!).

---

## 6. State Management Recommendation

**Recommendation:** **Zustand** (`~5.x`) for lightweight reactive client/UI state, with **SQLite as the single source of truth**.

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Zustand + SQLite** | ~1–2 KB, minimal boilerplate, selector-based re-renders (only the edited activity card re-renders on inline auto-save), no Provider nesting, great TS support, works identically on iOS & Android | Adds 1 small JS-only dependency | **Recommended** |
| React Context + `useReducer` | Zero dependencies | Updating one inline session can re-render large category trees unless split across many contexts | Viable, higher maintenance |
| Redux Toolkit | Mature, predictable | Heavy boilerplate for a single-user local-first app | Overkill |
| TanStack Query | Great for remote HTTP caching | Unnecessary cache-invalidation layer when data is already local in SQLite | Unnecessary |

---

## 7. How This Preserves iOS and Android Compatibility

- **Shared SQLite engine:** `expo-sqlite` runs identically on iOS and Android using standard SQLite SQL (no platform-specific extensions).
- **Date & timezone safety:** Calendar dates (`log_date`, `effective_from`) are stored as local `YYYY-MM-DD` strings rather than UTC timestamps, preventing midnight timezone shifts. Audit timestamps (`created_at`, `updated_at`) use UTC ISO-8601.
- **Strict domain isolation:** `src/domain/` has zero React Native, Expo, iOS, or Android imports (enforced by ESLint).
- **No OS path leakage:** File paths/URIs (iOS security-scoped bookmarks, Android SAF content URIs) stay out of core domain tables and will live in `src/platform/{ios,android}/` behind shared interfaces.

---

## 8. Important Assumptions, Risks, and Unresolved Decisions

1. **Top-level activities (`category_id` nullable vs. required):** Proposed `activities.category_id` as **nullable** so users can create an activity at root level without being forced into a category first, while still supporting unlimited category nesting. *Please confirm if all activities must belong to a category or if root-level activities are allowed.*
2. **Shortcut `short_code` uniqueness:** Proposed case-insensitive uniqueness (or exact match?)—e.g. should `wu` and `WU` be treated as duplicates?
3. **3-decimal precision representation:** Proposed storing numeric values as `numeric_milli INTEGER` (`value * 1000`) to prevent JavaScript/SQLite IEEE-754 floating-point drift (e.g. `0.1 + 0.2 !== 0.3`). Safe range is $\pm 9 \times 10^{12}$.
4. **SQLite integration testing in Jest (Node):** `expo-sqlite` uses native iOS/Android C++ bindings and does not run directly inside Node Jest without a Node SQLite adapter. In Milestone 2, we can either run repository integration tests against Node's built-in `node:sqlite` (available in Node 26!) via a thin `SqliteDriver` interface, or `better-sqlite3`. Using Node 26's built-in `node:sqlite` in tests avoids adding native dev dependencies!
5. **No pre-built UI/screens in Milestone 2:** Milestone 2 will implement domain models, `expo-sqlite` setup, migrations, repositories, Zustand evaluation/wiring, and unit + integration tests—without prematurely building Milestone 3 (Category/Activity UI) or Milestone 4 (Daily Log UI).

---

Please review this design and let me know:
1. Do you approve the domain model, SQLite schema, `numeric_milli` precision strategy, UUIDv4 IDs, and Zustand recommendation?
2. Should `activities.category_id` be **nullable** (allowing root-level activities) or **required**?
3. Should `shortcuts.short_code` uniqueness be **case-insensitive** (e.g., `wu` == `WU`) or **case-sensitive**?

Once you approve, I will record the ADRs in `docs/DECISIONS.md` and begin Milestone 2 implementation.