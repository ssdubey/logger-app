import { MEASUREMENT_DIMENSIONS, type MeasurementDimension } from './dimensions';

/**
 * Exact rational factor expressing how many base units correspond to
 * one unit of a predefined unit.
 *
 * Example: one kilogram = 1000 grams -> { numerator: 1000, denominator: 1 }.
 *
 * Both values are positive safe integers.
 */
export interface UnitConversionFactor {
  readonly numerator: number;
  readonly denominator: number;
}

interface PredefinedUnitDefinition {
  readonly code: string;
  readonly dimension: MeasurementDimension;
  readonly displayName: string;
  readonly symbol: string;
  readonly conversionFactor: UnitConversionFactor;
}

/**
 * Base units (factor 1/1):
 * - mass: gram
 * - length: metre
 * - volume: millilitre
 */
const unitDefinitions = [
  {
    code: 'mass.milligram',
    dimension: MEASUREMENT_DIMENSIONS.MASS,
    displayName: 'Milligram',
    symbol: 'mg',
    conversionFactor: { numerator: 1, denominator: 1000 },
  },
  {
    code: 'mass.gram',
    dimension: MEASUREMENT_DIMENSIONS.MASS,
    displayName: 'Gram',
    symbol: 'g',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'mass.kilogram',
    dimension: MEASUREMENT_DIMENSIONS.MASS,
    displayName: 'Kilogram',
    symbol: 'kg',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
  {
    code: 'length.millimetre',
    dimension: MEASUREMENT_DIMENSIONS.LENGTH,
    displayName: 'Millimetre',
    symbol: 'mm',
    conversionFactor: { numerator: 1, denominator: 1000 },
  },
  {
    code: 'length.centimetre',
    dimension: MEASUREMENT_DIMENSIONS.LENGTH,
    displayName: 'Centimetre',
    symbol: 'cm',
    conversionFactor: { numerator: 1, denominator: 100 },
  },
  {
    code: 'length.metre',
    dimension: MEASUREMENT_DIMENSIONS.LENGTH,
    displayName: 'Metre',
    symbol: 'm',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'length.kilometre',
    dimension: MEASUREMENT_DIMENSIONS.LENGTH,
    displayName: 'Kilometre',
    symbol: 'km',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
  {
    code: 'volume.millilitre',
    dimension: MEASUREMENT_DIMENSIONS.VOLUME,
    displayName: 'Millilitre',
    symbol: 'mL',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'volume.litre',
    dimension: MEASUREMENT_DIMENSIONS.VOLUME,
    displayName: 'Litre',
    symbol: 'L',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
] as const satisfies readonly PredefinedUnitDefinition[];

/**
 * Stable code of a unit in the predefined unit catalogue.
 */
export type UnitCode = (typeof unitDefinitions)[number]['code'];

export interface PredefinedUnit extends PredefinedUnitDefinition {
  readonly code: UnitCode;
}

for (const unit of unitDefinitions) {
  Object.freeze(unit.conversionFactor);
  Object.freeze(unit);
}

/**
 * Immutable catalogue of all predefined units.
 */
export const UNIT_CATALOGUE: readonly PredefinedUnit[] = Object.freeze(unitDefinitions);
