import type { ReportConfiguration } from '../../entities';

/**
 * Persistence for the report layout configuration.
 *
 * The approved schema currently stores one configuration record shape
 * without a created-at column. Adapters must map that storage shape onto
 * the domain entity without leaking database rows.
 */
export interface ReportConfigurationRepository {
  get(): Promise<ReportConfiguration | null>;
  save(configuration: ReportConfiguration): Promise<void>;
}
