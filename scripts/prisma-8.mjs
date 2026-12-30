// Runs the Prisma 8 CLI. Both Prisma versions name their command `prisma`, and here that is Prisma 7.
import { runOrmBin } from '@prisma/orm-toolchain/cli';

await runOrmBin();
