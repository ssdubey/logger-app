import { DomainValidationError } from '../errors/domain-validation-error';

/**
 * Exact rational value used for internal domain arithmetic.
 *
 * Values created by `createRational` are normalized:
 * - The denominator is always positive.
 * - The fraction is reduced to its lowest terms.
 * - Zero is represented as 0/1.
 *
 * This is not a persistence format.
 */
export interface Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

function assertBigInt(value: bigint): void {
  if (typeof value !== 'bigint') {
    throw new DomainValidationError(
      'Rational arithmetic requires bigint values.',
      'INVALID_BIGINT',
    );
  }
}

/**
 * Greatest common divisor of two integers, computed with the Euclidean
 * algorithm. The result is always non-negative; gcd(0, 0) is 0.
 */
export function greatestCommonDivisor(a: bigint, b: bigint): bigint {
  assertBigInt(a);
  assertBigInt(b);

  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;

  while (y !== 0n) {
    [x, y] = [y, x % y];
  }

  return x;
}

/**
 * Creates a normalized, immutable rational value.
 */
export function createRational(numerator: bigint, denominator: bigint): Rational {
  assertBigInt(numerator);
  assertBigInt(denominator);

  if (denominator === 0n) {
    throw new DomainValidationError('Rational denominator cannot be zero.', 'ZERO_DENOMINATOR');
  }

  const sign = denominator < 0n ? -1n : 1n;
  const divisor = greatestCommonDivisor(numerator, denominator);

  return Object.freeze({
    numerator: (sign * numerator) / divisor,
    denominator: (sign * denominator) / divisor,
  });
}

function assertRational(value: Rational): void {
  assertBigInt(value.numerator);
  assertBigInt(value.denominator);

  if (value.denominator === 0n) {
    throw new DomainValidationError('Rational denominator cannot be zero.', 'ZERO_DENOMINATOR');
  }
}

/**
 * Adds two rational values exactly: (a/b) + (c/d) = (a×d + c×b)/(b×d).
 *
 * The result is normalized by `createRational`.
 */
export function addRationals(left: Rational, right: Rational): Rational {
  assertRational(left);
  assertRational(right);

  return createRational(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

/**
 * Multiplies two rational values exactly: (a/b) × (c/d) = (a×c)/(b×d).
 */
export function multiplyRationals(left: Rational, right: Rational): Rational {
  assertRational(left);
  assertRational(right);

  return createRational(left.numerator * right.numerator, left.denominator * right.denominator);
}

/**
 * Divides two rational values exactly: (a/b) ÷ (c/d) = (a×d)/(b×c).
 */
export function divideRationals(dividend: Rational, divisor: Rational): Rational {
  assertRational(dividend);
  assertRational(divisor);

  if (divisor.numerator === 0n) {
    throw new DomainValidationError('Cannot divide by a zero rational value.', 'DIVISION_BY_ZERO');
  }

  return createRational(
    dividend.numerator * divisor.denominator,
    dividend.denominator * divisor.numerator,
  );
}
