/**
 * Generates unique identifiers for domain entities.
 *
 * Implementations must return UUIDv4 strings.
 * Domain entities and business logic depend on this interface,
 * never on a particular UUID-generation library.
 */
export interface IdGenerator {
  generate(): string;
}
