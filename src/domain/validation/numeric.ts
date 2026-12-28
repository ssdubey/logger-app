import type { NumericMilli } from '../value-objects';
import { DomainValidationError } from '../errors/domain-validation-error';

const MAX_NUMERIC_VALUE = 9_000_000_000_000;
const MAX_NUMERIC_MILLI = MAX_NUMERIC_VALUE * 1_000;

export function assertNumericMilli(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new DomainValidationError(
      'Numeric milli-value must be a safe integer.',
      'INVALID_NUMERIC_MILLI',
    );
  }

  if (Math.abs(value) > MAX_NUMERIC_MILLI) {
    throw new DomainValidationError(
      'Numeric value exceeds the supported range.',
      'NUMERIC_OUT_OF_RANGE',
    );
  }
}

export function parseNumericMilli(input: string): NumericMilli {
  if (typeof input !== 'string') {
    throw new DomainValidationError(
      'Numeric input must be a string.',
      'INVALID_NUMERIC_INPUT',
    );
  }

  const normalized = input.trim();

  if (normalized.length === 0) {
    throw new DomainValidationError(
      'Numeric input cannot be empty.',
      'EMPTY_NUMERIC_INPUT',
    );
  }

  const match = /^([+-]?)(\d+)(?:\.(\d{1,3}))?$/.exec(normalized);

  if (!match) {
    throw new DomainValidationError(
      'Enter a valid number with no more than three decimal places.',
      'INVALID_NUMERIC_FORMAT',
    );
  }

  const sign = match[1] === '-' ? -1 : 1;
  const integerPart = match[2];
  const fractionalPart = (match[3] ?? '').padEnd(3, '0');

  const integerValue = Number(integerPart);

  if (!Number.isSafeInteger(integerValue)) {
    throw new DomainValidationError(
      'Numeric value exceeds the supported range.',
      'NUMERIC_OUT_OF_RANGE',
    );
  }

  const fractionalValue = Number(fractionalPart);
  const absoluteMilli = integerValue * 1_000 + fractionalValue;

  if (!Number.isSafeInteger(absoluteMilli)) {
    throw new DomainValidationError(
      'Numeric value exceeds the supported range.',
      'NUMERIC_OUT_OF_RANGE',
    );
  }

  const result = sign * absoluteMilli;

// Normalize negative zero to ordinary zero.
const normalizedResult = result === 0 ? 0 : result;

assertNumericMilli(normalizedResult);

return normalizedResult;

  assertNumericMilli(result);

  return result;
}

export function formatNumericMilli(value: NumericMilli): string {
  assertNumericMilli(value);

  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);

  const integerPart = Math.trunc(absoluteValue / 1_000);
  const fractionalPart = absoluteValue % 1_000;

  if (fractionalPart === 0) {
    return `${sign}${integerPart}`;
  }

  const fractionalText = String(fractionalPart)
    .padStart(3, '0')
    .replace(/0+$/, '');

  return `${sign}${integerPart}.${fractionalText}`;
}