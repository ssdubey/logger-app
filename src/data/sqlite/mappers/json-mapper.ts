import { PersistenceError } from '../../../domain/ports';
import type { JsonObject, JsonValue } from '../../../domain/value-objects';
import { requireStoredString } from '../database/persistence';

export function parseStoredJson(value: unknown, field: string): JsonValue {
  const json = requireStoredString(value, field);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch (error) {
    throw new PersistenceError(`Stored ${field} is not valid JSON.`, { cause: error });
  }

  return requireJsonValue(parsed, field);
}

export function parseStoredJsonObject(value: unknown, field: string): JsonObject {
  const parsed = parseStoredJson(value, field);

  if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') {
    throw new PersistenceError(`Stored ${field} is not a JSON object.`);
  }

  return parsed;
}

export function serializeJson(value: JsonValue): string {
  return JSON.stringify(value);
}

function requireJsonValue(value: unknown, field: string): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new PersistenceError(`Stored ${field} contains a non-finite number.`);
    }

    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, index) => requireJsonValue(item, `${field}[${index}]`));
  }

  if (typeof value === 'object') {
    const object: JsonObject = {};

    for (const [key, item] of Object.entries(value)) {
      object[key] = requireJsonValue(item, `${field}.${key}`);
    }

    return object;
  }

  throw new PersistenceError(`Stored ${field} is not a JSON value.`);
}
