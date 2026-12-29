import { DomainValidationError } from '../errors/domain-validation-error';
import type { NumericMilli } from '../value-objects';
import { UNIT_CATALOGUE, type PredefinedUnit } from './catalogue';
import { calculateConvertedMilli, type RationalMilli } from './conversion-arithmetic';

const unitsByCode: ReadonlyMap<string, PredefinedUnit> = new Map(
  UNIT_CATALOGUE.map((unit) => [unit.code, unit]),
);

function resolveUnit(code: string, role: 'source' | 'target'): PredefinedUnit {
  const unit = unitsByCode.get(code);

  if (!unit) {
    throw new DomainValidationError(
      `Unknown ${role} predefined unit code "${code}".`,
      'UNKNOWN_UNIT_CODE',
    );
  }

  return unit;
}

/**
 * Converts a numeric value from one predefined unit to another.
 *
 * Returns the exact target value in milli-units as a normalized rational.
 * The result is never rounded and may be fractional or outside the
 * `NumericMilli` range.
 *
 * Numeric validation is performed by `calculateConvertedMilli`.
 */
export function convertPredefinedUnit(
  sourceMilli: NumericMilli,
  sourceUnitCode: string,
  targetUnitCode: string,
): RationalMilli {
  const sourceUnit = resolveUnit(sourceUnitCode, 'source');
  const targetUnit = resolveUnit(targetUnitCode, 'target');

  if (sourceUnit.dimension !== targetUnit.dimension) {
    throw new DomainValidationError(
      `Cannot convert from ${sourceUnit.code} (${sourceUnit.dimension}) to ${targetUnit.code} (${targetUnit.dimension}).`,
      'INCOMPATIBLE_UNIT_DIMENSIONS',
    );
  }

  return calculateConvertedMilli(
    sourceMilli,
    sourceUnit.conversionFactor,
    targetUnit.conversionFactor,
  );
}
