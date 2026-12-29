/**
 * Temporary development-only helper for verifying BigInt rational arithmetic
 * in the Hermes runtime from the React Native DevTools console.
 *
 * Remove this file and its import in `src/app/_layout.tsx` after verification.
 */
import { calculateConvertedMilli } from '@/domain/units/conversion-arithmetic';
import { createRational, type Rational } from '@/domain/units/rational';

type CheckStatus = 'PASS' | 'FAIL';

interface SmokeCheckResult {
  readonly status: CheckStatus;
  readonly numerator: string | null;
  readonly denominator: string | null;
  readonly error: string | null;
}

export interface BigIntSmokeTestResult {
  readonly checkA: SmokeCheckResult;
  readonly checkB: SmokeCheckResult;
  readonly checkC: SmokeCheckResult;
  readonly overall: CheckStatus;
}

declare global {
  // Assigned only when `__DEV__` is true.
  var runBigIntSmokeTest: (() => BigIntSmokeTestResult) | undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function runCheck(
  execute: () => Rational,
  expectedNumerator: bigint,
  expectedDenominator: bigint,
): SmokeCheckResult {
  try {
    const actual = execute();
    const numerator = actual.numerator.toString();
    const denominator = actual.denominator.toString();
    const passed =
      actual.numerator === expectedNumerator && actual.denominator === expectedDenominator;

    return {
      status: passed ? 'PASS' : 'FAIL',
      numerator,
      denominator,
      error: null,
    };
  } catch (error) {
    return {
      status: 'FAIL',
      numerator: null,
      denominator: null,
      error: errorMessage(error),
    };
  }
}

/**
 * Runs the three Hermes BigInt checks and returns a plain, JSON-safe object.
 */
export function runBigIntSmokeTest(): BigIntSmokeTestResult {
  const checkA = runCheck(() => createRational(1n, 3n), 1n, 3n);
  const checkB = runCheck(
    () =>
      calculateConvertedMilli(
        1000,
        { numerator: 1, denominator: 1000 },
        { numerator: 1, denominator: 1 },
      ),
    1n,
    1n,
  );
  const checkC = runCheck(
    () =>
      calculateConvertedMilli(
        1,
        { numerator: 1, denominator: 100 },
        { numerator: 1, denominator: 1 },
      ),
    1n,
    100n,
  );

  const overall: CheckStatus =
    checkA.status === 'PASS' && checkB.status === 'PASS' && checkC.status === 'PASS'
      ? 'PASS'
      : 'FAIL';

  return { checkA, checkB, checkC, overall };
}

if (__DEV__) {
  globalThis.runBigIntSmokeTest = runBigIntSmokeTest;
}
