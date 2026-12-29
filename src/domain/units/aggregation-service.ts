import { DomainValidationError } from '../errors/domain-validation-error';
import type { NumericMilli } from '../value-objects';
import { UNIT_CATALOGUE, type PredefinedUnit, type UnitCode } from './catalogue';
import type { RationalMilli } from './conversion-arithmetic';
import { convertPredefinedUnit } from './conversion-service';
import type { MeasurementDimension } from './dimensions';
import { convertBaseMilliToUnit, selectDisplayUnit } from './display-unit-selection';
import { addRationals, createRational } from './rational';

export interface AggregationValue {
  readonly valueMilli: NumericMilli;
  readonly unitCode: string;
}

export interface EmptyAggregationResult {
  readonly kind: 'empty';
}

export interface AggregatedUnitResult {
  readonly kind: 'aggregated';
  readonly dimension: MeasurementDimension;
  readonly baseUnitCode: UnitCode;
  readonly aggregateBaseMilli: RationalMilli;
  readonly displayUnitCode: UnitCode;
  readonly aggregateDisplayMilli: RationalMilli;
}

export type AggregationResult = EmptyAggregationResult | AggregatedUnitResult;

const unitsByCode: ReadonlyMap<string, PredefinedUnit> = new Map(
  UNIT_CATALOGUE.map((unit) => [unit.code, unit]),
);

function resolveUnit(code: string): PredefinedUnit {
  const unit = unitsByCode.get(code);

  if (!unit) {
    throw new DomainValidationError(`Unknown predefined unit code "${code}".`, 'UNKNOWN_UNIT_CODE');
  }

  return unit;
}

function baseUnitFor(dimension: MeasurementDimension): PredefinedUnit {
  const baseUnit = UNIT_CATALOGUE.find(
    (unit) =>
      unit.dimension === dimension &&
      unit.conversionFactor.numerator === unit.conversionFactor.denominator,
  );

  if (!baseUnit) {
    throw new DomainValidationError(
      `No base unit is defined for dimension "${dimension}".`,
      'MISSING_DIMENSION_UNITS',
    );
  }

  return baseUnit;
}

/**
 * Aggregates predefined-unit values of one measurement dimension.
 *
 * Each value is converted to the dimension's base unit with
 * `convertPredefinedUnit`, then summed with `addRationals`. The display unit
 * is chosen by `selectDisplayUnit`. No intermediate or final value is rounded.
 *
 * An empty input returns `{ kind: 'empty' }` and does not invent a unit.
 */
export function aggregatePredefinedUnits(values: readonly AggregationValue[]): AggregationResult {
  if (values.length === 0) {
    return Object.freeze({ kind: 'empty' });
  }

  const firstValue = values[0];

  if (!firstValue) {
    return Object.freeze({ kind: 'empty' });
  }

  const firstUnit = resolveUnit(firstValue.unitCode);
  const dimension = firstUnit.dimension;
  const baseUnit = baseUnitFor(dimension);
  let aggregateBaseMilli = createRational(0n, 1n);

  for (const value of values) {
    const unit = resolveUnit(value.unitCode);

    if (unit.dimension !== dimension) {
      throw new DomainValidationError(
        `Cannot aggregate ${unit.code} (${unit.dimension}) with ${firstUnit.code} (${dimension}).`,
        'INCOMPATIBLE_UNIT_DIMENSIONS',
      );
    }

    const valueInBase = convertPredefinedUnit(value.valueMilli, unit.code, baseUnit.code);
    aggregateBaseMilli = addRationals(aggregateBaseMilli, valueInBase);
  }

  const displayUnitCode = selectDisplayUnit(dimension, aggregateBaseMilli);
  const displayUnit = resolveUnit(displayUnitCode);
  const aggregateDisplayMilli = convertBaseMilliToUnit(aggregateBaseMilli, displayUnit);

  return Object.freeze({
    kind: 'aggregated',
    dimension,
    baseUnitCode: baseUnit.code,
    aggregateBaseMilli,
    displayUnitCode,
    aggregateDisplayMilli,
  });
}
