import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorPalette } from './colors';
import { spacing } from './spacing';

export type ThemeMode = 'light' | 'dark';

export interface AppTheme {
  mode: ThemeMode;
  colors: ColorPalette;
  spacing: typeof spacing;
}

/**
 * Resolves the active semantic theme palette from the OS color scheme.
 * Milestone 8 will layer an explicit Light / Dark / System user preference over this.
 */
export function useAppTheme(): AppTheme {
  const colorScheme = useColorScheme();
  const mode: ThemeMode = colorScheme === 'dark' ? 'dark' : 'light';
  return {
    mode,
    colors: mode === 'dark' ? darkColors : lightColors,
    spacing,
  };
}
