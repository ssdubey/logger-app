export interface ColorPalette {
  background: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  tint: string;
  tabInactive: string;
  error: string;
}

export const lightColors: ColorPalette = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  textPrimary: '#111318',
  textSecondary: '#4B5563',
  border: '#E2E6EC',
  tint: '#1D4ED8',
  tabInactive: '#6B7280',
  error: '#B91C1C',
};

export const darkColors: ColorPalette = {
  background: '#111318',
  surface: '#1A1D24',
  textPrimary: '#F3F4F6',
  textSecondary: '#A1A7B3',
  border: '#2B303B',
  tint: '#60A5FA',
  tabInactive: '#8A93A3',
  error: '#F87171',
};
