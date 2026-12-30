import type {
  ActivityRepository,
  CategoryRepository,
  DailyLogRepository,
  ReportConfigurationRepository,
  ScheduleRepository,
  SessionRepository,
  SettingsRepository,
  ShortcutRepository,
  TargetRepository,
  TrackingFieldRepository,
  UndoRepository,
} from '../../../domain/ports';

/**
 * Repository collection available to an application operation.
 *
 * These are the domain contracts. A transaction supplies instances bound to
 * its own database connection.
 */
export interface Repositories {
  readonly categories: CategoryRepository;
  readonly activities: ActivityRepository;
  readonly trackingFields: TrackingFieldRepository;
  readonly schedules: ScheduleRepository;
  readonly dailyLogs: DailyLogRepository;
  readonly sessions: SessionRepository;
  readonly targets: TargetRepository;
  readonly shortcuts: ShortcutRepository;
  readonly reportConfiguration: ReportConfigurationRepository;
  readonly undo: UndoRepository;
  readonly settings: SettingsRepository;
}
