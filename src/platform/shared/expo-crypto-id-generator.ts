import * as Crypto from 'expo-crypto';

import type { IdGenerator } from '../../domain';

export class ExpoCryptoIdGenerator implements IdGenerator {
  generate(): string {
    return Crypto.randomUUID();
  }
}