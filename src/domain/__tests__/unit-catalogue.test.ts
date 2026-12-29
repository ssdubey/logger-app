import { MEASUREMENT_DIMENSIONS, UNIT_CATALOGUE, type PredefinedUnit } from '../units';

const expectedUnits: readonly PredefinedUnit[] = [
  {
    code: 'mass.milligram',
    dimension: 'mass',
    displayName: 'Milligram',
    symbol: 'mg',
    conversionFactor: { numerator: 1, denominator: 1000 },
  },
  {
    code: 'mass.gram',
    dimension: 'mass',
    displayName: 'Gram',
    symbol: 'g',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'mass.kilogram',
    dimension: 'mass',
    displayName: 'Kilogram',
    symbol: 'kg',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
  {
    code: 'length.millimetre',
    dimension: 'length',
    displayName: 'Millimetre',
    symbol: 'mm',
    conversionFactor: { numerator: 1, denominator: 1000 },
  },
  {
    code: 'length.centimetre',
    dimension: 'length',
    displayName: 'Centimetre',
    symbol: 'cm',
    conversionFactor: { numerator: 1, denominator: 100 },
  },
  {
    code: 'length.metre',
    dimension: 'length',
    displayName: 'Metre',
    symbol: 'm',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'length.kilometre',
    dimension: 'length',
    displayName: 'Kilometre',
    symbol: 'km',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
  {
    code: 'volume.millilitre',
    dimension: 'volume',
    displayName: 'Millilitre',
    symbol: 'mL',
    conversionFactor: { numerator: 1, denominator: 1 },
  },
  {
    code: 'volume.litre',
    dimension: 'volume',
    displayName: 'Litre',
    symbol: 'L',
    conversionFactor: { numerator: 1000, denominator: 1 },
  },
];

describe('MEASUREMENT_DIMENSIONS', () => {
  it('defines the mass, length and volume dimensions', () => {
    expect(Object.values(MEASUREMENT_DIMENSIONS)).toEqual(['mass', 'length', 'volume']);
  });

  it('cannot be modified at runtime', () => {
    expect(Object.isFrozen(MEASUREMENT_DIMENSIONS)).toBe(true);
    expect(Reflect.set(MEASUREMENT_DIMENSIONS, 'MASS', 'changed')).toBe(false);
    expect(MEASUREMENT_DIMENSIONS.MASS).toBe('mass');
  });
});

describe('UNIT_CATALOGUE', () => {
  const units = [...UNIT_CATALOGUE];

  it('contains exactly the nine expected unit codes', () => {
    expect(units.map((unit) => unit.code)).toEqual(expectedUnits.map((unit) => unit.code));
  });

  it.each(expectedUnits)('defines $code correctly', (expected) => {
    const unit = units.find(({ code }) => code === expected.code);

    expect(unit).toEqual(expected);
  });

  it('uses unique unit codes', () => {
    const codes = units.map((unit) => unit.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it.each(units)('uses positive safe integers for the $code conversion factor', (unit) => {
    const { numerator, denominator } = unit.conversionFactor;

    expect(Number.isSafeInteger(numerator)).toBe(true);
    expect(numerator).toBeGreaterThan(0);
    expect(Number.isSafeInteger(denominator)).toBe(true);
    expect(denominator).toBeGreaterThan(0);
  });

  it.each(units)('uses a non-zero denominator for $code', (unit) => {
    expect(unit.conversionFactor.denominator).not.toBe(0);
  });

  it.each([
    ['mass', 'mass.gram'],
    ['length', 'length.metre'],
    ['volume', 'volume.millilitre'],
  ])('has exactly one base unit for %s', (dimension, baseCode) => {
    const baseUnits = units.filter(
      (unit) =>
        unit.dimension === dimension &&
        unit.conversionFactor.numerator === unit.conversionFactor.denominator,
    );

    expect(baseUnits).toHaveLength(1);
    expect(baseUnits[0]?.code).toBe(baseCode);
    expect(baseUnits[0]?.conversionFactor).toEqual({ numerator: 1, denominator: 1 });
  });

  it('cannot be modified at runtime', () => {
    expect(Object.isFrozen(UNIT_CATALOGUE)).toBe(true);
    expect(Reflect.set(UNIT_CATALOGUE, 0, null)).toBe(false);
    expect(Reflect.set(UNIT_CATALOGUE, UNIT_CATALOGUE.length, null)).toBe(false);
    expect(Reflect.deleteProperty(UNIT_CATALOGUE, 0)).toBe(false);
    expect(UNIT_CATALOGUE).toEqual(expectedUnits);
  });

  it.each(units)('prevents runtime modification of $code', (unit) => {
    expect(Object.isFrozen(unit)).toBe(true);
    expect(Object.isFrozen(unit.conversionFactor)).toBe(true);
    expect(Reflect.set(unit, 'code', 'changed')).toBe(false);
    expect(Reflect.set(unit.conversionFactor, 'numerator', 0)).toBe(false);
    expect(Reflect.set(unit.conversionFactor, 'denominator', 0)).toBe(false);
    expect(unit).toEqual(expectedUnits.find(({ code }) => code === unit.code));
  });
});
