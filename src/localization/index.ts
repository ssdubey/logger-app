import { en, type AppStrings } from './en';

/**
 * Centralised localisation access point.
 * English is the initial baseline (PRD §15.3). Future locales can be registered
 * here and selected based on device locale without changing UI components.
 */
export const strings: AppStrings = en;

export type { AppStrings };
