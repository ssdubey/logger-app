import type { ActivitySchedule, ScheduleDateException } from '../../entities';
import type { CalendarDate } from '../../value-objects';

/**
 * Persistence for effective-dated schedules and their date exceptions.
 *
 * Exceptions belong to a schedule version, so they share this boundary.
 */
export interface ScheduleRepository {
  findScheduleById(id: string): Promise<ActivitySchedule | null>;
  listSchedulesByActivity(activityId: string): Promise<readonly ActivitySchedule[]>;
  findScheduleEffectiveOn(activityId: string, date: CalendarDate): Promise<ActivitySchedule | null>;
  saveSchedule(schedule: ActivitySchedule): Promise<void>;
  listExceptions(scheduleId: string): Promise<readonly ScheduleDateException[]>;
  findException(scheduleId: string, date: CalendarDate): Promise<ScheduleDateException | null>;
  saveException(exception: ScheduleDateException): Promise<void>;
  deleteException(id: string): Promise<void>;
}
