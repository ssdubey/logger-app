import type { DailyTargetOverride, Target } from '../../entities';
import type { CalendarDate } from '../../value-objects';

/**
 * Persistence for effective-dated targets and per-date overrides.
 *
 * Overlap checks belong to the use case. This repository only loads and
 * stores the records those checks need.
 */
export interface TargetRepository {
  findTargetById(id: string): Promise<Target | null>;
  listTargetsByField(trackingFieldId: string): Promise<readonly Target[]>;
  findTargetEffectiveOn(trackingFieldId: string, date: CalendarDate): Promise<Target | null>;
  saveTarget(target: Target): Promise<void>;
  findOverride(trackingFieldId: string, logDate: CalendarDate): Promise<DailyTargetOverride | null>;
  listOverridesByField(trackingFieldId: string): Promise<readonly DailyTargetOverride[]>;
  saveOverride(override: DailyTargetOverride): Promise<void>;
}
