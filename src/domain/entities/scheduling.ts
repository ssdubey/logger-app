import type { CalendarDate, UtcTimestamp } from '../value-objects';
import type { Weekday } from '../enums';

export interface ActivitySchedule {
  id: string;
  activityId: string;
  weekdays: Weekday[];
  effectiveFrom: CalendarDate;
  effectiveTo: CalendarDate | null;
  isActive: boolean;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

export interface ScheduleDateException {
  id: string;
  scheduleId: string;
  exceptionDate: CalendarDate;
  isScheduled: boolean;
}
