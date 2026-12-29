import {
  addRationals,
  createRational,
  divideRationals,
  greatestCommonDivisor,
  multiplyRationals,
  type Rational,
} from '../units';

import { DomainValidationError } from '../errors/domain-validation-error';

function expectRational(value: Rational, numerator: bigint, denominator: bigint): void {
  expect(value.numerator).toBe(numerator);
  expect(value.denominator).toBe(denominator);
}

describe('greatestCommonDivisor', () => {
  it.each([
    [12n, 18n, 6n],
    [18n, 12n, 6n],
    [7n, 13n, 1n],
    [-12n, 18n, 6n],
    [12n, -18n, 6n],
    [0n, 5n, 5n],
    [5n, 0n, 5n],
    [0n, 0n, 0n],
    [10n ** 30n * 6n, 10n ** 30n * 4n, 10n ** 30n * 2n],
  ])('computes gcd(%s, %s) as %s', (a, b, expected) => {
    expect(greatestCommonDivisor(a, b)).toBe(expected);
  });
});

describe('createRational', () => {
  it('keeps a positive fraction that is already reduced', () => {
    expectRational(createRational(3n, 7n), 3n, 7n);
  });

  it('keeps a negative numerator', () => {
    expectRational(createRational(-3n, 7n), -3n, 7n);
  });

  it.each([1n, 5n, -5n])('normalizes zero over %s to 0/1', (denominator) => {
    expectRational(createRational(0n, denominator), 0n, 1n);
  });

  it.each([
    [6n, 8n, 3n, 4n],
    [10n, 5n, 2n, 1n],
    [-12n, 18n, -2n, 3n],
    [1000n, 1000000n, 1n, 1000n],
  ])('reduces %s/%s to %s/%s', (numerator, denominator, expectedNumerator, expectedDenominator) => {
    expectRational(createRational(numerator, denominator), expectedNumerator, expectedDenominator);
  });

  it('moves a negative denominator sign to the numerator', () => {
    expectRational(createRational(3n, -6n), -1n, 2n);
  });

  it('normalizes two negative signs to a positive fraction', () => {
    expectRational(createRational(-3n, -6n), 1n, 2n);
  });

  it.each([1n, 0n, -1n])('rejects a zero denominator with numerator %s', (numerator) => {
    expect(() => createRational(numerator, 0n)).toThrow(DomainValidationError);
  });

  it('rejects non-bigint inputs', () => {
    expect(() => createRational(1 as unknown as bigint, 2n)).toThrow(DomainValidationError);
  });

  it('preserves values beyond the safe integer range', () => {
    const numerator = 2n ** 80n + 1n;
    const denominator = 2n ** 80n;

    expectRational(createRational(numerator, denominator), numerator, denominator);
  });

  it('returns an immutable value', () => {
    expect(Object.isFrozen(createRational(1n, 2n))).toBe(true);
  });
});

describe('multiplyRationals', () => {
  it('multiplies two fractions', () => {
    expectRational(multiplyRationals(createRational(2n, 3n), createRational(5n, 7n)), 10n, 21n);
  });

  it('reduces products with common factors', () => {
    expectRational(multiplyRationals(createRational(4n, 9n), createRational(3n, 8n)), 1n, 6n);
  });

  it('handles negative operands', () => {
    expectRational(multiplyRationals(createRational(-2n, 3n), createRational(3n, 4n)), -1n, 2n);
    expectRational(multiplyRationals(createRational(-2n, 3n), createRational(-3n, 4n)), 1n, 2n);
  });

  it('returns 0/1 when multiplying by zero', () => {
    expectRational(multiplyRationals(createRational(5n, 7n), createRational(0n, 1n)), 0n, 1n);
  });

  it('rejects an operand with a zero denominator', () => {
    const invalid = { numerator: 1n, denominator: 0n };

    expect(() => multiplyRationals(invalid, createRational(1n, 2n))).toThrow(DomainValidationError);
  });

  it('does not mutate its operands', () => {
    const left = { numerator: 2n, denominator: 4n };
    const right = { numerator: 3n, denominator: 5n };

    multiplyRationals(left, right);

    expectRational(left, 2n, 4n);
    expectRational(right, 3n, 5n);
  });
});

describe('divideRationals', () => {
  it('divides two fractions', () => {
    expectRational(divideRationals(createRational(2n, 3n), createRational(5n, 7n)), 14n, 15n);
  });

  it('reduces quotients with common factors', () => {
    expectRational(divideRationals(createRational(3n, 4n), createRational(9n, 8n)), 2n, 3n);
  });

  it('handles a negative divisor', () => {
    expectRational(divideRationals(createRational(1n, 2n), createRational(-3n, 4n)), -2n, 3n);
  });

  it('returns 0/1 when dividing zero', () => {
    expectRational(divideRationals(createRational(0n, 1n), createRational(-5n, 7n)), 0n, 1n);
  });

  it('rejects division by zero', () => {
    expect(() => divideRationals(createRational(1n, 2n), createRational(0n, 1n))).toThrow(
      DomainValidationError,
    );
  });

  it('rejects an operand with a zero denominator', () => {
    const invalid = { numerator: 1n, denominator: 0n };

    expect(() => divideRationals(createRational(1n, 2n), invalid)).toThrow(DomainValidationError);
  });
});

describe('addRationals', () => {
  it('adds fractions with the same denominator', () => {
    expectRational(addRationals(createRational(1n, 5n), createRational(2n, 5n)), 3n, 5n);
  });

  it('adds fractions with different denominators', () => {
    expectRational(addRationals(createRational(1n, 2n), createRational(1n, 3n)), 5n, 6n);
  });

  it('normalizes results that share a common factor', () => {
    expectRational(addRationals(createRational(1n, 6n), createRational(1n, 3n)), 1n, 2n);
  });

  it('returns the other operand when adding zero', () => {
    expectRational(addRationals(createRational(0n, 1n), createRational(-4n, 7n)), -4n, 7n);
    expectRational(addRationals(createRational(4n, 7n), createRational(0n, 9n)), 4n, 7n);
  });

  it('adds positive and negative operands', () => {
    expectRational(addRationals(createRational(3n, 4n), createRational(-1n, 4n)), 1n, 2n);
    expectRational(addRationals(createRational(-3n, 4n), createRational(-1n, 4n)), -1n, 1n);
  });

  it('cancels to 0/1', () => {
    expectRational(addRationals(createRational(2n, 3n), createRational(-4n, 6n)), 0n, 1n);
  });

  it('adds large BigInt values exactly', () => {
    const large = 2n ** 80n;

    expectRational(
      addRationals(createRational(large, large + 1n), createRational(1n, large)),
      large * large + large + 1n,
      large * (large + 1n),
    );
  });

  it('normalizes negative denominators accepted by the Rational API', () => {
    expectRational(
      addRationals({ numerator: 1n, denominator: -2n }, { numerator: 1n, denominator: 2n }),
      0n,
      1n,
    );
    expectRational(
      addRationals({ numerator: -1n, denominator: -4n }, createRational(1n, 4n)),
      1n,
      2n,
    );
  });

  it('rejects an operand with a zero denominator', () => {
    expect(() => addRationals({ numerator: 1n, denominator: 0n }, createRational(1n, 2n))).toThrow(
      DomainValidationError,
    );
  });

  it('does not mutate its operands and returns an immutable result', () => {
    const left = { numerator: 1n, denominator: 2n };
    const right = { numerator: 1n, denominator: 3n };

    const result = addRationals(left, right);

    expectRational(left, 1n, 2n);
    expectRational(right, 1n, 3n);
    expect(Object.isFrozen(result)).toBe(true);
  });
});
