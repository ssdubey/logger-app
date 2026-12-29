import {
  calculateConvertedMilli,
  UNIT_CATALOGUE,
  type RationalMilli,
  type UnitCode,
  type UnitConversionFactor,
} from '../units';

import { DomainValidationError } from '../errors/domain-validation-error';

function factorOf(code: UnitCode): UnitConversionFactor {
  const unit = UNIT_CATALOGUE.find((candidate) => candidate.code === code);

  if (!unit) {
    throw new Error(`Missing unit ${code}`);
  }

  return unit.conversionFactor;
}

function convert(sourceMilli: number, source: UnitCode, target: UnitCode): RationalMilli {
  return calculateConvertedMilli(sourceMilli, factorOf(source), factorOf(target));
}

function expectRational(value: RationalMilli, numerator: bigint, denominator: bigint): void {
  expect(value.numerator).toBe(numerator);
  expect(value.denominator).toBe(denominator);
}

describe('calculateConvertedMilli', () => {
  it.each<UnitCode>(['mass.milligram', 'mass.gram', 'length.kilometre', 'volume.litre'])(
    'keeps the value unchanged for same-unit conversion of %s',
    (code) => {
      expectRational(convert(12345, code, code), 12345n, 1n);
    },
  );

  it.each<[string, number, UnitCode, UnitCode, bigint, bigint]>([
    ['kilograms to grams', 1000, 'mass.kilogram', 'mass.gram', 1000000n, 1n],
    ['grams to kilograms', 1000, 'mass.gram', 'mass.kilogram', 1n, 1n],
    ['milligrams to grams', 3000, 'mass.milligram', 'mass.gram', 3n, 1n],
    ['milligrams to kilograms', 1000, 'mass.milligram', 'mass.kilogram', 1n, 1000n],
    ['kilometres to metres', 2500, 'length.kilometre', 'length.metre', 2500000n, 1n],
    ['centimetres to metres', 150000, 'length.centimetre', 'length.metre', 1500n, 1n],
    ['centimetres to millimetres', 1000, 'length.centimetre', 'length.millimetre', 10000n, 1n],
    ['litres to millilitres', 1500, 'volume.litre', 'volume.millilitre', 1500000n, 1n],
    ['millilitres to litres', 250000, 'volume.millilitre', 'volume.litre', 250n, 1n],
    ['a fractional milligram result', 2500, 'mass.milligram', 'mass.gram', 5n, 2n],
    ['a fractional centimetre result', 1, 'length.centimetre', 'length.metre', 1n, 100n],
    ['a fractional millilitre result', 1, 'volume.millilitre', 'volume.litre', 1n, 1000n],
    ['a negative integer result', -125, 'mass.kilogram', 'mass.gram', -125000n, 1n],
    ['a negative fractional result', -125, 'mass.gram', 'mass.kilogram', -1n, 8n],
    ['zero', 0, 'mass.milligram', 'mass.kilogram', 0n, 1n],
    ['negative zero', -0, 'volume.litre', 'volume.millilitre', 0n, 1n],
  ])('converts %s', (_label, sourceMilli, source, target, numerator, denominator) => {
    expectRational(convert(sourceMilli, source, target), numerator, denominator);
  });

  describe('large values', () => {
    const maxMilli = 9_000_000_000_000_000;

    it('preserves results beyond the safe integer range', () => {
      expectRational(convert(maxMilli, 'mass.kilogram', 'mass.milligram'), 9n * 10n ** 21n, 1n);
      expectRational(convert(-maxMilli, 'mass.kilogram', 'mass.milligram'), -(9n * 10n ** 21n), 1n);
    });

    it('preserves the last digit of a large fractional result', () => {
      // 8_999_999_999_999_999 / 1_000_000 is already in lowest terms.
      expectRational(
        convert(maxMilli - 1, 'mass.milligram', 'mass.kilogram'),
        8999999999999999n,
        1000000n,
      );
    });

    it('keeps large intermediate products exact', () => {
      const source = { numerator: Number.MAX_SAFE_INTEGER, denominator: 2 };
      const target = { numerator: 4, denominator: Number.MAX_SAFE_INTEGER - 2 };

      // Every numerator factor is odd, so the denominator of 8 cannot be reduced.
      const expectedNumerator = 8999999999999999n * 9007199254740991n * 9007199254740989n;

      expectRational(calculateConvertedMilli(maxMilli - 1, source, target), expectedNumerator, 8n);
    });
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, 9_000_000_000_000_001])(
    'rejects invalid source value %s',
    (value) => {
      expect(() => convert(value, 'mass.gram', 'mass.kilogram')).toThrow(DomainValidationError);
    },
  );

  it.each<UnitConversionFactor>([
    { numerator: 0, denominator: 1 },
    { numerator: 1, denominator: 0 },
    { numerator: -1, denominator: 1 },
    { numerator: 1, denominator: -2 },
    { numerator: 0.5, denominator: 1 },
    { numerator: 1, denominator: Number.NaN },
    { numerator: Number.MAX_SAFE_INTEGER + 1, denominator: 1 },
  ])('rejects invalid conversion factor %#', (invalid) => {
    const valid = factorOf('mass.gram');

    expect(() => calculateConvertedMilli(1000, invalid, valid)).toThrow(DomainValidationError);
    expect(() => calculateConvertedMilli(1000, valid, invalid)).toThrow(DomainValidationError);
  });

  it('does not mutate its inputs and returns an immutable result', () => {
    const source = { numerator: 2, denominator: 4 };
    const target = { numerator: 3, denominator: 9 };

    const result = calculateConvertedMilli(1000, source, target);

    expect(source).toEqual({ numerator: 2, denominator: 4 });
    expect(target).toEqual({ numerator: 3, denominator: 9 });
    expectRational(result, 1500n, 1n);
    expect(Object.isFrozen(result)).toBe(true);
  });
});
