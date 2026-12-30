# Changelog

All notable changes to `nestjs-dj-admin` should be documented in this file.

The format is loosely based on Keep a Changelog, but kept intentionally lightweight.

## [0.2.0] - 2026-12-30

Fixed:

- The admin page now opens at `/admin/`. In 0.1.10 it returned 404 while the API worked.
- Apps no longer need Prisma, TypeORM and MikroORM all installed. Importing the package used to crash unless they were. Using an adapter without its package now says what to install.
- Duplicate values show up on the right field with Prisma 7, such as "Email must be unique".
- Paused jobs are counted in the queue overview.

Added:

- Prisma 8 support for PostgreSQL, through `Prisma8AdminAdapter` from `nestjs-dj-admin/prisma-8`. Prisma 6 and 7 keep using `PrismaAdminAdapter`.
- Support for NestJS 12, TypeORM 1, BullMQ 6 and `class-validator` 0.15. The earlier versions still work.

Upgrading from 0.1.x:

- If you use the queue pages, install BullMQ in your app: `npm install bullmq`. It is no longer installed for you. BullMQ 6 also needs `ioredis`.
- If you called `app.get(AdminUiService).onApplicationBootstrap()` to make the admin page appear, you can remove it.

## [0.1.0] - 2026-04-15

Initial public release.

Highlights:

- NestJS-native admin module with bundled UI
- DTO-driven admin form metadata
- TypeORM, Prisma, and in-memory adapters
- CRUD, object actions, bulk actions, lookups, and delete summaries
- Django-style password handling with dedicated password-change flow
- shared adapter contract tests
- backend end-to-end coverage
- migration-backed TypeORM and Prisma example apps
- explicit branding hooks and accent-color support
- audit log disabled by default, with opt-in enablement and pluggable stores

Current caveats:

- API and UI contracts may still change across `0.x` minors before `1.0.0`
- production auth/session hardening guidance is still intentionally thin
- theming and advanced admin workflows remain limited
