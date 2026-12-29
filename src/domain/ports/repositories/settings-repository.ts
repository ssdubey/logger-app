import type { AppSetting } from '../../entities';

/**
 * Persistence for non-domain application preferences and metadata.
 */
export interface SettingsRepository {
  get(key: string): Promise<AppSetting | null>;
  save(setting: AppSetting): Promise<void>;
  delete(key: string): Promise<void>;
}
