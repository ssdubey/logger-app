import { DomainValidationError } from '../errors/domain-validation-error';
import { assertSortOrder, normalizeRequiredName, normalizeTrackingFieldUnit } from '../validation';

describe('organization validation', () => {
  describe('normalizeRequiredName', () => {
    it('trims valid names', () => {
      expect(normalizeRequiredName('  Health  ', 'Category name')).toBe('Health');
    });

    it('rejects empty or whitespace-only names', () => {
      expect(() => normalizeRequiredName('', 'Category name')).toThrow(DomainValidationError);
      expect(() => normalizeRequiredName('   ', 'Activity name')).toThrow(DomainValidationError);
    });
  });

  describe('assertSortOrder', () => {
    it('accepts non-negative safe integers', () => {
      expect(() => assertSortOrder(0)).not.toThrow();
      expect(() => assertSortOrder(10)).not.toThrow();
    });

    it('rejects negative or non-integer values', () => {
      expect(() => assertSortOrder(-1)).toThrow(DomainValidationError);
      expect(() => assertSortOrder(1.5)).toThrow(DomainValidationError);
    });
  });

  describe('normalizeTrackingFieldUnit', () => {
    it('allows none for non-numeric fields and rejects units', () => {
      expect(normalizeTrackingFieldUnit('boolean', { kind: 'none' })).toEqual({ kind: 'none' });
      expect(normalizeTrackingFieldUnit('text', { kind: 'none' })).toEqual({ kind: 'none' });
      expect(normalizeTrackingFieldUnit('time', { kind: 'none' })).toEqual({ kind: 'none' });

      expect(() =>
        normalizeTrackingFieldUnit('boolean', { kind: 'predefined', code: 'mass.gram' }),
      ).toThrow(DomainValidationError);
      expect(() => normalizeTrackingFieldUnit('time', { kind: 'custom', label: 'sec' })).toThrow(
        DomainValidationError,
      );
    });

    it('validates predefined and custom units for numeric fields', () => {
      expect(
        normalizeTrackingFieldUnit('numeric', { kind: 'predefined', code: 'mass.kilogram' }),
      ).toEqual({ kind: 'predefined', code: 'mass.kilogram' });
      expect(normalizeTrackingFieldUnit('numeric', { kind: 'custom', label: '  reps  ' })).toEqual({
        kind: 'custom',
        label: 'reps',
      });
      expect(() =>
        normalizeTrackingFieldUnit('numeric', { kind: 'predefined', code: 'unknown.unit' }),
      ).toThrow(DomainValidationError);
      expect(() => normalizeTrackingFieldUnit('numeric', { kind: 'custom', label: '   ' })).toThrow(
        DomainValidationError,
      );
    });
  });
});
