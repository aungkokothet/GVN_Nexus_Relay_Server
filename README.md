# Loyalty Commerce Headless SaaS Backend

This repository contains the API-only backend for the Loyalty Commerce headless SaaS platform.

It is a TypeScript + Fastify + Prisma service with PostgreSQL as the active database target. The repository is now backend-only; the merchant frontend and customer mobile app are intentionally kept out of Git tracking in this repo.

## Current Stack

- Fastify
- TypeScript
- Prisma
- PostgreSQL
- Swagger / OpenAPI docs

## What This Backend Currently Covers

- Merchant onboarding from imported merchant config
- Merchant storage with API key rotation
- Merchant employee creation and management
- Merchant employee login, session lookup, and password change
- Merchant customer and employee registration endpoints
- Merchant wallet balance relay endpoint
- Internal admin routes for merchant and employee operations
- Public API docs and internal API docs

## Project Structure

- `src/core` domain entities and ports
- `src/application` use cases
- `src/infrastructure` Prisma persistence and supporting adapters
- `src/interfaces/http/rest` Fastify routes and HTTP concerns
- `prisma` schema and migrations

## Environment Variables

Create a root `.env` file with at least:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
ADMIN_PASSWORD="your-admin-password"
CORS_ALLOWED_ORIGINS="http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
```

## Local Development

Install dependencies:

```bash
npm install
```

Generate the Prisma client:

```bash
npx prisma generate
```

Apply the schema to an empty PostgreSQL database:

```bash
npx prisma migrate deploy
```

Start the API in development:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Run the built server:

```bash
npm start
```

Open Prisma Studio if needed:

```bash
npx prisma studio
```

## API Documentation

When the server is running locally on port `3001`:

- Public API docs: `http://localhost:3001/docs/api`
- Public API JSON: `http://localhost:3001/docs/api/json`
- Internal API docs: `http://localhost:3001/docs/internal`
- Internal API JSON: `http://localhost:3001/docs/internal/json`

Internal docs require the admin password.

## Authentication Model

There are two main auth layers:

1. Merchant API key auth
   Used for merchant-scoped registration endpoints.

2. Merchant employee session auth
   Used for merchant login and authenticated merchant runtime actions.

Internal admin endpoints use:

```text
Authorization: Bearer <ADMIN_PASSWORD>
```

## Database Notes

- Active provider: PostgreSQL
- Prisma schema: `prisma/schema.prisma`
- PostgreSQL baseline migration: `prisma/migrations/20260405193000_postgresql_init`
- Old SQLite migrations are kept only as archive history under `prisma/migrations_sqlite_archive`

This repo is currently set up for a clean PostgreSQL environment rather than migrating old SQLite data.

## Railway Notes

For Railway deployment:

- Set the Railway service to use the repository root
- Provide `DATABASE_URL`, `ADMIN_PASSWORD`, and any required CORS settings
- Run Prisma migrations during deploy or before first boot

Typical commands:

- Build: `npm run build`
- Start: `npm start`

## Notes

- Root `.env` is intentionally ignored by git
- `MerchantFrontEnd/` and `CustomerMobileApp/` are intentionally ignored in this repo
- This repository is intended to remain the backend deployment source
