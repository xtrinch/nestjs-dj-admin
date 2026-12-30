import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig, postgres15, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config';

const output = process.env['PRISMA_8_CONTRACT_OUTPUT'];

export default definePrismaConfig({
  orm: defineConfig({
    contract: prisma7Schema('../../examples/prisma-demo-app/prisma/schema.prisma', {
      requiredCapabilities: [...postgres15, ...postgresDriver],
    }),
    output,
    migrations: { dir: `${output}/migrations` },
    db: { connection: process.env['PRISMA_8_DATABASE_URL'] },
  }),
});
