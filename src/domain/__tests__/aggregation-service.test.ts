import {
  aggregatePredefinedUnits,
  greatestCommonDivisor,
  selectDisplayUnit,
  type AggregationResult,
  type AggregationValue,
  type RationalMilli,
} from '../units';

import { DomainValidationError } from '../errors/domain-validation-error';

function expectNormalized(value: RationalMilli, numerator: bigint, denominator: bigint): void {
  expect(value.numerator).toBe(numerator);
  expect(value.denominator).toBe(denominator);
  expect(value.denominator).toBeGreaterThan(0n);
  expect(greatestCommonDivisor(value.numerator, value.denominator)).toBe(1n);
}

function expectAggregated(
  result: AggregationResult,
  expected: {
    dimension: string;
    baseUnitCode: string;
    baseNumerator: bigint;
    baseDenominator: bigint;
    displayUnitCode: string;
    displayNumerator: bigint;
    displayDenominator: bigint;
  },
): void {
  expect(result.kind).toBe('aggregated');

  if (result.kind !== 'aggregated') {
    return;
  }

  expect(result.dimension).toBe(expected.dimension);
  expect(result.baseUnitCode).toBe(expected.baseUnitCode);
  expectNormalized(result.aggregateBaseMilli, expected.baseNumerator, expected.baseDenominator);
  expect(result.displayUnitCode).toBe(expected.displayUnitCode);
  expectNormalized(
    result.aggregateDisplayMilli,
    expected.displayNumerator,
    expected.displayDenominator,
  );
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

describe('selectDisplayUnit', () => {
  it('uses the base unit for a zero aggregate', () => {
    expect(selectDisplayUnit('mass', { numerator: 0n, denominator: 1n })).toBe('mass.gram');
    expect(selectDisplayUnit('length', { numerator: 0n, denominator: 1n })).toBe('length.metre');
    expect(selectDisplayUnit('volume', { numerator: 0n, denominator: 1n })).toBe(
      'volume.millilitre',
    );
  });

  it('uses the smallest unit when the absolute aggregate is below one of every unit', () => {
    // 0.5 mg = 0.5 milli-grams.
    expect(selectDisplayUnit('mass', { numerator: 1n, denominator: 2n })).toBe('mass.milligram');
  });
});

describe('aggregatePredefinedUnits', () => {
  it('aggregates 500 g + 1 kg as 1.5 kg', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 500000, unitCode: 'mass.gram' },
        { valueMilli: 1000, unitCode: 'mass.kilogram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: 1500000n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.kilogram',
        displayNumerator: 1500n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates 250 g + 250 g as 500 g', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 250000, unitCode: 'mass.gram' },
        { valueMilli: 250000, unitCode: 'mass.gram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: 500000n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.gram',
        displayNumerator: 500000n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates 2 km + 500 m as 2.5 km', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 2000, unitCode: 'length.kilometre' },
        { valueMilli: 500000, unitCode: 'length.metre' },
      ]),
      {
        dimension: 'length',
        baseUnitCode: 'length.metre',
        baseNumerator: 2500000n,
        baseDenominator: 1n,
        displayUnitCode: 'length.kilometre',
        displayNumerator: 2500n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates 500 mL + 500 mL as 1 L', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 500000, unitCode: 'volume.millilitre' },
        { valueMilli: 500000, unitCode: 'volume.millilitre' },
      ]),
      {
        dimension: 'volume',
        baseUnitCode: 'volume.millilitre',
        baseNumerator: 1000000n,
        baseDenominator: 1n,
        displayUnitCode: 'volume.litre',
        displayNumerator: 1000n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates more than two compatible units', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 1000, unitCode: 'mass.kilogram' },
        { valueMilli: 500000, unitCode: 'mass.gram' },
        { valueMilli: 250000, unitCode: 'mass.milligram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: 1500250n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.kilogram',
        displayNumerator: 6001n,
        displayDenominator: 4n,
      },
    );
  });

  it('aggregates negative values', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: -500000, unitCode: 'mass.gram' },
        { valueMilli: -1000, unitCode: 'mass.kilogram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: -1500000n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.kilogram',
        displayNumerator: -1500n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates zero values and displays the base unit', () => {
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 0, unitCode: 'mass.kilogram' },
        { valueMilli: 0, unitCode: 'mass.milligram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: 0n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.gram',
        displayNumerator: 0n,
        displayDenominator: 1n,
      },
    );
  });

  it('aggregates a single entry', () => {
    expectAggregated(aggregatePredefinedUnits([{ valueMilli: 1500, unitCode: 'length.metre' }]), {
      dimension: 'length',
      baseUnitCode: 'length.metre',
      baseNumerator: 1500n,
      baseDenominator: 1n,
      displayUnitCode: 'length.metre',
      displayNumerator: 1500n,
      displayDenominator: 1n,
    });
  });

  it('returns an empty result for empty input', () => {
    expect(aggregatePredefinedUnits([])).toEqual({ kind: 'empty' });
  });

  it('preserves large valid values exactly', () => {
    const large = 9_000_000_000_000_000;

    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: large, unitCode: 'mass.kilogram' },
        { valueMilli: large, unitCode: 'mass.kilogram' },
      ]),
      {
        dimension: 'mass',
        baseUnitCode: 'mass.gram',
        baseNumerator: 18000000000000000000n,
        baseDenominator: 1n,
        displayUnitCode: 'mass.kilogram',
        displayNumerator: 18000000000000000n,
        displayDenominator: 1n,
      },
    );
  });

  it('preserves a fractional exact aggregate', () => {
    // 0.001 cm = 1 NumericMilli of centimetres = 1/100 milli-metres.
    expectAggregated(
      aggregatePredefinedUnits([
        { valueMilli: 1, unitCode: 'length.centimetre' },
        { valueMilli: 1, unitCode: 'length.centimetre' },
      ]),
      {
        dimension: 'length',
        baseUnitCode: 'length.metre',
        baseNumerator: 1n,
        baseDenominator: 50n,
        displayUnitCode: 'length.millimetre',
        displayNumerator: 20n,
        displayDenominator: 1n,
      },
    );
  });

  it('rejects mixed dimensions', () => {
    expectError(
      () =>
        aggregatePredefinedUnits([
          { valueMilli: 1000, unitCode: 'mass.kilogram' },
          { valueMilli: 1000, unitCode: 'volume.litre' },
        ]),
      'INCOMPATIBLE_UNIT_DIMENSIONS',
    );
  });

  it('rejects an unknown unit code', () => {
    expectError(
      () => aggregatePredefinedUnits([{ valueMilli: 1000, unitCode: 'mass.tonne' }]),
      'UNKNOWN_UNIT_CODE',
    );
  });

  it('rejects invalid NumericMilli input', () => {
    expectError(
      () => aggregatePredefinedUnits([{ valueMilli: 1.5, unitCode: 'mass.gram' }]),
      'INVALID_NUMERIC_MILLI',
    );
  });

  it('does not mutate the input values', () => {
    const values: AggregationValue[] = [
      { valueMilli: 500000, unitCode: 'mass.gram' },
      { valueMilli: 1000, unitCode: 'mass.kilogram' },
    ];
    const snapshot = values.map((value) => ({ ...value }));

    aggregatePredefinedUnits(values);

    expect(values).toEqual(snapshot);
  });
});
