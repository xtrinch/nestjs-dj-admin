import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.ts';
import contractJson from './contract.json' with { type: 'json' };
import { DEFAULT_PRISMA_8_DATABASE_URL } from './database-url.js';

export const contract = contractFromJson<Contract>(contractJson);

export function createDb(url = process.env['PRISMA_8_DATABASE_URL'] ?? DEFAULT_PRISMA_8_DATABASE_URL) {
  return postgres({ contract, url });
}

export type Db = ReturnType<typeof createDb>;

export const DB = Symbol('DB');
