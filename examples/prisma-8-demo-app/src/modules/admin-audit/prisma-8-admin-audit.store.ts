import type { AdminAuditEntry, AdminAuditResult, AdminAuditStore } from '#src/admin/types/admin.types.js';
import type { Db } from '../../prisma/db.js';

export class Prisma8AdminAuditStore implements AdminAuditStore {
  constructor(private readonly db: Db) {}

  async append(entry: AdminAuditEntry, maxEntries: number): Promise<void> {
    await this.db.orm.public.AdminAuditLog.create({
      id: entry.id,
      timestamp: new Date(entry.timestamp),
      action: entry.action,
      actorId: entry.actor.id,
      actorRole: entry.actor.permissions[0] ?? '',
      actorEmail: entry.actor.email ?? null,
      summary: entry.summary,
      resourceName: entry.resourceName ?? null,
      resourceLabel: entry.resourceLabel ?? null,
      objectId: entry.objectId ?? null,
      objectLabel: entry.objectLabel ?? null,
      actionLabel: entry.actionLabel ?? null,
      count: entry.count ?? null,
    });

    const overflow = await this.newestFirst().select('id').offset(maxEntries).all();

    if (overflow.length > 0) {
      const ids = overflow.map((row) => row.id);
      await this.db.orm.public.AdminAuditLog.where((log) => log.id.in(ids)).deleteAll();
    }
  }

  async list(query: { page: number; pageSize: number }): Promise<AdminAuditResult> {
    const page = Math.max(1, query.page);
    const pageSize = Math.max(1, query.pageSize);
    const [rows, { total }] = await Promise.all([
      this.newestFirst().offset((page - 1) * pageSize).limit(pageSize).all(),
      this.db.orm.public.AdminAuditLog.aggregate((aggregate) => ({ total: aggregate.count() })),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        timestamp: row.timestamp.toISOString(),
        action: row.action as AdminAuditEntry['action'],
        actor: {
          id: row.actorId,
          permissions: [row.actorRole],
          email: row.actorEmail ?? undefined,
        },
        summary: row.summary,
        resourceName: row.resourceName ?? undefined,
        resourceLabel: row.resourceLabel ?? undefined,
        objectId: row.objectId ?? undefined,
        objectLabel: row.objectLabel ?? undefined,
        actionLabel: row.actionLabel ?? undefined,
        count: row.count ?? undefined,
      })),
      total,
    };
  }

  private newestFirst() {
    return this.db.orm.public.AdminAuditLog.orderBy([
      (log) => log.timestamp.desc(),
      (log) => log.id.desc(),
    ]);
  }
}
