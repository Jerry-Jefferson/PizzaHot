# 🍕 PizzaHot

A pizza ordering platform. Customers browse the menu, fill a cart, apply promo codes, place orders and follow their status. Admins manage pizzas, ingredients, orders, promo codes and users, and see sales analytics. The UI is available in English and German.

The project is a monorepo with two independent npm projects:

| Folder | What it is |
|---|---|
| `backend/` | NestJS 11 microservices (native ESM) talking over RabbitMQ, with PostgreSQL, MongoDB and S3-compatible storage |
| `frontend/` | Vue 3 + Vite single-page app (PrimeVue, Tailwind CSS, Pinia, vue-i18n) |

There is no root `package.json`: run every `npm` and `docker compose` command from inside `backend/` or `frontend/`.

## Architecture

```
Browser ──► Vite dev server :5173 ──/api, /uploads──► api-gateway :3000 ──RabbitMQ──► services
                                                                             │
                                                   PostgreSQL · MongoDB · SeaweedFS (S3) · MailHog
```

The gateway is the only HTTP entry point: it checks auth, validates input and forwards each request as an RPC call. Services never call each other over HTTP; they use RabbitMQ request/response calls and broadcast domain events (e.g. `order.status_changed`) on a topic exchange.

| Service | Responsibility | Storage |
|---|---|---|
| `api-gateway` | REST API, JWT auth and permissions, rate limiting, validation, uploads, Swagger | — |
| `identity-service` | Sign-up, sign-in, email verification, profiles, avatars, roles | PostgreSQL |
| `catalog-service` | Pizzas, ingredients, images; seeds a demo menu on start | PostgreSQL |
| `cart-service` | Carts and price totals | PostgreSQL |
| `order-service` | Order placement and status lifecycle | PostgreSQL |
| `promocode-service` | Promo codes and their redemptions | PostgreSQL |
| `analytics-service` | Sales and order statistics for the admin dashboard | PostgreSQL |
| `notification-service` | Transactional emails (English/German) | — (SMTP) |
| `log-service` | Collects logs from every service | MongoDB |

All PostgreSQL services share one database, with one schema per service. Shared code (contracts, auth, messaging, validation, pagination, uploads…) lives in `backend/src/libs/`.

## Getting started

### Prerequisites

- **Docker** with Docker Compose v2
- **Node.js** `^22.18.0` or `>=24.12.0`, with npm

### 1. Start the backend

```bash
cd backend
cp .env.example .env
```

In `.env`, set at least `ADMIN_EMAIL` and `ADMIN_PASSWORD` (the admin account) and `FRONTEND_URL=http://localhost:5173` (so links in emails open the dev UI). The other defaults work for local use.

```bash
docker compose up --build -d                                                    # infrastructure + all 9 services
docker compose exec identity-service node dist/apps/identity-service/migrate.js # migrations, creates the admin
```

Swagger at http://localhost:3000/api-docs confirms the gateway is up.

### 2. Start the frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Vite proxies `/api` and `/uploads` to the gateway on port 3000, so the auth cookie stays same-origin. To point at another API host, set `VITE_API_BASE_URL`.

### 3. Sign in

- **Admin:** the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`; admins land on `/admin`.
- **Customer:** sign up at `/sign-up`, then open the verification email in MailHog (http://localhost:8025).

### Running services outside Docker

For backend development, run only the infrastructure in Docker and the service you work on with Node:

```bash
cd backend
docker compose up -d pgdb mongodb rabbitmq mailhog seaweedfs
npm install
npm run build && npm run migration:run                    # migrations run from dist/
npx nest start --watch --entryFile apps/<app>/main        # e.g. apps/api-gateway/main
```

Services read `.env` from the current directory, so start them from `backend/`. If RabbitMQ is unreachable, a service hangs at startup without printing anything.

## Local URLs

| What | Where |
|---|---|
| Web app (dev) | http://localhost:5173 |
| REST API / Swagger | http://localhost:3000/api · http://localhost:3000/api-docs |
| MailHog (outgoing emails) | http://localhost:8025 |
| RabbitMQ management | http://localhost:15672 (`guest` / `guest`) |
| SeaweedFS bucket browser | http://localhost:8888/buckets/pizzahot-media/ |
| PostgreSQL · MongoDB | `localhost:5432` · `localhost:27018` |

## Everyday commands

| | `backend/` | `frontend/` |
|---|---|---|
| Lint | `npm run lint` | `npm run lint` / `npm run lint:fix` |
| Type-check | `npx tsc --noEmit` | `npm run type-check` |
| Unit tests | `npm test` (always via npm: native ESM needs its flags) | `npm test` |
| Coverage | `npm run test:cov` | `npm run test:cov` |
| Integration tests | `npm run test:e2e` | part of `npm test` (`tests/unit/views`) |
| Build | `npm run build` | `npm run build` |

Other backend scripts: `npm run migration:revert` (undo the last identity migration) and `npm run media:sync -- --dry-run` (copy files from a local `uploads/` folder into the bucket; drop `--dry-run` to copy).

Stop the stack with `docker compose down`; add `-v` only if you also want to **delete all data** (databases, bucket, queues).

## Quality and CI

- GitHub Actions run on pushes and pull requests to `master`: `.github/workflows/ci.yml` for `backend/**` (lint, type-check, build, unit tests with coverage, e2e) and `frontend-ci.yml` for `frontend/**` (lint, type-check, tests, build).
- Backend coverage thresholds: 90% statements and lines, 85% functions, 73% branches.
- Both projects share one Prettier style: double quotes, semicolons, width 100.

## Working with Claude Code

`CLAUDE.md` (root, `backend/`, `frontend/`) holds the architecture notes and conventions. `.claude/skills/` has task guides (new endpoints, domain events, components, stores, tests, code review), and a post-edit hook runs lint and related tests after every change. `.mcp.json` gives read-only access to the local databases.
