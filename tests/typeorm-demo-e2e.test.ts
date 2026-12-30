import { it } from 'node:test';
import assert from 'node:assert/strict';
import { defineDemoAdminE2ETests, loginAs, request } from './helpers/admin-demo-e2e-suite.js';

defineDemoAdminE2ETests({
  name: 'TypeORM demo e2e',
  port: 3111,
  entrypoint: 'examples/typeorm-demo-app/src/main.ts',
  setupCommand: ['npm', 'run', 'typeorm:setup:example'],
  env: {
    DB_NAME: 'nestjs_dj_admin_demo_e2e',
  },
  expectedPageSlug: 'grafana-overview',
  extraTests: ({ adminBaseUrl }) => {
    const queuesPath = '/_extensions/queues';

    it('reads BullMQ queues and jobs from Redis', async () => {
      const { cookie } = await loginAs(adminBaseUrl, 'ada@example.com', 'admin123');

      const queues = await request(adminBaseUrl, queuesPath, { cookie });
      assert.equal(queues.response.status, 200);
      const byKey = Object.fromEntries(
        queues.body.items.map((queue: { key: string }) => [queue.key, queue]),
      );
      assert.equal(byKey.email.counts.completed, 6);
      assert.equal(byKey.email.counts.failed, 4);
      assert.equal(byKey.email.counts.delayed, 2);
      assert.equal(byKey.webhooks.isPaused, true);
      assert.equal(byKey.webhooks.counts.waiting, 6);
      assert.equal(byKey.webhooks.counts.delayed, 5);

      const failed = await request(
        adminBaseUrl,
        `${queuesPath}/email/jobs?state=failed&page=1&pageSize=20&filter_orderNumber=ORD-1001`,
        { cookie },
      );
      assert.equal(failed.response.status, 200);
      assert.equal(failed.body.items.length, 1);
      assert.equal(failed.body.items[0].failedReason, 'SMTP timeout');
      assert.equal(failed.body.items[0].attemptsMade, 3);

      const job = await request(
        adminBaseUrl,
        `${queuesPath}/email/jobs/${failed.body.items[0].id}`,
        { cookie },
      );
      assert.equal(job.response.status, 200);
      assert.equal(job.body.job.state, 'failed');
      assert.ok(job.body.job.stackTrace.length > 0);
    });

    it('runs BullMQ queue and job actions against Redis', async () => {
      const { cookie } = await loginAs(adminBaseUrl, 'ada@example.com', 'admin123');
      const post = (path: string, body: Record<string, unknown> = {}) =>
        request(adminBaseUrl, `${queuesPath}/webhooks${path}`, { method: 'POST', cookie, body });
      const readQueue = async () =>
        (await request(adminBaseUrl, `${queuesPath}/webhooks`, { cookie })).body.queue;

      const delayed = await request(
        adminBaseUrl,
        `${queuesPath}/webhooks/jobs?state=delayed&page=1&pageSize=20`,
        { cookie },
      );
      const [promoted, removed] = delayed.body.items;
      assert.equal((await post(`/jobs/${promoted.id}/actions/promote`)).response.status, 201);
      assert.equal((await post(`/jobs/${removed.id}/actions/remove`)).response.status, 201);

      const afterJobActions = await readQueue();
      assert.equal(afterJobActions.counts.waiting, 7);
      assert.equal(afterJobActions.counts.delayed, 3);

      assert.equal((await post('/actions/resume')).response.status, 201);
      const afterResume = await readQueue();
      assert.equal(afterResume.isPaused, false);
      assert.equal(afterResume.counts.waiting, 7);

      const cleaned = await post('/actions/clean', { state: 'delayed', graceMs: 0, limit: 100 });
      assert.equal(cleaned.response.status, 201);
      assert.equal(cleaned.body.count, 3);

      assert.equal((await post('/actions/empty')).response.status, 201);
      assert.equal((await readQueue()).counts.waiting, 0);
    });
  },
});
