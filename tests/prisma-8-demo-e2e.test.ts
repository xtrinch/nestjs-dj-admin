import { defineDemoAdminE2ETests } from './helpers/admin-demo-e2e-suite.js';

defineDemoAdminE2ETests({
  name: 'Prisma 8 demo e2e',
  port: 3114,
  entrypoint: 'examples/prisma-8-demo-app/src/main.ts',
  setupCommand: ['npm', 'run', 'prisma-8:setup:example'],
  env: {
    PRISMA_8_DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:5432/nestjs_dj_admin_prisma_8_e2e',
  },
});
