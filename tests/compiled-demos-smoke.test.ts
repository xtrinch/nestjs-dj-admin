// Starts every compiled demo the way its `start:*-example` script does.
// Needs `npm run build:examples`, the Prisma and Prisma 8 demo databases, and Redis.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import type { Readable } from 'node:stream';
import { request, waitForHttpReady } from './helpers/admin-demo-e2e-suite.js';

type CompiledDemo = {
  script: string;
  port: number;
  env?: NodeJS.ProcessEnv;
  loginPath?: string;
};

const demos: CompiledDemo[] = [
  { script: 'start:inmemory-example', port: 3121 },
  { script: 'start:external-auth-example', port: 3122, loginPath: '/host-auth/login' },
  { script: 'start:typeorm-example', port: 3123, env: { DB_NAME: 'nestjs_dj_admin_typeorm_compiled' } },
  { script: 'start:mikroorm-example', port: 3124, env: { DB_NAME: 'nestjs_dj_admin_mikroorm_compiled' } },
  { script: 'start:prisma-example', port: 3125 },
  { script: 'start:prisma-8-example', port: 3126 },
];

const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

for (const demo of demos) {
  describe(demo.script, { timeout: 90_000 }, () => {
    let server: ChildProcessByStdio<null, Readable, Readable>;
    let serverOutput = '';
    const baseUrl = `http://127.0.0.1:${demo.port}`;

    before(async () => {
      const [command, ...args] = scripts[demo.script].split(' ');
      assert.equal(command, 'node');

      server = spawn(process.execPath, args, {
        cwd: process.cwd(),
        env: { ...process.env, ...demo.env, PORT: String(demo.port) },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      for (const stream of [server.stdout, server.stderr]) {
        stream.setEncoding('utf8');
        stream.on('data', (chunk) => {
          serverOutput += chunk;
        });
      }

      const exited = once(server, 'exit').then(([code]) => {
        throw new Error(`${demo.script} exited with code ${code}\n${serverOutput}`);
      });
      await Promise.race([waitForHttpReady(`${baseUrl}/admin/_meta`, () => serverOutput), exited]);
      exited.catch(() => {});
    });

    after(async () => {
      if (server.exitCode === null) {
        server.kill('SIGKILL');
        await once(server, 'exit');
      }
    });

    it('serves the admin page and its script', async () => {
      const page = await fetch(`${baseUrl}/admin/`);
      assert.equal(page.status, 200);

      const scriptPath = /<script[^>]+src="([^"]+)"/.exec(await page.text())?.[1];
      assert.ok(scriptPath);
      const script = await fetch(new URL(scriptPath, `${baseUrl}/admin/`));
      assert.equal(script.status, 200);
      assert.match(script.headers.get('content-type') ?? '', /javascript/);
    });

    it('logs in and lists seeded users', async () => {
      const login = await request(baseUrl, demo.loginPath ?? '/admin/_auth/login', {
        method: 'POST',
        body: { email: 'ada@example.com', password: 'admin123' },
      });
      assert.equal(login.response.status, 201);

      const users = await request(baseUrl, '/admin/users', {
        cookie: login.response.headers.get('set-cookie') ?? '',
      });
      assert.equal(users.response.status, 200);
      assert.ok(users.body.items.some((user: { email: string }) => user.email === 'ada@example.com'));
    });
  });
}
