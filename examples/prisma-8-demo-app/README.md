# Prisma 8 example

Runnable demo of `nestjs-dj-admin` on Prisma 8 and PostgreSQL. It serves the admin at `http://127.0.0.1:3000/admin`.

## Run it

```bash
npm install
npm run build:ui
docker compose -f examples/typeorm-demo-app/docker-compose.yml up -d postgres
npm run prisma-8:setup:example
npm run dev:prisma-8-example
```

The setup command creates the demo database if needed, compiles the schema and creates the tables. The app adds demo data on first start.

## Built run

```bash
npm run prisma-8:setup:example
npm run build:prisma-8-example
npm run start:prisma-8-example
```

## Logins

| Email | Password |
| --- | --- |
| `ada@example.com` | `admin123` |
| `grace@example.com` | `editor123` |

## Where things are

- `src/prisma/contract.prisma` is the schema. `contract.json` and `contract.d.ts` are compiled from it with `npm run prisma-8:emit:example`.
- `src/prisma/db.ts` creates the Prisma 8 client.
- `src/app.module.ts` passes the client to `Prisma8AdminAdapter`.
- The resource definitions are shared with the Prisma 7 example in `examples/prisma-demo-app`.

Set `PRISMA_8_DATABASE_URL` to use another database. The default is `postgresql://postgres:postgres@127.0.0.1:5432/nestjs_dj_admin_prisma_8`.

This repo also has Prisma 7 installed, and both versions name their command `prisma`. That is why the scripts run Prisma 8 through `scripts/prisma-8.mjs`. An app with only Prisma 8 uses `npx prisma`, and imports `definePrismaConfig` from `prisma/config`.
