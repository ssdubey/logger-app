import { DomainValidationError } from '../errors/domain-validation-error';
import { assertNumericMilli } from '../validation/numeric';
import type { NumericMilli } from '../value-objects';
import type { UnitConversionFactor } from './catalogue';
import { createRational, divideRationals, multiplyRationals, type Rational } from './rational';

/**
 * Exact rational value expressed in milli-units.
 *
 * Unlike `NumericMilli`, this may be fractional. For example,
 * 1/1000 represents 0.001 milli-units.
 *
 * This is an internal arithmetic result and is not a persistence format.
 */
export type RationalMilli = Rational;

function toRationalFactor(factor: UnitConversionFactor): Rational {
  const { numerator, denominator } = factor;

  if (
    !Number.isSafeInteger(numerator) ||
    numerator <= 0 ||
    !Number.isSafeInteger(denominator) ||
    denominator <= 0
  ) {
    throw new DomainValidationError(
      'Conversion factor numerator and denominator must be positive safe integers.',
      'INVALID_CONVERSION_FACTOR',
    );
  }

  return createRational(BigInt(numerator), BigInt(denominator));
}

/**
 * Calculates the exact target value in milli-units.
 *
 *   targetMilli = (sourceMilli × sourceNumerator × targetDenominator)
 *                 / (sourceDenominator × targetNumerator)
 *
 * The result is never rounded and may lie outside the `NumericMilli` range.
 * Unit lookup and dimension compatibility are the caller's responsibility.
 */
export function calculateConvertedMilli(
  sourceMilli: NumericMilli,
  sourceFactor: UnitConversionFactor,
  targetFactor: UnitConversionFactor,
): RationalMilli {
  assertNumericMilli(sourceMilli);

  const source = createRational(BigInt(sourceMilli), 1n);
  const baseMilli = multiplyRationals(source, toRationalFactor(sourceFactor));

  return divideRationals(baseMilli, toRationalFactor(targetFactor));
}
