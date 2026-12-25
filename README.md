# Darviner One — React + Express + MySQL

An HR application with a React frontend, Express REST API, and one MySQL database named `darviner_one`. The original layout and workflows are retained: dashboard, employee profiles and management, attendance, leave applications and approvals, holidays, salary slip uploads/downloads, and monthly reports. Issue tickets now have a working workflow with Low, High, Medium, and Normal priorities.

## Vercel demo

See [docs/deployment.md](docs/deployment.md) for the prepared cloud database, Vercel environment import, deployment instructions, and live multi-user demo. Run `npm.cmd run dev:demo` to open the cloud-backed local demo at http://127.0.0.1:5175. Updates synchronize across sessions approximately every 10 seconds while visible. The original local MySQL setup below remains available.

## Requirements

- Node.js 22.12+ (Node 24 recommended)
- MySQL 8.0+ running locally, or Docker Desktop
- A MySQL account with database creation privileges for initial setup

## Local setup (Windows PowerShell)

1. Install dependencies and create your local configuration:

```powershell
npm.cmd install
Copy-Item .env.example .env
```

2. Edit `.env`: set `DB_HOST`, `DB_PORT`, `DB_USER`, and `DB_PASSWORD` for your local MySQL installation. `DB_NAME=darviner_one` creates one database with that name. Use a new database name if you already have unrelated tables under that name.

If using Docker instead of an installed MySQL server, set a nonempty `DB_PASSWORD`, leave `DB_USER=root`, and run:

```powershell
docker compose up -d --wait
```

Docker is optional. An existing MySQL service works without Docker.

3. Set `ADMIN_EMAIL=admin@company.com` and choose an `ADMIN_PASSWORD` of at least 12 characters in `.env`. This creates or updates the administrator independently of demo data. For optional development employees, also set `SEED_DEMO=true` and choose a `SEED_PASSWORD` of at least 12 characters. Then run:

```powershell
npm.cmd run db:setup
```

This command creates the database, tables, and configured accounts. Existing demo employees are preserved. It also applies the additive ticket-priority and employee-manager schema changes to existing databases. When `ADMIN_PASSWORD` is set, each run updates the administrator password and revokes that account's existing sessions. The original `shiva@company.com` admin account is migrated in place when present. Clear `ADMIN_PASSWORD` after provisioning if you do not want subsequent setup runs to reset it. Future schema changes still need migrations.

Optional development accounts use your chosen `SEED_PASSWORD`; a configured `ADMIN_PASSWORD` overrides the demo password for the administrator:

| Role | Email |
| --- | --- |
| Admin | admin@company.com |
| Manager | priya@company.com |
| Employee | rahul@company.com |
| Employee | arun@company.com |

New demo seeds put Priya, Rahul, and Arun in Engineering so managers can demonstrate team approvals. Existing local employee departments are preserved. Managers see only their own department. With `SEED_DEMO=false`, only the administrator is provisioned when `ADMIN_PASSWORD` is set.

4. Start both the frontend and backend:

```powershell
npm.cmd run dev
```

Open **http://127.0.0.1:5173**. The API runs on **http://127.0.0.1:3001/api** and Vite proxies API requests. Keep the browser origin consistent with `APP_ORIGIN` in `.env`; `localhost` and `127.0.0.1` are distinct origins.

## Commands

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | React development server and API together |
| `npm.cmd run db:setup` | Create database/tables and optionally seed demo accounts |
| `npm.cmd run db:migrate` | Apply ticket-priority and employee-manager migrations locally without changing accounts or sample data |
| `npm.cmd run db:demo:migrate` | Apply those schema migrations to the configured demo database |
| `npm.cmd run check` | Run automated tests and build React |
| `npm.cmd run build` | Build frontend into dist/ |
| `npm.cmd start` | Start API; also serves dist/ when NODE_ENV=production |

For a production build set `NODE_ENV=production`, `APP_ORIGIN` to the exact public HTTPS origin, and configure HTTPS at a reverse proxy. Production cookies require HTTPS. Use a dedicated MySQL runtime user limited to SELECT, INSERT, UPDATE, and DELETE on this database; run initial setup separately with a privileged account. Turn off `SEED_DEMO` after development setup. Database credentials remain server-side and `.env` is ignored by Git.

## Project layout and code flow

```text
src/
  main.jsx                React entry point and global styles
  app/
    features/             One folder per menu area: attendance, leave, team, etc.
    layout/               Sidebar and application shell
    shared/               Reusable cards, tables, fields, and dialogs
    navigation.js         Menu labels and role-based visibility
  api/
    services/             API methods grouped by business area
    request.js            Shared same-origin API transport
server/
  index.js                Local Express listener
  app.js                  API routes and middleware
  domain.js               Validation, leave rules, and permissions
  db.js                   MySQL/TiDB connection pool
  setup.js, migrate.js    Database setup and migrations
  tests/                  Server and domain tests
api/index.js              Vercel serverless API entry point
database/schema.sql       Initial database schema
docs/                     Deployment and project guides
scripts/                  Setup, demo, verification, and doc generation
compose.yaml              Optional local MySQL service
```

To make a change, start in the matching folder under `src/app/features/`, such as `features/attendance/` or `features/leave/`. Put browser API methods in the matching module under `src/api/services/`. The shared request wrapper is `src/api/request.js`; matching server endpoints and SQL are in `server/app.js`, validation and business rules are in `server/domain.js`, and tables are in `database/schema.sql` and `server/migrations.js`. See [docs/project-guide.md](docs/project-guide.md) for the full request flow and a detailed file map.

## API

All protected endpoints require an HTTP-only session cookie obtained at login. Mutations require `X-Requested-With: DarvinerOne`. The React client handles both. Login is rate-limited. Credentials are hashed with bcrypt; random session tokens are hashed in MySQL and expire after six minutes without use. The browser also signs out after six minutes without user activity. Roles and account status are read from MySQL on every request.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | MySQL connectivity check |
| POST | /api/auth/login | Email/password sign-in |
| POST | /api/auth/logout | Revoke current session |
| GET | /api/auth/me | Current employee |
| GET, POST | /api/employees | List scoped employees / admin creation |
| PUT, DELETE | /api/employees/:id | Edit employee / admin deletion |
| POST | /api/employees/:id/reset-password | Admin sets a new password and revokes the employee's existing sessions |
| GET | /api/attendance | Scoped attendance records |
| POST | /api/attendance/check-in | Check in once per Indian calendar day |
| POST | /api/attendance/check-out | Check out once |
| GET, POST | /api/leaves | Scoped requests / apply for own leave |
| PATCH | /api/leaves/:id/decision | Approve or reject a pending request |
| GET | /api/leaves/:id/document | Download authorized supporting document |
| GET, POST | /api/holidays | List holidays / admin creation |
| GET, POST | /api/payslips | List own slips (admin sees all) / admin PDF upload |
| GET | /api/payslips/:id | Fetch authorized PDF |
| GET, POST | /api/tickets | List scoped issues / raise an issue |
| PATCH | /api/tickets/:id | Manager/admin resolve or reopen |
| GET | /api/reports/attendance?month=YYYY-MM | Scoped monthly attendance |
| GET | /api/reports/leaves?month=YYYY-MM | Scoped overlapping leave requests |

Employees see their own data. Each employee can see their assigned manager on the dashboard and profile. Admins assign an active manager from the same department when creating an employee; Admins can edit manager assignment, accounts, access, and balances. Managers see departmental records and edit basic details for employees in their department. Admins can reset passwords, but cannot view existing passwords; resetting one replaces its hash and signs that account out of active sessions. Salary PDFs are restricted to their owner and administrators. Self-approval and changing your own access are blocked. Deleting an employee permanently deletes their related records, with a confirmation in the UI. Deleting a manager clears the manager assignment on direct reports.

Leave calculations exclude weekends and holidays; requests cannot start or end on a weekend. Sick leave exceeding three working days requires a supporting PDF. The original monthly cap of 18 paid working days is retained; excess days are LOP. Approvals recheck the available balance and monthly allowance inside a transaction, and deduct the balance exactly once. PDF uploads are limited to 5 MB and stored in MySQL. The browser transfers PDFs in authenticated chunks small enough for Vercel Hobby request/response limits, then downloads in chunks as well. Reports download as CSV readable by Excel, with spreadsheet formula escaping.

## Data and verification notes

The previous application stored data only in each browser's localStorage. That data is not automatically imported into MySQL. Back it up separately if you need existing browser records; the new application never trusts browser-supplied roles or sessions.

Automated tests cover working days, monthly paid/LOP allocation, input validation, role scope, and unauthenticated HTTP requests. Full database-backed workflow verification requires a running MySQL instance and `db:setup`. The setup files do not install MySQL itself. Use local setup only with development data; production payroll and health documents need operational access controls, backups, and retention appropriate to your organization.
