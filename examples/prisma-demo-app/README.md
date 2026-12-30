# Prisma example

Prisma-backed runnable demo for `nestjs-dj-admin`.

Runs the admin backend at `http://127.0.0.1:3000/admin` using:

- Prisma
- PostgreSQL
- checked-in Prisma migrations
- startup seed data

## Clean setup

You need Node.js 24 and Docker.

```bash
git clone https://github.com/xtrinch/nestjs-dj-admin.git
cd nestjs-dj-admin
npm install
npm run build:ui
docker compose -f examples/typeorm-demo-app/docker-compose.yml up -d postgres
npm run prisma:setup:example
npm run dev:prisma-example
```

Then open <http://127.0.0.1:3000/admin> and sign in with one of the [seeded logins](#seeded-admin-logins).

## Built run

```bash
npm run prisma:setup:example
npm run build:prisma-example
npm run start:prisma-example
```

## Seeded admin logins

```text
email: ada@example.com
password: admin123

email: grace@example.com
password: editor123
```

## Notes

- Uses `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/nestjs_dj_admin_prisma?schema=public` by default
- Seeds the same baseline demo dataset as the TypeORM example
- Uses its own PostgreSQL database so it can coexist with the TypeORM example in the same local container
- `npm run prisma:setup:example` creates the demo database if needed, applies the checked-in Prisma migrations, and generates the client
