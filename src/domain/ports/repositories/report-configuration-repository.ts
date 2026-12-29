import type { ReportConfiguration } from '../../entities';

/**
 * Persistence for the single global report layout configuration.
 *
 * The record is updated in place and has an update timestamp only.
 */
export interface ReportConfigurationRepository {
  get(): Promise<ReportConfiguration | null>;
  save(configuration: ReportConfiguration): Promise<void>;
}
