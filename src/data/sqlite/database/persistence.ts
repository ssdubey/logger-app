import { PersistenceError } from '../../../domain/ports';

/**
 * Runs a repository operation and translates storage failures.
 *
 * Mapping failures that already use `PersistenceError` are preserved.
 */
export async function withPersistenceError<T>(
  message: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof PersistenceError) {
      throw error;
    }

    throw new PersistenceError(message, { cause: error });
  }
}

export function requireStoredString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new PersistenceError(`Stored ${field} is not a string.`);
  }

  return value;
}

export function requireStoredNullableString(value: unknown, field: string): string | null {
  if (value === null) {
    return null;
  }

  return requireStoredString(value, field);
}

export function requireStoredInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new PersistenceError(`Stored ${field} is not an integer.`);
  }

  return value;
}

export function requireStoredNullableInteger(value: unknown, field: string): number | null {
  if (value === null) {
    return null;
  }

  return requireStoredInteger(value, field);
}

export function requireStoredBooleanFlag(value: unknown, field: string): boolean {
  const flag = requireStoredInteger(value, field);

  if (flag === 0) {
    return false;
  }

  if (flag === 1) {
    return true;
  }

  throw new PersistenceError(`Stored ${field} is not 0 or 1.`);
}

export function booleanFlag(value: boolean): 0 | 1 {
  return value ? 1 : 0;
}
