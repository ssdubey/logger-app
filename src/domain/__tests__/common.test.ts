
import {
  assertCalendarDate,
  assertUtcTimestamp,
  assertDurationSeconds,
  assertUnitReference,
  assertDateRange,
  assertSessionFieldValue,
  assertTargetValue,
} from '../validation';

import { DomainValidationError } from '../errors/domain-validation-error';
import { TargetValue } from '../entities';

describe('assertCalendarDate', () => {
  it.each(['2026-12-28', '2024-02-29'])(
    'accepts valid date %s',
    (value) => {
      expect(() => assertCalendarDate(value)).not.toThrow();
    },
  );

  it.each(['2026-02-29', '2026-13-01', '2026-04-31', '28-12-2026', ''])(
    'rejects invalid date %s',
    (value) => {
      expect(() => assertCalendarDate(value)).toThrow(DomainValidationError);
    },
  );
});

describe('assertUtcTimestamp', () => {
  it('accepts a canonical UTC timestamp', () => {
    expect(() =>
      assertUtcTimestamp('2026-12-28T10:30:00.000Z'),
    ).not.toThrow();
  });

  it.each([
    '2026-12-28T10:30:00Z',
    '2026-12-28T10:30:00.000+05:30',
    '2026-02-30T10:30:00.000Z',
    'invalid',
  ])('rejects invalid timestamp %s', (value) => {
    expect(() => assertUtcTimestamp(value)).toThrow(DomainValidationError);
  });
});

describe('assertDurationSeconds', () => {
  it.each([0, 1, 3600, Number.MAX_SAFE_INTEGER])(
    'accepts duration %s',
    (value) => {
      expect(() => assertDurationSeconds(value)).not.toThrow();
    },
  );

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects duration %s',
    (value) => {
      expect(() => assertDurationSeconds(value)).toThrow(DomainValidationError);
    },
  );
});

describe('assertUnitReference', () => {
  it.each([
    { kind: 'none' },
    { kind: 'predefined', code: 'kg' },
    { kind: 'custom', label: 'pages' },
  ])('accepts valid unit reference %#', (value) => {
    expect(() => assertUnitReference(value)).not.toThrow();
  });

  it.each([
    { kind: 'predefined', code: '' },
    { kind: 'custom', label: '  ' },
    { kind: 'unknown' },
    null,
  ])('rejects invalid unit reference %#', (value) => {
    expect(() => assertUnitReference(value)).toThrow(DomainValidationError);
  });
});

describe('assertDateRange', () => {
  it('accepts a valid date range', () => {
    expect(() =>
      assertDateRange('2026-01-01', '2026-12-31'),
    ).not.toThrow();
  });

  it('accepts an open-ended date range', () => {
    expect(() =>
      assertDateRange('2026-01-01', null),
    ).not.toThrow();
  });

  it('accepts the same start and end date', () => {
    expect(() =>
      assertDateRange('2026-01-01', '2026-01-01'),
    ).not.toThrow();
  });

  it('rejects an end date before the start date', () => {
    expect(() =>
      assertDateRange('2026-12-31', '2026-01-01'),
    ).toThrow(DomainValidationError);
  });
});

describe('assertSessionFieldValue', () => {
  it('accepts a boolean value for a boolean field', () => {
    expect(() =>
      assertSessionFieldValue('boolean', {
        type: 'boolean',
        value: true,
      }),
    ).not.toThrow();
  });

  it('accepts a numeric value with a valid unit', () => {
    expect(() =>
      assertSessionFieldValue('numeric', {
        type: 'numeric',
        valueMilli: 12345,
        unit: { kind: 'predefined', code: 'kg' },
      }),
    ).not.toThrow();
  });

  it('accepts text within the maximum length', () => {
    expect(() =>
      assertSessionFieldValue('text', {
        type: 'text',
        value: 'A'.repeat(5000),
      }),
    ).not.toThrow();
  });

  it('rejects text exceeding the maximum length', () => {
    expect(() =>
      assertSessionFieldValue('text', {
        type: 'text',
        value: 'A'.repeat(5001),
      }),
    ).toThrow(DomainValidationError);
  });

  it('accepts a valid time value', () => {
    expect(() =>
      assertSessionFieldValue('time', {
        type: 'time',
        valueSeconds: 3600,
      }),
    ).not.toThrow();
  });

  it('rejects a value whose type differs from the field type', () => {
    expect(() =>
      assertSessionFieldValue('numeric', {
        type: 'boolean',
        value: true,
      }),
    ).toThrow(DomainValidationError);
  });
});

describe('assertTargetValue', () => {
  it('accepts a true boolean target', () => {
    expect(() =>
      assertTargetValue('boolean', {
        type: 'boolean',
        value: true,
      }),
    ).not.toThrow();
  });

  const invalidTarget = {
  type: 'boolean',
  value: false,
} as unknown as TargetValue;

  it('rejects a false boolean target', () => {
    expect(() =>
      assertTargetValue('boolean', invalidTarget),
    ).toThrow(DomainValidationError);
  });

  it('accepts a numeric target', () => {
    expect(() =>
      assertTargetValue('numeric', {
        type: 'numeric',
        valueMilli: 1000,
        unit: { kind: 'none' },
      }),
    ).not.toThrow();
  });

  it('rejects a mismatched target type', () => {
    expect(() =>
      assertTargetValue('time', {
        type: 'numeric',
        valueMilli: 1000,
        unit: { kind: 'none' },
      }),
    ).toThrow(DomainValidationError);
  });
});
