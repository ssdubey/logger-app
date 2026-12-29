import { convertPredefinedUnit, greatestCommonDivisor, type RationalMilli } from '../units';

import { DomainValidationError } from '../errors/domain-validation-error';

function expectNormalized(value: RationalMilli, numerator: bigint, denominator: bigint): void {
  expect(value.numerator).toBe(numerator);
  expect(value.denominator).toBe(denominator);
  expect(value.denominator).toBeGreaterThan(0n);
  expect(greatestCommonDivisor(value.numerator, value.denominator)).toBe(1n);
}

function expectError(action: () => unknown, code: string): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainValidationError);

    if (error instanceof DomainValidationError) {
      expect(error.code).toBe(code);
    }

    return;
  }

  throw new Error(`Expected DomainValidationError with code ${code}.`);
}

describe('convertPredefinedUnit', () => {
  describe('valid conversions', () => {
    it.each<[string, number, string, string, bigint, bigint]>([
      ['1 kg to grams', 1000, 'mass.kilogram', 'mass.gram', 1000000n, 1n],
      ['500 g to kilograms', 500000, 'mass.gram', 'mass.kilogram', 500n, 1n],
      ['1 mg to grams', 1000, 'mass.milligram', 'mass.gram', 1n, 1n],
      ['1 km to metres', 1000, 'length.kilometre', 'length.metre', 1000000n, 1n],
      ['1 cm to metres', 1000, 'length.centimetre', 'length.metre', 10n, 1n],
      ['1 litre to millilitres', 1000, 'volume.litre', 'volume.millilitre', 1000000n, 1n],
      ['500 ml to litres', 500000, 'volume.millilitre', 'volume.litre', 500n, 1n],
      ['a negative value', -1250, 'mass.kilogram', 'mass.gram', -1250000n, 1n],
      ['zero', 0, 'length.kilometre', 'length.millimetre', 0n, 1n],
      ['a fractional milli-unit result', 1, 'mass.milligram', 'mass.kilogram', 1n, 1000000n],
      [
        'the largest valid NumericMilli value',
        9_000_000_000_000_000,
        'mass.kilogram',
        'mass.gram',
        9000000000000000000n,
        1n,
      ],
    ])('converts %s', (_label, sourceMilli, source, target, numerator, denominator) => {
      expectNormalized(convertPredefinedUnit(sourceMilli, source, target), numerator, denominator);
    });

    it.each(['mass.gram', 'length.metre', 'volume.litre'])(
      'returns the original value when converting %s to itself',
      (code) => {
        expectNormalized(convertPredefinedUnit(1500, code, code), 1500n, 1n);
      },
    );
  });

  describe('invalid conversions', () => {
    it('rejects mass to volume', () => {
      expectError(
        () => convertPredefinedUnit(1000, 'mass.kilogram', 'volume.litre'),
        'INCOMPATIBLE_UNIT_DIMENSIONS',
      );
    });

    it('rejects length to mass', () => {
      expectError(
        () => convertPredefinedUnit(1000, 'length.metre', 'mass.gram'),
        'INCOMPATIBLE_UNIT_DIMENSIONS',
      );
    });

    it('rejects an unknown source unit code', () => {
      expectError(
        () => convertPredefinedUnit(1000, 'mass.tonne', 'mass.gram'),
        'UNKNOWN_UNIT_CODE',
      );
    });

    it('rejects an unknown target unit code', () => {
      expectError(() => convertPredefinedUnit(1000, 'mass.gram', 'kg'), 'UNKNOWN_UNIT_CODE');
    });

    it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects invalid NumericMilli input %s',
      (value) => {
        expectError(
          () => convertPredefinedUnit(value, 'mass.gram', 'mass.kilogram'),
          'INVALID_NUMERIC_MILLI',
        );
      },
    );

    it('rejects a NumericMilli value outside the supported range', () => {
      expectError(
        () => convertPredefinedUnit(9_000_000_000_000_001, 'mass.gram', 'mass.kilogram'),
        'NUMERIC_OUT_OF_RANGE',
      );
    });
  });
});
