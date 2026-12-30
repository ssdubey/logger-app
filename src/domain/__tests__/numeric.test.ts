import { assertNumericMilli, formatNumericMilli, parseNumericMilli } from '../validation/numeric';
import { DomainValidationError } from '../errors/domain-validation-error';

describe('parseNumericMilli', () => {
  it.each([
    ['12.345', 12345],
    ['0.1', 100],
    ['0.01', 10],
    ['0.001', 1],
    ['-0.125', -125],
    ['-2.500', -2500],
    ['0', 0],
    ['-0', 0],
    ['+12.5', 12500],
    ['  12.5  ', 12500],
    ['9000000000000', 9000000000000000],
    ['-9000000000000', -9000000000000000],
  ])('parses %s into %i', (input, expected) => {
    expect(parseNumericMilli(input)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    '.5',
    '1.',
    '1.2345',
    '1e3',
    'Infinity',
    'NaN',
    '--1',
    '1.2.3',
    '9000000000001',
    '-9000000000001',
  ])('rejects invalid input: %s', (input) => {
    expect(() => parseNumericMilli(input)).toThrow(DomainValidationError);
  });

  it('rejects a non-string input', () => {
    expect(() => parseNumericMilli(12 as unknown as string)).toThrow(DomainValidationError);
  });
});

describe('formatNumericMilli', () => {
  it.each([
    [12345, '12.345'],
    [100, '0.1'],
    [10, '0.01'],
    [1, '0.001'],
    [-125, '-0.125'],
    [-2500, '-2.5'],
    [0, '0'],
    [9000000000000000, '9000000000000'],
    [-9000000000000000, '-9000000000000'],
  ])('formats %i as %s', (input, expected) => {
    expect(formatNumericMilli(input)).toBe(expected);
  });
});

describe('assertNumericMilli', () => {
  it.each([0, 1, -1, 9000000000000000, -9000000000000000])(
    'accepts valid milli-value: %s',
    (value) => {
      expect(() => assertNumericMilli(value)).not.toThrow();
    },
  );

  it.each([
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    9000000000000001,
    -9000000000000001,
  ])('rejects invalid milli-value: %s', (value) => {
    expect(() => assertNumericMilli(value)).toThrow(DomainValidationError);
  });
});

describe('numeric round-trip', () => {
  it.each([
    '0',
    '0.001',
    '0.1',
    '1.23',
    '12.345',
    '-0.001',
    '-123.456',
    '9000000000000',
    '-9000000000000',
  ])('preserves %s through parse and format', (input) => {
    expect(parseNumericMilli(formatNumericMilli(parseNumericMilli(input)))).toBe(
      parseNumericMilli(input),
    );
  });
});
