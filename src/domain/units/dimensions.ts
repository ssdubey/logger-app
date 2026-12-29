/**
 * Stable identifiers for the measurement dimensions of predefined units.
 */
export const MEASUREMENT_DIMENSIONS = Object.freeze({
  MASS: 'mass',
  LENGTH: 'length',
  VOLUME: 'volume',
} as const);

export type MeasurementDimension =
  (typeof MEASUREMENT_DIMENSIONS)[keyof typeof MEASUREMENT_DIMENSIONS];
