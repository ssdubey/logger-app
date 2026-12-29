import { DomainValidationError } from '../errors/domain-validation-error';
import { UNIT_CATALOGUE, type PredefinedUnit, type UnitCode } from './catalogue';
import type { RationalMilli } from './conversion-arithmetic';
import type { MeasurementDimension } from './dimensions';
import { createRational, divideRationals } from './rational';

/**
 * One whole unit expressed in milli-units.
 */
const ONE_UNIT_MILLI = 1000n;

function compareUnitSize(left: PredefinedUnit, right: PredefinedUnit): bigint {
  return (
    BigInt(left.conversionFactor.numerator) * BigInt(right.conversionFactor.denominator) -
    BigInt(right.conversionFactor.numerator) * BigInt(left.conversionFactor.denominator)
  );
}

function absoluteValueAtLeastOneUnit(valueInUnit: RationalMilli): boolean {
  const absoluteNumerator =
    valueInUnit.numerator < 0n ? -valueInUnit.numerator : valueInUnit.numerator;

  return absoluteNumerator >= ONE_UNIT_MILLI * valueInUnit.denominator;
}

/**
 * Converts a base-unit milli-value into another unit of the same dimension.
 *
 * The base unit factor is 1/1, so the display value is the base value divided
 * by the display unit's conversion factor.
 */
export function convertBaseMilliToUnit(
  aggregateBaseMilli: RationalMilli,
  unit: PredefinedUnit,
): RationalMilli {
  const { numerator, denominator } = unit.conversionFactor;

  return divideRationals(
    aggregateBaseMilli,
    createRational(BigInt(numerator), BigInt(denominator)),
  );
}

/**
 * Selects a readable display unit for an aggregate expressed in the
 * dimension's base unit.
 *
 * Policy:
 * 1. Consider only catalogue units of the given dimension.
 * 2. Prefer the largest unit whose absolute aggregate is at least one whole unit.
 * 3. If the aggregate is zero, use the dimension's base unit.
 * 4. If the absolute aggregate is smaller than one of every unit, use the
 *    smallest unit in the dimension.
 *
 * The returned aggregate is not rounded. Unit size is compared with the
 * catalogue conversion factors, not with a separate conversion table.
 */
export function selectDisplayUnit(
  dimension: MeasurementDimension,
  aggregateBaseMilli: RationalMilli,
): UnitCode {
  const units = UNIT_CATALOGUE.filter((unit) => unit.dimension === dimension).sort((left, right) =>
    compareUnitSize(left, right) < 0n ? -1 : compareUnitSize(left, right) > 0n ? 1 : 0,
  );

  const smallest = units[0];
  const baseUnit = units.find(
    (unit) => unit.conversionFactor.numerator === unit.conversionFactor.denominator,
  );

  if (!smallest || !baseUnit) {
    throw new DomainValidationError(
      `No predefined units are available for dimension "${dimension}".`,
      'MISSING_DIMENSION_UNITS',
    );
  }

  if (aggregateBaseMilli.numerator === 0n) {
    return baseUnit.code;
  }

  let selected = smallest;

  for (const unit of units) {
    const valueInUnit = convertBaseMilliToUnit(aggregateBaseMilli, unit);

    if (absoluteValueAtLeastOneUnit(valueInUnit)) {
      selected = unit;
    }
  }

  return selected.code;
}
