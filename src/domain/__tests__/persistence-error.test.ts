import { PersistenceError } from '../ports';

describe('PersistenceError', () => {
  it('preserves the underlying persistence failure', () => {
    const cause = new Error('storage unavailable');
    const error = new PersistenceError('Could not save the category.', { cause });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('PersistenceError');
    expect(error.message).toBe('Could not save the category.');
    expect(error.cause).toBe(cause);
  });
});
