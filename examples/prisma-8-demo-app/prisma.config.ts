import 'dotenv/config';
// Apps that install only Prisma 8 import this from 'prisma/config'. Here that path is Prisma 7's.
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig } from '@prisma/orm-postgres/config';
import { DEFAULT_PRISMA_8_DATABASE_URL } from './src/prisma/database-url.js';

export default definePrismaConfig({
  orm: defineConfig({
    contract: './src/prisma/contract.prisma',
    db: {
      connection: process.env['PRISMA_8_DATABASE_URL'] ?? DEFAULT_PRISMA_8_DATABASE_URL,
    },
  }),
});
