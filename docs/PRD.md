# Logger — Functional Product Requirements Document (PRD v2.0)

> **Source of truth:** [docs/reference/Logger_Functional_PRD_v2.0.docx](reference/Logger_Functional_PRD_v2.0.docx)  
> This Markdown file is a readable transcription of the approved **Logger Functional PRD v2.0** (23 December 2026). Do not silently modify or simplify approved requirements here. Record any approved changes in Revision History and `docs/DECISIONS.md`.

---

## Document Control

| Attribute      | Value                                                                            |
| -------------- | -------------------------------------------------------------------------------- |
| Product        | Logger — personal activity and data logging application                          |
| Document       | Functional Product Requirements Document                                         |
| Version        | 2.0                                                                              |
| Date           | 23 December 2026                                                                 |
| Status         | Consolidated baseline of decisions reached through 22 December 2026              |
| Platforms      | iOS and Android; iOS-first delivery, Android-compatible product requirements     |
| Audience       | Product owner, design, engineering, QA and future implementation agents          |
| Scope boundary | Functional requirements only; architecture and technology decisions are separate |

### Revision History

| Version | Date        | Change                                                                                                                                            |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0     | 20 Dec 2026 | Initial PRD; some decisions still open.                                                                                                           |
| 2.0     | 23 Dec 2026 | Consolidates subsequent decisions, resolved TBDs, detailed business rules, workflows, import/export, backup, privacy, UX and acceptance criteria. |

---

## 1. Product Overview and Goals

Logger is a flexible, local-first personal application for organising activities and recording structured or free-form observations over time. Users define their own category hierarchy, activities, tracking fields, schedules and optional targets. They record one or more sessions per activity per date and review the resulting data through configurable reports.

### 1.1 Product Goals

- Let an individual create and maintain an adaptable activity hierarchy with unlimited nesting.
- Support mixed tracking types and multiple fields for each activity.
- Make daily logging fast, forgiving and reliable, including partial or empty sessions.
- Preserve historical meaning when schedules, targets, names or activity configurations change.
- Provide meaningful trend, consistency and target-achievement reporting.
- Keep core functionality fully usable offline and store data locally.
- Allow users to create their own portable backups and exports without an app-owned cloud service.
- Support iOS and Android with a shared product experience and minimal platform-specific divergence.

### 1.2 Success Principles

- Data integrity takes priority over convenience; no silent deletion, conversion or overwrite.
- Missing data is distinct from a recorded zero, false value or explicit Not Done.
- Historical records remain interpretable even after configuration changes.
- Users can change plans without retroactively rewriting what actually happened.
- Optional features such as backup and diagnostics never block core logging.

---

## 2. Scope and Product Principles

### 2.1 In Scope

- Personal activity/category management; scheduling; daily lists; sessions and tracking values.
- Targets, automatic and manual completion status, historical configuration handling.
- Search, filtering, hierarchy and flat views, reports, comparisons and PDF/data exports.
- CSV, Excel and JSON import; CSV, Excel, JSON and PDF export.
- User-managed manual and automatic backups to a user-selected external destination.
- Local data management, restore, undo for eligible actions, Recently Deleted and permanent data reset.
- Optional anonymous crash/performance diagnostics with explicit opt-in.

### 2.2 Out of Scope

- Multiple users, collaboration, shared/family workspaces or server-side accounts.
- App-owned cloud storage, cloud subscription or cross-device synchronisation.
- Activity reminders, push notifications for activities, home-screen widgets or dashboards.
- Attachments, photos, audio recordings or file attachments on sessions.
- Tags, custom category/activity icons or colours, descriptions for activities/categories.
- Specialised currency or finance module; numeric fields can represent amounts with a user-defined label.
- Application-level encryption, app PIN/password or biometric app lock in the initial release.
- Usage analytics, advertising, in-app feedback prompts or rating prompts.
- Automatic historical data retention/deletion.

### 2.3 Product Principles

- Local-first and offline-first: all core product functions operate without internet.
- Single-person installation: one individual owns the data on a device.
- Cross-platform product: functional behaviour and data semantics are shared; platform-specific OS integrations are isolated.
- User-owned backups: the user chooses and controls external storage.
- Safe defaults: future-only changes by default; explicit confirmation for destructive or retroactive operations.
- Unlimited product-level category depth and tracking fields, subject only to practical device limits.

---

## 3. Core Concepts and Information Hierarchy

The product organises information as a recursive hierarchy. A category may contain child categories and activities at the same time. An activity can be placed directly under any category, including a deeply nested category.

### 3.1 Core Entities

| Entity               | Meaning / Key Behaviour                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Category             | Organisational node; may contain subcategories and activities; unlimited nesting.                      |
| Activity             | Trackable item; has tracking-field configuration, optional targets and schedule.                       |
| Tracking field       | A named data field on an activity, with one of four supported types.                                   |
| Schedule             | Recurring weekday/date rules that generate expected daily activity entries.                            |
| Daily activity entry | The activity's expected presence/configuration for a particular date; supports per-date customisation. |
| Session              | One instance of logging values for an activity on a date; multiple sessions are allowed.               |
| Target               | A default/effective target or a date-specific override for a tracking field.                           |
| Shortcut             | User-defined short code that suggests insertion of expanded text into an observation.                  |
| Report configuration | One global saved layout defining selected measures, charts and order.                                  |

### 3.2 Identity and Ordering

- Every entity has a stable internal ID; names are labels, not identity.
- Default hierarchy ordering is creation timestamp, oldest first.
- Users can manually drag/drop items; manual order is stored within each parent.
- Renaming does not change an item's position or ID.
- Moving an item places it according to the destination parent's ordering preference.
- Categories and activities have no custom icons, colours, tags or descriptions.

---

## 4. Activity Configuration and Tracking Fields

### 4.1 Tracking Types

| Type    | Input and Storage Semantics                                                                      | Target / Report Behaviour                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Boolean | Done / Not Done. Empty is distinct from either value.                                            | Boolean target is always Done. Reports show completed days, not-completed days and completion percentage. |
| Numeric | Signed decimal value; negative, zero and positive allowed; up to 3 decimal places.               | Optional numeric target; sum/average/count supported subject to unit compatibility.                       |
| Text    | Free text up to 5,000 characters per session; preserve line breaks; optional; character counter. | No aggregation, charting or search across observations. Included in Detailed PDF only.                    |
| Time    | Hours/minutes/seconds input; store and calculate at seconds precision.                           | Optional time target; aggregate across sessions before target evaluation.                                 |

### 4.2 Field Configuration

- An activity may have multiple configured tracking fields; no product-level field-count cap.
- Example: Push-ups may have Sets (numeric), Repetitions (numeric), Duration (time) and Observation (text).
- All fields are optional. A session may contain any subset of values or no values at all.
- An empty field is not equivalent to zero, false, Not Done or an empty-text observation.
- Targets are optional; logging never requires a target.
- Field names are user-defined. Numeric units are optional and may be predefined or custom.

### 4.3 Numeric Precision and Validation

- Accept at most three fractional decimal places. Reject input with more than three; do not silently round.
- Preserve negative, zero and positive values.
- Display values without unnecessary trailing zeros (for example, `2.500` displays as `2.5`).
- No product-level minimum or maximum is imposed; implementation may enforce safe technical limits.
- Explicit numeric zero is a recorded value and participates in aggregation and reporting.

### 4.4 Time Input and Display

- Users can enter hours, minutes and seconds flexibly.
- Store and calculate at seconds precision.
- Display in readable compact form, such as `45 min`, `1 hr 25 min` or `1 hr 25 min 30 sec`.
- Time values aggregate across sessions for the same activity/date/field before target evaluation.

### 4.5 Text Observations

- Maximum 5,000 characters per session; show a character counter.
- Text is optional and may include line breaks.
- Text sessions remain separate and are displayed in session order; they are never concatenated into one daily text value.
- Observation content is not searched, aggregated or charted.
- Detailed PDF includes observations associated with activity, date and session; Summary PDF excludes them.

### 4.6 Shortcut Dictionary

- Provide a dedicated Shortcut Definitions page.
- Each shortcut maps a unique short code to a full text value; duplicate codes are prevented.
- Typing a code or part of a code in an observation field displays suggestions; selecting a suggestion inserts the full text. No automatic expansion.
- Provide an `Add to Shortcut` action near the observation field to create a shortcut from current text.
- Provide `Clear All` to clear the entire observation field.
- Users can add, edit and delete shortcuts.
- Historical logs store expanded text, never the shortcut code. Editing/deleting a shortcut never changes historical observations.

---

## 5. Units and Numeric Handling

### 5.1 Unit Catalogue and Compatibility

- Numeric fields may use a predefined unit, custom free-text unit or no unit.
- Predefined units are grouped by compatible measurement dimensions.
- Compatible predefined units automatically convert to a common basis before aggregation.
- Display units are selected for readability based on the aggregate (for example, `500 g + 1 kg = 1.5 kg`; `250 g + 250 g = 500 g`; `2 km + 500 m = 2.5 km`).
- Original entered value and unit are preserved in each session record.
- Incompatible dimensions never aggregate (for example, kilograms and litres).
- Custom units are independent: they do not convert to predefined units or other custom units, even if labels match. Exact same custom unit can aggregate with itself for the same field.

### 5.2 Changing a Unit

- When a field's unit changes, ask whether the change applies to future entries only or also historical entries; future-only is the default.
- If historical application is selected, convert only supported compatible predefined units.
- Preserve values that cannot be converted; do not silently discard or reinterpret them.
- Recalculate aggregates, targets and reports where conversion is valid.
- Unit changes must be undoable.

### 5.3 Changing a Field Type

- Changing a tracking field's type applies to future entries only.
- Historical values retain their original type and representation; no automatic conversion.
- Show confirmation before applying the change.
- Field-type changes must be undoable.

---

## 6. Scheduling and Daily Log

### 6.1 Recurring Schedules

- Support recurring schedules on selected weekdays and/or selected dates.
- Examples: Push-ups every day; Running Monday/Wednesday/Friday; Squats Tuesday/Thursday/Saturday.
- Users can add, remove or edit activities on an individual date without changing recurring schedules.
- Changes to recurring schedules must not silently rewrite historical daily lists.
- Preserve the expected activity list/configuration for each date as a snapshot so historical daily lists remain reliable.

### 6.2 Daily Log Lifecycle

- The Daily Log is the app's landing section; there is no dashboard.
- Opening/reopening the app starts on today's date.
- While the app remains open, switching sections and returning retains the selected date.
- Date navigation provides previous/next day controls and a calendar picker.
- Clearly distinguish today from the currently selected date.
- The daily list defaults to scheduled activities but users can customise each date, including past and future dates.

### 6.3 Daily List Views

- Provide hierarchical and flat list views; hierarchical is the default.
- Switching views does not change data; remember the user's last view preference.
- Allow individual category expand/collapse, Expand All and Collapse All.
- Remember expand/collapse state; initial default is all categories expanded.
- Daily progress summary at top shows total scheduled activities, completed, partially completed and not started.
- Activities without targets are excluded from completion-status calculations in the progress summary.

### 6.4 Inline Editing and Auto-Save

- Tapping an activity expands its card within the Daily Log.
- All configured fields are editable inline; do not use a separate screen or bottom sheet for routine entry.
- Changes save automatically; no Save button.
- Show a subtle saved indicator where useful. Committed changes must survive unexpected app closure.
- Collapsed cards show aggregated daily values; expanded cards show individual sessions.
- `Add Session` is available inside the expanded activity card.
- Users can view, edit and delete individual sessions.
- No Quick Add feature. Users navigate to the activity and edit values for prior entries.

### 6.5 Duplicate a Daily List

- Duplicate a source date's daily list to one or multiple selected destination dates in one operation.
- Copy activities, hierarchy, tracking-field configurations, units, applicable targets, schedules and configuration.
- Do not copy actual values, observations, completion statuses or historical sessions.
- Destination dates start with clean logs.
- Show confirmation before duplication.

---

## 7. Sessions, Aggregation and Completion

### 7.1 Sessions

- Multiple sessions per activity per date are supported.
- Individual sessions are retained and can be viewed, edited and deleted.
- Daily aggregate values are recalculated automatically after session create/edit/delete.
- Saving a session with any subset of fields, or with no values, is allowed.
- An empty field remains no-log; explicit zero or false is a recorded value.

### 7.2 Aggregation Rules

| Field Type | Daily Aggregation / Evaluation                                                                                              |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| Numeric    | Sum compatible values across sessions for the same date/field; preserve unit compatibility rules.                           |
| Time       | Sum session durations at seconds precision.                                                                                 |
| Boolean    | Daily result is Done only if all sessions are Done. Any Not Done makes the daily result Not Done. No sessions means no log. |
| Text       | Keep each session's text separate and in session order; no daily concatenation or aggregation.                              |

### 7.3 Count and Period Aggregation

- Count measures distinct dates with recorded values, not number of sessions.
- A date counts once regardless of how many sessions it contains.
- No-log dates are excluded from Count; explicit zero is a recorded value and counts.
- Supported report aggregation operations are **Sum**, **Average** and **Count** only.
- Max and Min are not selectable aggregation controls; maxima/minima may be visible in charts.

### 7.4 Completion Status

| Condition                                    | Calculated Status                                          |
| -------------------------------------------- | ---------------------------------------------------------- |
| No target configured                         | No completion status.                                      |
| No log on a date with target                 | Not Started; distinguish from an explicitly recorded zero. |
| All configured targets achieved              | Completed.                                                 |
| Some but not all configured targets achieved | Partially Completed.                                       |
| None of the configured targets achieved      | Not Started.                                               |

- Actual values greater than target count as achieved.
- For activities with multiple targeted fields, all targets must be achieved for Completed.
- Boolean target is Done/true; no custom numeric or frequency target for Boolean.
- Automatic and manual completion are both supported.
- Manual override may select Not Started, Partially Completed or Completed regardless of calculated status.
- Store calculated status and manual override separately; reports can distinguish them.
- User can revert to automatic status calculation.
- Actual logged values are never changed by a manual status override.

---

## 8. Targets and Configuration Over Time

- Support effective-dated default targets and per-date target overrides.
- Users can change targets for past or future dates and remove a target for selected dates.
- Daily overrides do not silently change recurring/default target configuration.
- Historical reports use the target applicable to each relevant date.
- Changing a target does not silently alter actual logs.
- When editing activity configuration, ask whether changes apply to future dates only or also historical dates; future-only is the default.
- If retroactive configuration changes create incompatibility, handle safely and do not silently delete or overwrite values.
- Historical target/configuration changes must be undoable where eligible.

---

## 9. Categories, Activities and Lifecycle

### 9.1 Rename, Move and Ordering

- Renaming an activity/category updates its displayed name everywhere, including historical logs and reports; stable ID and recorded data remain unchanged.
- Category may contain both activities and subcategories.
- Activities may be located directly under any category/subcategory.
- Manual ordering is stored within each parent. Moving an item places it according to destination parent's ordering preference.

### 9.2 Duplicate Activity or Category

- Allow duplication of an individual activity configuration.
- Allow duplication of an entire category including all descendant categories and activities.
- Copy tracking fields, types, units, targets, schedules and other configuration.
- Do not copy historical logs, sessions or observations.
- Allow renaming duplicated hierarchy and selecting a destination category.
- Prevent naming conflicts where possible; show confirmation and provide undo.

### 9.3 Archive and Delete

| Action                   | Future Use                                                                   | Historical Data                           | Reversibility                                                                  |
| ------------------------ | ---------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| Archive                  | Hidden from future Daily Log/scheduling; cannot receive new logs; read-only. | Preserved and visible in reports/history. | Restorable from Archived Items; restore prior configuration and schedule.      |
| Delete activity/category | Removed from future use.                                                     | Historical logs and reports retained.     | Not the same as archive; deleted historical logs have separate recovery rules. |

- Archiving a category archives its entire hierarchy; activities can also be archived individually.
- Archived items appear in a dedicated Archived Items view and are read-only until restored.
- Restoring an archived item restores prior configuration and schedule.
- Deleting a category applies the delete policy to the entire hierarchy.
- Deleting an activity/category must not erase historical logs or reports.

---

## 10. Search, Filters and Navigation

### 10.1 Search

- Search activity, category and subcategory names across the full hierarchy.
- Search results show the full category path.
- Selecting an activity opens its entry for the currently selected date.
- Selecting a category/subcategory navigates to that hierarchy location.
- Search result set is across the full hierarchy, not restricted to activities scheduled on the selected date.
- Search does not inspect historical observations or recorded values.
- No search history or Recently Viewed section.

### 10.2 Daily Log Filters

- Available filters: All activities; Completed; Partially completed; Not started; Activities without targets; Activities with no logs; Activities with recorded values.
- Filters can be combined with search.
- Provide `Clear All Filters`.
- Activities without targets are separately identifiable and excluded from completion progress calculations.

### 10.3 Main Navigation

Four-section bottom navigation:

| Section    | Purpose                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------- |
| Daily Log  | Date-specific activity list, session entry and daily status.                                      |
| Reports    | Historical analytics, comparisons and PDF/data export.                                            |
| Activities | Manage categories, activities, tracking fields, targets, schedules, shortcuts and archived items. |
| Settings   | Preferences, report layout, backup/import/export controls, storage, diagnostics and data reset.   |

---

## 11. Reports and Analytics

### 11.1 Report Periods and Dimensions

- Support daily, weekly, monthly and custom date-range reports.
- Support category-wise and activity-wise analysis.
- Support period comparisons, such as current month versus previous month.
- Support target achievement analysis and historical trends.
- Report date range and comparison period are selected within Reports independently of the Daily Log selected date.

### 11.2 Aggregation and Missing Days

- Supported aggregation operations: Sum, Average and Count.
- Compatible predefined units may be converted before aggregation; incompatible dimensions and custom-unit rules remain separate.
- Provide a checkbox to include skipped/no-log days as zero when calculating averages; default checked.
- When unchecked, skipped days are excluded from averages.
- Explicit zero always counts as zero.
- The skipped-day setting applies to averages; Sum and Count follow their own rules.
- Count counts unique dates with recorded values, not sessions.

### 11.3 Boolean Reporting

- Show completed days, not-completed days and completion percentage.
- Example: 20 completed days out of 30 eligible days = 66.7%.
- Make the denominator and eligible-day basis explicit in the report; do not imply that unrecorded dates are completed.
- Respect the selected period and daily expected/eligible activity records when calculating the denominator.

### 11.4 Chart Types

- Line charts for trends.
- Bar charts for daily/weekly/monthly comparisons.
- Pie/donut charts for meaningful distributions.
- Calendar heatmaps for consistency.
- Target-versus-actual charts.
- Stacked bars for multiple activities only when measures and units are comparable.
- Max/min values may be visually shown where useful, but are not selectable aggregation operations.

### 11.5 Global Report Layout Configuration

- One global report configuration is saved in Settings; do not support multiple named report profiles.
- Configure selected metrics, charts, activities/categories, chart types where appropriate and display order.
- Configuration persists until modified; provide `Reset to Default`.
- Date range and comparison period are changed within Reports without modifying the global layout.

### 11.6 PDF Reports

| PDF Type | Contents                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Summary  | Key statistics, progress summaries, selected activities/categories, charts/trends and target achievement. Excludes individual observations. |
| Detailed | All Summary content plus day-wise activity values, completion statuses, session-level details and observations in session order.            |

Both PDF types respect the selected date range and saved report configuration. Data exports do not include chart images; charts are generated and viewed in the app.

---

## 12. Export, Backup, Restore and Import

### 12.1 Export Formats and Periods

- Support CSV, Excel, PDF and JSON export.
- Export period choices: all data, monthly, every two months or custom date range.
- After export, invoke the platform-native share/export sheet.
- Destinations may include Files/file explorer, WhatsApp, email, Google Drive, iCloud Drive and other installed compatible apps.
- CSV/Excel are data exports, not chart-image exports. PDF follows Summary or Detailed report rules. JSON is the complete backup/restoration format.

### 12.2 User-Managed Backup

- No app-owned cloud storage, backend or subscription.
- Backup is optional and disabled until explicitly configured.
- Core app works without backup configuration or internet.
- User selects an external destination/provider such as Google Drive, iCloud Drive or another document provider.
- Backup files are not application-encrypted; clearly disclose this to users.
- Create a new file for every backup; never overwrite an existing backup.
- Use timestamped filenames, for example `Logger_Backup_2026-12-20_09-30-00.json`.
- Retain previous versions; users can delete old backup files in their storage.

### 12.3 Automatic and Manual Backup

- Allow users to enable/disable automatic backup independently of manual backup.
- Frequencies: daily, weekly or monthly; user selects destination and time where OS supports it.
- `Backup Now` is always available when backup is configured.
- Automatic backup may be delayed by iOS/Android background scheduling and provider availability; do not promise exact-time execution.
- Backup failure must never interrupt logging or other app functionality.
- Offline operation remains normal; failed backup attempts can be retried when conditions permit.

### 12.4 Backup Status and Reminders

- Show last successful backup date/time and next scheduled backup when enabled.
- Notify on automatic backup failure and explain the failure where known.
- Provide a reminder when no backup has been created for a configurable period; default 30 days.
- Successful manual or automatic backup resets the reminder period.
- Users can disable backup reminders independently of automatic backup.

### 12.5 Restore

- JSON is the complete app backup/restoration format.
- Restore replaces all existing application data; it is not a merge.
- Before restore, show a mandatory warning, recommend backing up current data and require explicit confirmation.
- Validate the backup completely before replacing local data.
- If the backup is invalid, leave existing data untouched.
- Restore must preserve IDs and supported schema/version metadata.

### 12.6 Import

- Support CSV, Excel and JSON import.
- JSON import is full restore/replace, with the safeguards above; it does not merge.
- CSV/Excel import preview identifies potential matches; user chooses create new, update matching or skip based on IDs.
- Strict acceptance: only Logger-format files satisfying internal ID and schema conditions are accepted. Reject non-Logger files or files missing required IDs.
- No name-based or manual matching.
- CSV/Excel exports must include required IDs in the correct format plus schema/version metadata.
- Preserve IDs exactly. ID match identifies existing records; unmatched valid IDs may be created as new records according to the import workflow.
- Show preview, user confirmation, errors/conflicts and created/updated/skipped/rejected summary.
- No silent overwrite. Invalid imports must not corrupt data.
- Whole-operation import undo is not provided. Users correct or delete imported results manually. Import is excluded from the general undo stack.

---

## 13. Undo, Recently Deleted and Data Deletion

### 13.1 Selective Undo

- Provide selective undo for important eligible operations, up to the last 10 undoable actions.
- Undo history persists across app closure, restart and device reboot.
- When a new eligible action pushes the history beyond 10, discard the oldest.
- Eligible operations include deleting activities/categories/fields, bulk delete, bulk moves, target changes, significant configuration changes where practical, unit changes and field-type changes.
- Undo restores relevant hierarchy, configuration and historical associations.
- Field deletion undo restores the field configuration and its historical association.
- Import and Delete All Data are excluded.
- Exact retention payload and implementation are architecture decisions, not functional PRD decisions.

### 13.2 Recently Deleted

- Individually deleted historical logs can be recovered for 30 days.
- After 30 days, deleted historical logs are permanently removed.
- Recently Deleted is distinct from archive and general undo.

### 13.3 Delete All Data

- Provide a dedicated Settings operation for Delete All Data.
- Operation is immediately permanent and separate from 30-day Recently Deleted recovery.
- Show a strong warning, recommend backup and require explicit confirmation.
- Delete all local application data, including activities, categories, logs, targets, configurations and shortcuts.
- Return the app to its initial empty setup state.
- Do not delete external backup files.

### 13.4 Bulk Operations

- Select all activities, individual activities or an entire category and descendants.
- Bulk delete, bulk copy, bulk move to another category.
- Bulk enable/disable activities for selected dates.
- Bulk change targets.
- Bulk deletion confirmation shows item count and Cancel.
- Eligible bulk operations support undo.

---

## 14. Privacy, Security and Diagnostics

### 14.1 Security Baseline

- Initially rely on platform-level device security: iOS Data Protection/device encryption and Android file-based encryption/platform security.
- Use standard secure storage for any platform credentials/tokens required by integrations.
- Use HTTPS/TLS for network communication where applicable.
- Use provider-authorised cloud access.
- No additional app PIN/password or biometric lock in the initial release; rely on device lock screen.
- No application-level encryption in the initial release; this is a future enhancement.
- Backup files are not app-encrypted; disclose this clearly.

### 14.2 Diagnostics and Telemetry

- Only anonymous crash and performance diagnostics; no usage analytics.
- Diagnostics are disabled by default and require explicit opt-in in Settings.
- Technical metadata may include app version, OS/version, device model, stack traces, startup duration and performance metrics.
- Never collect activity names, logs, observation/comment text, personal data or user identifiers.
- Prevent accidental leakage through breadcrumbs, exception messages and diagnostic payloads.
- Offline reports may be queued and uploaded when connected; diagnostic failure must not affect app operation.
- Firebase Crashlytics is the recommended candidate; Firebase Performance Monitoring is an optional companion. Provider selection and setup remain architecture decisions. Do not use Firebase Authentication, Firestore, Storage or Analytics for core product data.

---

## 15. UX, Accessibility and Localisation

### 15.1 Navigation and First-Run Experience

- Four bottom-navigation sections: Daily Log, Reports, Activities and Settings.
- App opens directly into today's Daily Log; no dashboard.
- First-run walkthrough briefly introduces hierarchy, activity, tracking fields, targets, schedules, Daily Log, reports and optional backup.
- Walkthrough is skippable and can be revisited from Settings.
- No sample/demo data; initial data state is completely empty.
- After onboarding, open Daily Log.

### 15.2 Appearance and Accessibility

- Theme choices: Light, Dark and System Default; System Default is initially selected.
- Save theme preference locally; charts, dialogs and reports support both themes.
- Follow OS accessibility font-size settings and dynamic text scaling; avoid clipping and overlap.
- No in-app text-size control initially.
- Use device regional conventions for date, first day of week, number formatting and 12/24-hour time; no separate in-app regional configuration.

### 15.3 Language

- English is the initial language.
- Structure the product to support additional languages later through centralised localisation.
- Do not hardcode UI strings.

### 15.4 Explicitly Excluded UX Features

- No activity reminders or notifications.
- No home-screen widgets.
- No Recently Viewed section.
- No in-app feedback or rating prompts.
- No Help section; the onboarding walkthrough is the reference introduction.

---

## 16. Storage Management and Operational Behaviour

- Settings → Storage Management shows local app storage usage and breakdown.
- Show available device storage where the OS permits.
- Show cache/temporary storage and provide `Clear Temporary Files`.
- Clearing temporary files must not delete actual logs, configurations or user data.
- Show backup status, destination, last successful backup and next scheduled backup.
- Provide safe maintenance options; never automatically delete historical logs.
- Retain historical logs indefinitely unless the user manually deletes them.
- All core logging, management, reports, imports and exports work offline. Internet is needed only for external cloud destinations or optional diagnostics.

---

## 17. Non-Functional Product Requirements

| ID     | Requirement                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------- |
| NFR-01 | Data integrity: committed entries survive app closure, restart and device reboot.                  |
| NFR-02 | Offline availability: all core workflows remain usable without network access.                     |
| NFR-03 | Cross-platform consistency: shared functional semantics and data meaning on iOS and Android.       |
| NFR-04 | Historical integrity: configuration changes do not silently mutate recorded actual values.         |
| NFR-05 | Safe failure: failed backup, import, export or diagnostics must not corrupt existing local data.   |
| NFR-06 | Recoverability: eligible undo, Recently Deleted and validated restore safeguards.                  |
| NFR-07 | Accessibility: dynamic text scaling, theme support and readable layouts.                           |
| NFR-08 | Localisation readiness: centralised strings and locale-aware formatting.                           |
| NFR-09 | Scalability within device limits: no arbitrary product-level cap on category depth or field count. |
| NFR-10 | Privacy: no collection of user-entered activity/log/observation content for diagnostics.           |

---

## 18. Acceptance Criteria

Platform-specific scheduling guarantees are expressly excluded because operating systems control background execution.

| ID / Area                 | Acceptance Criterion                                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 Hierarchy           | Create nested categories to multiple levels; place both categories and activities under a parent; rename and reorder without changing IDs or historical values. |
| AC-02 Tracking fields     | Create Boolean, Numeric, Text and Time fields on one activity; log any subset, including an empty session.                                                      |
| AC-03 Numeric validation  | Accept negative, zero and positive values up to 3 decimals; reject more than 3 fractional digits without silent rounding.                                       |
| AC-04 Time                | Enter flexible hours/minutes/seconds; verify second-precision storage, aggregation and readable display.                                                        |
| AC-05 Sessions            | Create multiple sessions on one date; edit/delete a session; verify daily aggregate and status recalculation.                                                   |
| AC-06 Boolean aggregation | Verify all Done => daily Done; any Not Done => daily Not Done; no sessions => no log.                                                                           |
| AC-07 Text                | Verify 5,000-character limit, line breaks, separate session order, shortcut suggestion insertion and historical expanded text.                                  |
| AC-08 Units               | Verify compatible unit conversion, incompatible dimension separation, custom-unit independence and preservation of original entries.                            |
| AC-09 Scheduling          | Change recurring schedules and verify historical daily lists remain unchanged; customise a single past/future date.                                             |
| AC-10 Targets             | Verify future-only default, date overrides, historical target lookup, multi-field completion and manual override/revert.                                        |
| AC-11 Daily Log           | Verify today default, date navigation, hierarchy/flat view, expand/collapse persistence, filters, search and auto-save.                                         |
| AC-12 Duplication         | Duplicate daily lists to multiple dates and duplicate activity/category configuration without copying sessions or actual values.                                |
| AC-13 Archive/delete      | Archive and restore hierarchy; verify read-only archived items and preserved history; delete future use without deleting history.                               |
| AC-14 Reports             | Verify Sum/Average/Count rules, unique-day Count, skipped-day average option, Boolean denominator and chart eligibility.                                        |
| AC-15 PDF                 | Verify Summary excludes observations and Detailed includes session details and observations in order.                                                           |
| AC-16 Export              | Generate CSV, Excel, PDF and JSON; verify period selection and platform share sheet.                                                                            |
| AC-17 Backup              | Create multiple timestamped JSON backups without overwriting; verify status, manual backup and optional schedule configuration.                                 |
| AC-18 Restore             | Reject invalid backup without changing existing data; valid restore replaces all local data only after confirmation.                                            |
| AC-19 Import              | Reject non-Logger files/missing IDs; preview ID matches; confirm create/update/skip; report conflicts and counts; avoid silent overwrite.                       |
| AC-20 Undo/recovery       | Undo eligible operations across restart; recover deleted logs within 30 days; permanently expire after 30 days.                                                 |
| AC-21 Delete All          | Require explicit confirmation; delete all local data; leave external backups untouched; return to empty initial state.                                          |
| AC-22 Privacy             | Diagnostics off by default; opt-in required; inspect payloads to ensure no activity names, logs or observation text.                                            |
| AC-23 Offline             | Verify logging, hierarchy, reports, imports and local exports work with network disabled.                                                                       |
| AC-24 Accessibility       | Verify dynamic text sizes and Light/Dark/System themes without clipping or loss of readability.                                                                 |
| AC-25 Storage management  | Clear temporary files without affecting logs, configurations or backup records.                                                                                 |

---

## 19. Glossary and Explicit Exclusions

| Term              | Definition                                                                            |
| ----------------- | ------------------------------------------------------------------------------------- |
| Activity          | A user-defined item that can be scheduled and logged.                                 |
| Category          | A hierarchy node that can contain subcategories and activities.                       |
| Tracking field    | A configured data field on an activity.                                               |
| Session           | A single logging instance for an activity on a date.                                  |
| No log            | No value was recorded; distinct from zero, false or Not Done.                         |
| Daily aggregate   | Date-level aggregate calculated from that date's sessions.                            |
| Target override   | A target applying to a specific date, without silently changing recurring defaults.   |
| Calculated status | Status derived from actual values and configured targets.                             |
| Manual override   | User-selected status stored separately from calculated status.                        |
| Archive           | Reversible removal from future use while retaining history.                           |
| Delete            | Removal from future use while preserving historical records under the defined policy. |
| Backup            | A complete JSON snapshot written to user-selected external storage.                   |
| Restore           | Replacement of all local app data using a validated JSON backup.                      |

### Architecture Boundary & Platform Notes

- **Architecture boundary:** Technology choices (React Native, SQLite library, state management, charting/PDF/spreadsheet libraries, scheduling APIs, database schema) are maintained in `docs/ARCHITECTURE.md` and `docs/DECISIONS.md`.
- **Known platform limitation:** Automatic backup timing is best-effort and subject to iOS/Android background execution and external document-provider availability.

---

## Appendix A — Product Decision Baseline

- One individual per installation; local-first; no app-owned cloud service or cross-device sync.
- iOS-first delivery with Android supported later; cross-platform compatibility is a product constraint.
- Four tracking types: Boolean, Numeric, Text and Time; multiple fields and sessions; optional targets.
- Unlimited category nesting and product-level tracking-field count.
- Future-only default for configuration changes; historical changes require explicit user choice and safe handling.
- Hierarchical Daily Log default; flat view available; inline editing and automatic saving.
- Daily list snapshots preserve historical expected activities.
- Automatic and manual completion status stored separately.
- Global report layout configured once in Settings; report periods selected within Reports.
- CSV, Excel, PDF and JSON export; JSON full restore; strict ID/schema-based CSV/Excel import.
- Optional user-managed backup, manual and automatic, timestamped non-overwriting files; unencrypted backup disclosure.
- Selective undo for up to 10 eligible operations; 30-day recovery for deleted historical logs; immediate confirmed Delete All.
- Platform-level device security; no app lock or app-level encryption initially.
- Anonymous crash/performance diagnostics only, disabled by default; no usage analytics.
- English initially, localisation-ready; Light/Dark/System themes; dynamic text scaling.

## Appendix B — Items Deliberately Deferred to Architecture/Design

- Framework and language selection (resolved in `docs/DECISIONS.md` ADR-001).
- Database engine/library, physical schema, indexing, migration mechanics and backup file internals.
- Repository/service boundaries, state management, navigation implementation and UI component library.
- Exact implementation of persisted undo payloads and recovery metadata.
- Native iOS document-provider/security-scoped access and Android SAF/persisted URI permissions.
- Native background scheduling implementation and platform-specific retry constraints.
- Specific charting, PDF generation, spreadsheet and CSV libraries.
- Diagnostic provider setup and any vendor-specific configuration.
- Build pipeline, app signing, release process, distribution and store publishing.
