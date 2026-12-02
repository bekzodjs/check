# Webtexno Mini CRM

A single web platform for managing a company's employees, clients and tasks (the Webtexno X/K technical assignment).

| Layer | Technologies |
|---|---|
| Backend | Node.js 22, **NestJS 11**, TypeORM, **PostgreSQL 16**, JWT (access + refresh, rotation), class-validator, Swagger/OpenAPI + Redoc |
| Frontend | **Next.js 15** (App Router), React 19, TypeScript, **Tailwind CSS 4**, Recharts, lucide-react |
| Infrastructure | Docker, Docker Compose, GitHub Actions (`.github/workflows/ci.yml`) |
| Tests | Jest + Supertest — e2e (auth, roles, CRUD, permissions, business rules) |

> The task named Django, but the company's message allowed *"any framework in python, js, php or java"*, so the backend is written in **NestJS (JS/TS)**. Every requirement (DB schema, endpoints, RBAC, rules) is implemented in full.

---

## 1. Quick start

### Option A — development mode with one command

Requirements: Node.js 20+, Docker Desktop.

```bash
npm install      # installs root, backend and frontend dependencies
npm run dev      # starts PostgreSQL (Docker), backend (watch) and frontend (Next dev) together
```

`npm run dev` creates `.env` from `.env.example` if it is missing, starts only the `db` container
(published on `localhost:55432`), runs migrations and the seed, then launches the NestJS API on `:8000`
and Next.js on `:3000` side by side. Ctrl+C stops both; `npm run db:stop` stops the database.

> If the full Docker stack is already running, stop its app containers first so ports 3000/8000 are free:
> `docker compose stop backend frontend`.

### Option B — everything in Docker

```bash
cp .env.example .env
docker compose up --build
```

| Service | Address |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000/api/v1 |
| Swagger UI | http://localhost:8000/api/docs |
| Redoc | http://localhost:8000/api/redoc |
| OpenAPI JSON | http://localhost:8000/api/docs-json |

On startup the backend automatically:
1. runs the **migrations** (`src/database/migrations`);
2. creates the **first admin** from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`;
3. if `SEED_DEMO=true` and the DB is empty, adds **demo data** (clients, tasks, comments).

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@webtexno.uz` | `Admin12345` (from `.env`) |
| Manager | `manager@webtexno.uz` | `Demo12345` |
| Manager 2 | `manager2@webtexno.uz` | `Demo12345` |
| Employee | `employee@webtexno.uz` | `Demo12345` |
| Employee 2, 3 | `employee2@webtexno.uz`, `employee3@webtexno.uz` | `Demo12345` |

> Before production, change the secrets in `.env` (`JWT_*_SECRET`, `POSTGRES_PASSWORD`, `ADMIN_PASSWORD`) and set `SEED_DEMO=false`.

---

## 2. Tests

```bash
# in Docker (uses a separate crm_test database)
docker compose --profile test run --rm backend-test

# or locally against the compose database (reads the root .env)
docker compose up -d --wait db
npm test
```

The **30 e2e tests** cover:
- **Auth:** register → always `employee`, sending `role` is rejected, password hashing (bcrypt), duplicate email, login, `me`, refresh rotation, logout (token revoke), a deactivated user can't log in and their old token stops working.
- **Users:** only admin (403 for others), CRUD, role change, admin can't deactivate or demote themself.
- **Clients:** employee can't create, manager sees only their own clients, search/sort/pagination, soft delete.
- **Tasks:** role-based visibility, employee changes only the status of their own tasks, assign, filters (status/priority/overdue/search), **no task can be attached to a deleted client**.
- **Comments:** only the author can edit or delete.
- **Dashboard:** statistics scoped to the role.

---

## 3. Roles and permissions (RBAC)

All checks happen **on the backend**: the global `JwtAuthGuard` → `RolesGuard` (`@Roles(...)`), and ownership is checked in services at the record level. The frontend only shows or hides buttons.

| Action | Admin | Manager | Employee |
|---|:-:|:-:|:-:|
| Manage users (`/users`) | ✅ | ❌ | ❌ |
| View clients | all | own | clients of their tasks (read-only) |
| Create/edit/delete clients | all | own | ❌ |
| View tasks | all | created by them or for their clients | only assigned to them |
| Create/edit/delete/assign tasks | all | own | ❌ |
| Change task status | ✅ | own | own (assigned) |
| Write comments | ✅ | on visible tasks | on visible tasks |
| Edit/delete comments | author only | author only | author only |
| Dashboard | whole system + users | own scope | own tasks |

**Security rules:**
- Passwords are hashed with **bcrypt**; the `password` column is `select: false` and never returned by the API.
- `JwtStrategy` reloads the user from the DB on **every request**: a deactivated user (`is_active=false`) loses access immediately, and their refresh tokens are revoked.
- Refresh tokens are tracked in the `refresh_tokens` table by `jti`: logout and rotation revoke the old token.
- `ValidationPipe({ whitelist, forbidNonWhitelisted })`: unknown fields (e.g. `role` on register) → 400.
- Sorting goes through a whitelist (no SQL injection); UUID parameters are checked with `ParseUUIDPipe`.
- `.env` is never committed to Git; only `.env.example` is.

**Business rules:**
- Clients are **soft deleted** (`is_deleted=true`); a deleted client can't get new tasks and its tasks can't be reassigned.
- **Overdue** is not a status: `due_date < today` and status is not `completed`/`cancelled`. It's computed as `is_overdue` and can be filtered with `?overdue=true`.
- Tasks can only be assigned to an **active employee**.

---

## 4. API (`/api/v1/`)

| Group | Endpoints |
|---|---|
| Auth | `POST auth/register/`, `POST auth/login/`, `POST auth/token/refresh/`, `POST auth/logout/`, `GET/PATCH auth/me/` |
| Users (admin) | `GET/POST users/`, `GET/PUT/PATCH/DELETE users/{id}/`, `POST users/{id}/deactivate/`, `POST users/{id}/activate/`, `GET users/assignees/` (admin, manager) |
| Clients | `GET/POST clients/`, `GET/PUT/PATCH/DELETE clients/{id}/` — `?search=&company_name=&created_by=&created_from=&created_to=&ordering=-created_at&page=1&page_size=10` |
| Tasks | `GET/POST tasks/`, `GET/PUT/PATCH/DELETE tasks/{id}/`, `PATCH tasks/{id}/status/`, `PATCH tasks/{id}/assign/` — `?status=&priority=&assigned_to=(uuid\|me\|none)&client=&due_date=&due_date_from=&due_date_to=&overdue=true&search=&ordering=` |
| Comments | `GET/POST tasks/{id}/comments/`, `PATCH/DELETE comments/{id}/` (author only) |
| Dashboard | `GET dashboard/summary/`, `GET dashboard/tasks/` |
| Health | `GET health/` |

Pagination format:
```json
{ "count": 42, "page": 1, "page_size": 10, "total_pages": 5, "results": [ ... ] }
```

---

## 5. Database

```
users            id(uuid) first_name last_name email(unique) password(hash) phone role(enum) is_active created_at updated_at
clients          id(uuid) full_name company_name phone email address description created_by→users is_deleted created_at updated_at
tasks            id(uuid) title description client→clients assigned_to→users created_by→users status(enum) priority(enum) due_date created_at updated_at
task_comments    id(uuid) task→tasks(cascade) user→users comment created_at updated_at
refresh_tokens   id(jti uuid) user→users revoked expires_at created_at
```
Enums: `role(admin, manager, employee)`, `status(new, in_progress, completed, cancelled)`, `priority(low, medium, high, urgent)`. Indexes are on all foreign keys and filter fields.

New migration: `cd backend && npm run migration:generate -- src/database/migrations/<Name>`

---

## 6. Project structure

```
.
├── backend/                  NestJS API
│   ├── src/
│   │   ├── auth/             register/login/refresh/logout/me, JwtStrategy, refresh_tokens
│   │   ├── users/            admin CRUD, activate/deactivate, assignees
│   │   ├── clients/          CRUD, search, sort, soft delete
│   │   ├── tasks/            CRUD, status, assign, filters, overdue
│   │   ├── comments/         task comments
│   │   ├── dashboard/        role-based statistics
│   │   ├── common/           guards (JWT, Roles), decorators, pagination, enums
│   │   └── database/         TypeORM config, migrations, seed
│   └── test/                 e2e tests (Jest + Supertest)
├── frontend/                 Next.js app
│   └── src/
│       ├── app/login, register
│       ├── app/(app)/dashboard, clients, tasks (table + Kanban), users, profile
│       ├── components/       UI kit, AppShell (sidebar/drawer), toast
│       └── lib/              API client (auto refresh), auth context, types
├── docker/postgres-init/     creates the test DB
├── docker-compose.yml
├── .github/workflows/ci.yml
├── package.json              npm run dev (db + backend + frontend)
└── .env.example
```

## 7. Frontend

- **Login / Register:** client-side validation, server errors, show/hide password; Register has **no role choice**.
- **Dashboard:** KPI cards, status donut chart, 14-day activity chart, priority bar chart, overdue / upcoming / recent tasks.
- **Clients:** table (cards on mobile), search, company filter, sorting, pagination, create/edit modal, delete confirmation.
- **Tasks:** table view (sortable columns, inline status change) and **Kanban board** (New / In Progress / Completed / Cancelled), drag & drop on desktop and a "move" select on mobile; filters (status, priority, employee, client, due date, overdue) and search; detail modal with comments.
- **Users** (admin): create, edit, assign roles, activate/deactivate.
- **Responsive:** checked at 1440 / 1024 / 768 / 375 px (sidebar → drawer, table → cards, Kanban → horizontal scroll).

## 8. Git workflow

- `main`: stable version, `develop`: integration branch, `feature/*`: new features.
- Each feature is merged into `develop` through a **Pull Request** on GitHub, and `develop` into `main` at release.
- GitHub Actions (`.github/workflows/ci.yml`) runs on every push and PR: `backend` (type-check, build, e2e tests with a Postgres service), `frontend` (type-check, build) and `docker` (`docker compose build`).

### Running the apps separately

```bash
docker compose up -d --wait db
cd backend && npm run dev     # migrations + seed + nest start --watch
cd frontend && npm run dev    # next dev on :3000
```

Both apps read the root `.env` (backend via dotenv; frontend defaults to `http://localhost:8000/api/v1`).
