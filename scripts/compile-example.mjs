// Compiles demo apps so that plain `node` can run them. Run `npm run build` first; it creates the admin UI copied here.
import { execFileSync } from 'node:child_process';
import { cpSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');

for (const example of process.argv.slice(2)) {
  const exampleDir = join(root, 'examples', example);
  const outDir = join(exampleDir, 'dist');

  console.log(`Compiling ${example}`);
  execFileSync(process.execPath, [tsc, '-p', exampleDir], { cwd: root, stdio: 'inherit' });

  // The root package.json maps these imports to the TypeScript sources. Node uses the closest
  // package.json, so this one points the compiled demo at its own compiled copy instead.
  writeFileSync(
    join(outDir, 'package.json'),
    `${JSON.stringify(
      {
        private: true,
        type: 'module',
        imports: { '#src/*': './src/*', '#examples-shared/*': './examples/shared/src/*' },
      },
      null,
      2,
    )}\n`,
  );
  cpSync(join(root, 'dist', 'admin-ui'), join(outDir, 'admin-ui'), { recursive: true });
}
