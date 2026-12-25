# Darviner One — End-to-End Project Guide

This guide describes the code and hosted system in this checkout as reviewed on **14 December 2026**. It covers how the browser UI, Express API, TiDB database, Git repository, and Vercel deployment fit together, and points to the files where each part is implemented.

> **Secrets:** this guide deliberately excludes passwords, database passwords, session tokens, and the private TiDB claim URL. For the local cloud-demo connection, see the ignored `.env.demo` and `.env.vercel` files. For production values, use **Vercel → darvinerone → Settings → Environment Variables**. Keep `demo-database.json` private; it contains the temporary database claim information.

## 1. What the application does

Darviner One is an HR leave and attendance application. It has three account roles:

- **Employee:** sees their own profile, attendance, leave, payslips, and tickets; can check in/out, apply for leave, and raise tickets.
- **Manager:** has employee features plus team visibility, leave approvals, monthly reports, ticket status management, and permission to edit basic details for employees in their department.
- **Admin:** can manage employee accounts and managers, reset passwords, set leave balances and account status, manage holidays, upload payslips, and access organization-wide views and reports.

The production site is [https://darvinerone.vercel.app](https://darvinerone.vercel.app). The production API is served from that same origin under `/api`; the live health endpoint is `/api/health`.

## 2. Architecture at a glance

```mermaid
flowchart LR
  Browser[Browser: React UI]
  Client[src/api/client.js: same-origin fetch]
  Vite[Vite dev server and proxy]
  Ver[Production Vercel routing]
  Handler[api/index.js: Express handler]
  Express[server/app.js: routes, sessions, validation, access rules]
  Domain[server/domain.js: schemas, scopes, leave calculations]
  Pool[server/db.js: mysql2 connection pool and transactions]
  DB[(TiDB Cloud: MySQL protocol)]
  Browser --> Client
  Client -->|local /api proxy| Vite
  Vite -->|127.0.0.1:3001 or demo :3002| Express
  Client -->|production /api/*| Ver
  Ver --> Handler --> Express
  Express --> Domain
  Express --> Pool -->|TLS| DB
```

There is no separate frontend API hostname in production. The React app calls relative URLs such as `/api/leaves`; the browser sends the same-origin HTTP-only session cookie. Vercel hosts the built static frontend and invokes the Express app as a serverless function for API requests. TiDB is a separate managed database reached through the MySQL protocol over verified TLS.

### One request, end to end

1. `src/main.jsx` mounts the React `App` component in `index.html`.
2. A feature page calls its domain method from `src/api/services/`.
3. The domain method uses `api()` from `src/api/request.js` to send JSON to the relative `/api/...` URL with `credentials: "same-origin"` and `X-Requested-With: DarvinerOne`.
4. In local development Vite proxies `/api` to Express. In production `vercel.json` rewrites `/api/*` to `api/index.js`.
5. `api/index.js` exports `app` from `server/app.js`; it does not open its own network listener on Vercel.
6. Express applies security headers and request-origin checks. Protected routes load the session and current employee from TiDB.
7. Route validation and permission checks run before SQL. Parameterized MySQL statements read or write records; multi-step operations use `transaction()`.
8. The server returns JSON (or a CSV/PDF download flow). React refreshes the view and displays a success/error state.

## 3. Repository map

| Path | Responsibility |
|---|---|
| `index.html` | Browser document and React root element. |
| `src/main.jsx` | React entry point; mounts `App` and imports global and app styles. |
| `src/app/App.jsx` | Session lifecycle, shared data refresh, page selection, and wiring between feature pages and actions. |
| `src/app/navigation.js` | Menu labels and role-based menu visibility. |
| `src/app/layout/AppShell.jsx` | Sidebar, top bar, loading state, and shared page frame. |
| `src/app/shared/ui.jsx` | Reusable buttons, badges, cards, tables, fields, modal frame, profile card, and search/filter controls. `formData.js` contains the shared form reader. |
| `src/app/features/attendance/AttendancePage.jsx` | Attendance table, date filter, and check-in/out actions. |
| `src/app/features/dashboard/DashboardPage.jsx` | Dashboard summary, daily attendance actions, leave summary, and holidays. |
| `src/app/features/leave/` | Leave requests, attachment downloads, approvals, and the leave request form. |
| `src/app/features/holidays/` | Holiday calendar, admin add-holiday action, and holiday form. |
| `src/app/features/team/` | Team table, employee actions, employee form, and password reset form. |
| `src/app/features/payslips/` | Salary slip table, filtering, downloads, admin upload entry, and upload form. |
| `src/app/features/reports/ReportsPage.jsx` | Month selection and attendance/leave report downloads. |
| `src/app/features/tickets/` | Issue ticket list, manager/admin resolution actions, and ticket form. |
| `src/app/features/profile/ProfilePage.jsx` | Signed-in employee profile page. |
| `src/app/features/dialogs/ModalHost.jsx` | Shared modal routing and submission coordination; each feature folder owns its form fields. |
| `src/app/Login.jsx` | Login form and login request state. |
| `src/app/styles.css` | Additional responsive and interaction styles for the React app. |
| `src/styles.css` | Main design system and layout styles: colors, sidebar, cards, tables, controls, dialogs, and breakpoints. |
| `src/api/request.js` | Shared same-origin fetch wrapper and API error handling. |
| `src/api/services/` | Domain API methods grouped into auth, attendance, employees, holidays, leave, payslips, PDF uploads, reports, and tickets. |
| `src/api/client.js` | Compatibility exports plus PDF/CSV download helpers. |
| `server/app.js` | Express application, middleware, authentication/session lifecycle, API routes, authorization, database queries, and error handling. |
| `server/domain.js` | Zod request schemas, HTTP error helper, data visibility scopes, manager rules, leave date and balance calculations, India-local clock. |
| `server/db.js` | MySQL/TiDB connection settings, pool creation, Vercel pool attachment, and transaction helper. |
| `server/migrations.js` | Repeatable migrations for ticket priority, employee manager relation, and PDF chunk/reference columns and tables. |
| `server/migrate.js` | Runs additive migrations against the configured database without seeding or resetting accounts. |
| `server/setup.js` | Initial schema creation, safe migrations, optional demo data seeding, and optional admin provisioning. |
| `server/seedData.js` | Development sample employees, holidays, and attendance rows. |
| `server/provisionAdmin.js` | Hashes and inserts/updates the configured admin account; changing a password revokes that account's sessions. |
| `server/requestOrigin.js` | Allows the configured local origin and exact Vercel-provided deployment hostnames for mutations. |
| `server/databaseErrors.js` | Maps common MySQL connection/setup failures to actionable local-development messages. |
| `database/schema.sql` | Initial table definitions, indexes, enum values, and foreign-key relationships. |
| `api/index.js` | Vercel serverless entry point that exports the Express app. |
| `vercel.json` | Vercel build output, API function settings, and `/api`/SPA rewrites. |
| `vite.config.js` | React plugin and local `/api` proxy target. |
| `compose.yaml` | Optional local MySQL service for development. |
| `scripts/dev-demo.js` | Starts local Vite and Express processes pointed at the hosted demo DB. |
| `scripts/provision-demo.js` | Creates the temporary TiDB demo and writes private ignored connection files. |
| `scripts/export-vercel-env.js` | Creates ignored `.env.vercel` from the hosted DB settings, excluding setup-only admin credentials. |
| `scripts/configure-vercel-env.js` | Checks the linked Vercel project/team IDs and securely pipes database variables into Vercel Production secrets. |
| `scripts/verify-demo.js` | Cloud integration workflow: login, roles, attendance, leave, PDF, tickets, reports, and logout. |
| `scripts/verify-browser-demo.js` | Browser checks for desktop login, mobile navigation, and cross-session data updates. |
| `server/tests/*.test.js` | Unit-level domain, API security, origin, database-error, and migration tests. |
| `README.md` | Short project overview and local development/API reference. |
| `docs/deployment.md` | Hosting, cloud demo, operation, and deployment instructions. |
| `docs/project-guide.md` | This detailed end-to-end reference. |

Feature pages and their API methods now live in matching areas under `src/app/features/` and `src/api/services/`. Historical guides are kept under `docs/archive/` and describe the earlier vanilla JavaScript backend; they are reference material only.

## 4. UI screens and design

### Navigation and screens

Navigation state and page composition are controlled by `App.jsx`; the project does not use a separate client-side router. `navigation.js` defines the menu labels and which entries each role can see. Feature page components live under `src/app/features/`.

| Screen | What it shows/does | Who sees it |
|---|---|---|
| Dashboard | India-local date, department, assigned manager for employees, check-in/out controls, leave balance, pending leave count, attendance count, team count, recent leave, holidays. | All roles; displayed data is already scoped by the API. |
| Attendance | Searchable/date-filtered attendance table and check-in/out controls. | All roles, with Admin/all, Manager/department, Employee/self rows. |
| Leave Management | User's own applications, working-day count, paid/LOP split, status, reason, and attachment download. Apply Leave opens a modal. | All roles; own requests only in this screen. |
| Leave Approvals | Pending leave requests with supporting-document download and Approve/Reject actions. | Admin and Manager. API still checks same-department/employee rules. |
| Team | Employee roster, department, assigned manager, role, leave balance, status, and profile. Admin can add/edit/reset password/delete; managers can edit basic data for eligible employees. | Admin and Manager. Employees do not see this menu. |
| Salary Slips | Search/month filter and authorized PDF download. Admin has the upload action. | All roles; Admin sees all, other roles only their own slips. |
| Holidays | Company holiday calendar; Admin can add a holiday. | All roles read; Admin writes. |
| Issue Tickets | Create a ticket with subject, description, and priority (Low, Medium, High, Normal); staff can resolve/reopen in scope. | All roles. |
| Reports | Choose month and download attendance or leave CSV for the authorized scope. | Admin and Manager. |
| My Profile | Displays the signed-in employee profile and assigned manager. | All roles. |

“Team” is the single employee-list menu. There is no duplicate Employees menu. The Actions column contains only actions allowed for the current user and row: profile, reset password, edit, delete, leave document download, or leave approve/reject.

### Visual system and interaction

- Main colors are defined as CSS variables in `src/styles.css`: indigo primary (`#4f46e5`), dark navy sidebar (`#111827`), pale gray page background (`#f6f7fb`), white cards, dark text, and muted secondary text.
- Desktop layout uses a fixed left sidebar and a sticky white header. Content is grouped into rounded cards, data tables, status badges, and compact action buttons.
- At widths below 760 px the sidebar becomes an off-canvas menu, content loses the sidebar offset, stats/forms become single-column, and table containers can scroll horizontally. Below 900 px dashboard grids reduce columns.
- Forms use shared `Field`, `Button`, `Card`, `Table`, `Badge`, and `Modal` components. Modal focus uses `preventScroll`; Escape and backdrop click close it. Validation/save errors and success notices are rendered by the app.
- App data refreshes after successful writes, on window focus, and every 10 seconds while the document is visible. Polling pauses while a form is busy or a modal is open so it does not replace in-progress form state.
- Browser dates used for attendance and dashboard calculations are normalized to `Asia/Kolkata`.

### React state and boot flow

1. On startup, `App` calls `services.me()` to validate the existing session cookie.
2. Without a valid session, the login form calls `services.login()` and displays API errors inline.
3. After login, `refresh()` fetches employees, attendance, leaves, holidays, payslips, and tickets in parallel, then refreshes the current user profile.
4. Navigation changes the active `page` state and resets search/month filters; opening a modal stores its type and selected record in `modal` state.
5. `act()` marks the app busy, calls an API service, closes the dialog on success, reloads current data, and shows a short-lived notice. A 401 clears the user/session UI.
6. Logout calls the API, clears the server session, clears client data, and returns to the login view.

## 5. Backend, API, and permissions

### Shared backend middleware

`server/app.js` creates Express, disables the `X-Powered-By` header, enables Helmet security headers, parses JSON up to 8 MB, and reads cookies. Mutating `/api` requests must have an approved `Origin` and the `X-Requested-With: DarvinerOne` header. `/api/health` performs `SELECT 1` and returns database status. Unknown API paths return 404. The final error handler maps validation, conflict, authorization, missing database, and database connection errors to JSON responses.

Login is rate limited to 20 attempts per 15 minutes per limiter key. Passwords are bcrypt hashes (work factor 12). The random session token is sent only as an HTTP-only, same-site strict cookie; only its SHA-256 hash is stored in SQL. Production cookies are `Secure`, sessions use a rolling six-minute expiry, and every protected request reloads the employee and role from SQL. The browser signs out after six minutes without user activity. Password resets delete all sessions for the target account.

### API catalog

Every route below is prefixed with `/api`. Except health/login/logout, routes require a valid session. Mutating calls must include the app's custom request header and valid same-origin request.

| Method and path | Purpose | Access/scope |
|---|---|---|
| `GET /health` | Check API-to-database connectivity. | Public, returns status only. |
| `POST /auth/login` | Check email/password, create session cookie. | Public; rate limited. |
| `POST /auth/logout` | Delete current session and clear cookie. | Session optional; idempotent logout behavior. |
| `GET /auth/me` | Return current employee profile. | Signed in. |
| `GET /employees` | List employee fields and manager name. | Admin: all; Manager: department; Employee: self. Password hashes are never selected for this response. |
| `POST /employees` | Create an account and bcrypt hash its initial password. | Admin only; Employee role requires a valid active same-department manager. |
| `PUT /employees/:id` | Edit employee details. | Admin: full employee fields except password; Manager: basic fields for employees in own department. Manager cannot alter role, department, status, balance, or manager assignment. |
| `POST /employees/:id/reset-password` | Replace a password hash and revoke sessions. | Admin only; password length 12–72. Existing password cannot be read. |
| `DELETE /employees/:id` | Delete employee and cascade dependent records. | Admin only; cannot delete own account. A deleted manager's direct reports have manager assignment set null. |
| `GET /holidays` | List holidays. | Any signed-in user. |
| `POST /holidays` | Add unique calendar holiday. | Admin only. |
| `GET /attendance` | List attendance records. | Admin: all; Manager: department; Employee: self. |
| `POST /attendance/check-in` | Create today's attendance row using India time. | Any signed-in user; unique employee/date prevents duplicate check-in. |
| `POST /attendance/check-out` | Set checkout time on today's open row. | Own account; returns conflict if not checked in/already checked out. |
| `GET /leaves` | List requests and metadata, not PDF contents. | Admin: all; Manager: department; Employee: self. |
| `POST /leaves` | Apply for own leave, calculate workdays and reserve request. | Any signed-in user; date, overlap, balance, attachment rules validated. |
| `PATCH /leaves/:id/decision` | Approve or reject one pending leave. | Admin or the requester's same-department manager; cannot decide own request. Rechecking/deduction is transactional. |
| `GET /leaves/:id/document` | Fetch authorized supporting PDF or one of its chunks. | Same scope as leave row; query `chunk=meta` then `chunk=0...`. |
| `GET /payslips` | List payslip metadata. | Admin: all; other roles: own records. |
| `POST /payslips` | Upload a PDF for an employee and month. | Admin only; unique employee/month pair. |
| `GET /payslips/:id` | Fetch authorized payslip PDF or one chunk. | Admin or owner; query `chunk=meta` then `chunk=0...`. |
| `POST /pdf-uploads` | Start a temporary PDF upload; returns UUID. | Signed in; `payslip` purpose requires Admin. Max five unfinished uploads/user, aged uploads are cleaned after two hours. |
| `POST /pdf-uploads/:id/chunks` | Store/retry one base64 chunk. | Upload owner; validates index and base64 padding. |
| `POST /pdf-uploads/:id/complete` | Ensure all chunks form a valid PDF and mark upload complete. | Upload owner. |
| `GET /tickets` | List issues and owner names. | Admin: all; Manager: department; Employee: self. |
| `POST /tickets` | Raise issue with subject, description, priority. | Any signed-in user. Priorities are Low, Medium, High, Normal; default Normal. |
| `PATCH /tickets/:id` | Set Open/Resolved. | Admin or Manager, within the role's scope. |
| `GET /reports/attendance?month=YYYY-MM` | Return scoped monthly attendance records. | Admin or Manager. |
| `GET /reports/leaves?month=YYYY-MM` | Return scoped leave requests that overlap that month. | Admin or Manager. PDF data is omitted. |

The scope rule lives in `server/domain.js`: Admin maps to all rows, Manager maps to matching department, and Employee maps to matching employee ID. `canManage()` additionally restricts managers to employee accounts in their department. The UI hides unavailable controls for convenience; the API repeats authorization checks and is the security boundary.

## 6. Core workflows and business rules

### Login and sessions

The server normalizes email to lowercase, fetches the account, compares bcrypt hash, and rejects inactive accounts. It removes the prior cookie's session if present, deletes expired sessions, creates a cryptographically random 32-byte token, stores only the SHA-256 hash with a six-minute expiration, and returns the raw token as an HTTP-only cookie. Each protected API call hashes the presented token, joins `sessions` to `employees` so changed roles/status apply immediately, and moves the session expiry forward six minutes.

### Employee creation and manager assignment

Admin submits ID, name, email, initial password, department, role, status, balance, and profile fields. For Employee accounts, a manager must be selected. The backend locks/validates that manager: role is Manager, status is Active, department matches, and manager is not the employee. Password is hashed before insert. Manager name is joined from `employees` and returned for the Team, dashboard, and profile UI.

### Attendance

The backend derives date/time in `Asia/Kolkata`; it does not trust a browser-provided timestamp. `UNIQUE(employee_id,date)` allows at most one row per person/day. Checkout only updates a row whose checkout still equals `--`.

### Leave calculation and decision

1. Validate leave type, exact calendar dates, reason, and optional PDF reference.
2. Lock the current employee record and load company holiday dates.
3. `workingDates()` rejects reversed ranges and spans over 366 days, then excludes Saturday, Sunday, and holiday dates. A request may not begin or end on a weekend.
4. Reject overlaps with an existing Pending or Approved request.
5. `allocateLeave()` applies the monthly allowance: at most 18 paid workdays per employee/month across approved and proposed leave. Remaining request days are LOP (loss of pay).
6. On application, the request is saved as Pending and current balance is checked. Sick leave longer than three working days requires a supporting PDF.
7. On approval, a DB transaction locks employee and leave, verifies the request is still Pending, recalculates allocation against current approved leave, deducts paid days once, updates paid/LOP values, and marks Approved. Reject marks Rejected without a balance deduction.

### PDF storage and Vercel request limits

The browser accepts only `application/pdf` files up to 5 MiB. A PDF's base64 representation is larger than its original bytes, so the client slices it into at most three 3,000,000-character chunks. It sends start, each chunk, then complete API calls. The server checks the PDF signature and assembles the chunks temporarily to validate the full document. Completed data remains in `pdf_upload_chunks`; `leaves.document_upload_id` or `payslips.document_upload_id` links the business record to the retained upload. File bytes are not stored in a single TiDB row, avoiding its maximum row-entry size and Vercel Hobby per-request payload cap. No S3/Blob service is used.

For download the browser first requests `?chunk=meta`, fetches each authorized chunk, joins base64 in the browser, and saves a PDF. Old records with inline `documentData`/`data` remain readable through the legacy path. Unlinked uploads older than two hours are deleted when another upload starts; linked PDFs are retained with their leave/payslip record.

### Tickets, reports, and CSV

Ticket rows default to Normal priority and Open status. Managers/admins can change status within their scope; employees can create and view scoped tickets. Reports run by a validated `YYYY-MM` month. Leave reports include requests whose dates overlap that month. CSV export is built in the browser, quotes/escapes cells, prefixes formula-like leading characters to reduce spreadsheet formula injection risk, and adds a UTF-8 BOM for spreadsheet compatibility.

## 7. Database and data relationships

The app uses TiDB Cloud, a MySQL-compatible database. `server/db.js` uses `mysql2/promise`; SQL values are parameterized. Production pool size is 3 by default (or `DB_POOL_SIZE`), with connection keepalive and Vercel pool lifecycle attachment. TLS certificate verification is enabled when `DB_SSL=true`. `transaction(fn)` obtains one connection, starts a transaction, commits on success, rolls back on error, and always releases the connection.

```mermaid
erDiagram
  EMPLOYEES ||--o{ SESSIONS : authenticates
  EMPLOYEES ||--o{ ATTENDANCE : records
  EMPLOYEES ||--o{ LEAVES : requests
  EMPLOYEES ||--o{ PAYSLIPS : receives
  EMPLOYEES ||--o{ TICKETS : raises
  EMPLOYEES o|--o{ EMPLOYEES : manager_of
  EMPLOYEES ||--o{ PDF_UPLOADS : uploads
  PDF_UPLOADS ||--|{ PDF_UPLOAD_CHUNKS : contains
  PDF_UPLOADS o|--o| LEAVES : attachment_reference
  PDF_UPLOADS o|--o| PAYSLIPS : attachment_reference
```

| Table | Main data and constraints |
|---|---|
| `employees` | Primary key `id`; unique email; bcrypt `password_hash`; role/status enums; department, balance, profile details; nullable `manager_id` references another employee with `ON DELETE SET NULL`. |
| `sessions` | SHA-256 token hash primary key, employee FK (`ON DELETE CASCADE`), UTC expiry plus expiry index. No raw session token is stored. |
| `holidays` | Auto ID, unique date, name. |
| `attendance` | Employee FK, date, Present/Late/Absent status, check-in/out; unique `(employee_id,date)`. |
| `leaves` | Employee FK, leave type, date range, total/paid/LOP days, Pending/Approved/Rejected status, reason, PDF name and legacy inline data, nullable chunk-upload reference. |
| `payslips` | Employee FK, `YYYY-MM` month, filename, legacy inline data, nullable chunk-upload reference; unique `(employee_id,month)`. |
| `tickets` | Employee FK, subject, description, priority enum, Open/Resolved status, timestamp. |
| `pdf_uploads` | UUID, uploader employee FK, leave/payslip purpose, filename, number of chunks, completion/link flags, creation time/index. |
| `pdf_upload_chunks` | `(upload_id,chunk_index)` primary key; chunk data; upload FK cascades on deletion. |

Document reference columns are application-level references; the chunk table itself has a foreign key to its upload parent. Legacy inline PDF columns remain for backward compatibility. Deleting an employee cascades their attendance, leave, payslip, ticket, session, and owned-upload rows; manager references to them are set null.

### Database creation and migrations

- `npm.cmd run db:setup` creates/uses `DB_NAME`, executes `database/schema.sql`, runs safe migrations, and can seed demo data if `SEED_DEMO=true`.
- `npm.cmd run db:migrate` runs only idempotent additive migrations. It does not reseed employees or reset passwords.
- `npm.cmd run db:demo:migrate` is the same migration command using `.env.demo`.
- Migration functions check `INFORMATION_SCHEMA` before adding ticket priority, manager relation, and document reference columns. PDF staging tables use `CREATE TABLE IF NOT EXISTS`.
- Admin setup is separate from normal production requests. `ADMIN_PASSWORD` is a setup-only variable; do not add it to the Vercel runtime. `provisionAdmin()` updates the configured admin bcrypt hash and invalidates admin sessions when setup is deliberately rerun.
- `SEED_DEMO=true` inserts sample people/holidays/attendance with `INSERT IGNORE`; existing seeded accounts are not overwritten. Existing demo account passwords are therefore not changed merely by rerunning setup.

### Production database settings (names only)

The current cloud database is the temporary TiDB demo. Its non-secret settings are:

| Setting | Current value |
|---|---|
| `DB_HOST` | Private hosted TiDB endpoint; see ignored local configuration and Vercel Production settings. |
| `DB_PORT` | `4000` |
| `DB_NAME` | `darviner_one` |
| `DB_USER` | Stored in ignored `.env.demo`/`.env.vercel` and Vercel Production settings. |
| `DB_PASSWORD` | Secret; see local ignored file or Vercel Production environment settings. |
| `DB_SSL` | `true` |
| `DB_POOL_SIZE` | `3` |

The replacement temporary TiDB instance expires **13 January 2027** unless claimed in TiDB Cloud. Its private claim information is in ignored `demo-database.json`. The expired instance's connection files and claim metadata are preserved under ignored `.expired-demo-data/`. Claim the replacement before expiration or move to a permanent database and update Vercel Production environment variables, then redeploy.

## 8. Running locally

### Local MySQL mode

Requirements: Node 24 is the repository's declared engine; local MySQL 8+ or Docker Desktop; PowerShell commands use `npm.cmd` on Windows.

1. `npm.cmd install`
2. `Copy-Item .env.example .env` and edit DB host/port/user/password, exact `APP_ORIGIN`, admin email, and a 12+ character setup password. Never commit `.env`.
3. Optionally start MySQL using Docker: `docker compose up -d --wait`.
4. `npm.cmd run db:setup`
5. `npm.cmd run dev`
6. Open `http://127.0.0.1:5173`. Vite's `/api` proxy forwards to Express at `http://127.0.0.1:3001`.

Use the same host spelling in `APP_ORIGIN` and browser URL; `localhost` and `127.0.0.1` count as different origins.

### Cloud-demo mode

1. Confirm private `.env.demo` exists and is current (it contains cloud DB secrets).
2. `npm.cmd run dev:demo`
3. Open `http://127.0.0.1:5175`; its Vite proxy and Express API use port 3002 and the TiDB demo database.

This mode writes to the hosted DB. Avoid changing/deleting real demo records. The integration script creates temporary test accounts and cleans them up.

### Useful scripts

| Command | Effect |
|---|---|
| `npm.cmd run check` | Node test suite plus Vite production build. |
| `npm.cmd run test:demo` | Real TiDB workflow through the exported Vercel Express handler; needs `.env.demo`. |
| `npm.cmd run test:browser:demo` | Playwright/Edge desktop/mobile and multi-session checks; needs `dev:demo` running. |
| `npm.cmd run build` | Build static site to `dist/`. |
| `npm.cmd start` | Start standalone Express; production mode also serves `dist/`. |
| `npm.cmd run db:setup` | Initialize the configured local DB and optional demo/admin accounts. |
| `npm.cmd run db:migrate` | Apply safe local schema migrations. |

At the time this guide was written, 16 unit/API/migration tests and the cloud workflow (including 5 MiB PDF transfer) had passed. These are documented verification results, not a guarantee that a future database/account remains unchanged.

## 9. Vercel production and deployment

### Current production layout

- Vercel project: **`darvinerone`** in the account's personal project scope.
- Public production URL: **https://darvinerone.vercel.app**.
- SPA files: Vite build output `dist/`.
- API: `api/index.js` exports Express; `vercel.json` sends `/api/*` to this handler and other app paths to `index.html`.
- Database: TiDB Cloud, configured only through Vercel Production environment secrets (and ignored local `.env.vercel`).
- Vercel deployment protection: SSO was disabled at the user's request so this production URL is public. App-level login and role permissions still apply.
- Production `/api/health` and `/` were confirmed to return HTTP 200; health returned `{"status":"ok","database":"connected"}`.
- At deployment, the Vercel project runtime selector showed Node 26.x while `package.json` declares Node 24.x. The deployed API/build passed its health check. Align the Vercel project Node setting with the package engine and redeploy when convenient to keep environments consistent.

### Vercel project configuration

`vercel.json` defines Vite framework, `npm run build`, output `dist`, a 30-second API function duration, an API rewrite, and SPA fallback. `package.json` lockfile pins exact dependency resolution. Vercel gets `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL`; `server/requestOrigin.js` allows these exact HTTPS origins rather than trusting arbitrary forwarded host headers. `NODE_ENV=production` makes session cookies secure.

Production environment variables required by the API are `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SSL`; `DB_POOL_SIZE` is optional (configured as 3). `DB_SSL_CA` is optional if the provider needs a CA override. Do not configure `ADMIN_PASSWORD` or `SEED_PASSWORD` as runtime environment variables.

### Deploying a future code update

1. Inspect changes first: `git status`, `git diff`, and `git diff --cached`.
2. Run `npm.cmd run check`; for database-touching changes, run the appropriate migration and integration workflow against a safe database.
3. Commit only intended source changes. Example: `git add <files>`, `git commit -m "Describe the change"`.
4. `git push origin main` publishes code to GitHub, **but GitHub automatic deployment is not currently connected to this Vercel project**.
5. Deploy the reviewed working tree with the Vercel CLI: `vercel deploy --prod --yes` from the linked checkout. Ensure Vercel CLI is signed into the correct account/project first. Never include `.env*` or `demo-database.json` in a deployment or Git commit.
6. Check `https://darvinerone.vercel.app/` and `/api/health`; then exercise login and role-specific workflows.

The current checkout is on Git branch `main` with remote `origin` pointing at `https://github.com/Shivabasava-Gonemmanavar/darvinerOne.git`. The current repo status includes a large set of staged and unstaged application changes; review both staged and unstaged diffs before committing. The last production deploy in this workspace was a direct Vercel CLI deploy, not a GitHub-triggered deployment. A later Git push alone will not update the live site unless Vercel Git integration is configured.

### Secret handling

- `.env`, `.env.demo`, `.env.vercel`, `.vercel/`, and `demo-database.json` are ignored by Git. Check `.gitignore` before adding configuration files.
- `.env.demo` is used by local cloud-demo commands; `.env.vercel` is the DB-only subset for Vercel.
- `scripts/configure-vercel-env.js` checks the linked project/team ID and streams environment values to Vercel CLI over stdin rather than printing or adding secret values to CLI arguments.
- Do not paste DB passwords, Vercel tokens, cookies, or the TiDB claim link into code, screenshots, issues, or this guide. If any secret has been exposed, rotate it at its provider and update Vercel.

## 10. Git workflow and current checkout

Git records snapshots, not live database rows. `.gitignore` excludes dependencies/build output and sensitive `.env*`, `.vercel/`, and TiDB metadata. `origin` is the GitHub source remote and `main` is the current branch.

Useful commands:

```powershell
git status
git diff                 # unstaged changes
git diff --cached        # staged changes
git add <intended-files>
git commit -m "Explain the change"
git push origin main
```

The application source in this checkout has a substantial set of staged additions/deletions plus additional modifications. Do not run `git add -A` or commit blindly: inspect both diffs and include only the files you intend to preserve. The production deploy was uploaded from the local Vercel-linked checkout. GitHub is the code remote, but automatic Git-to-Vercel deployment was not set up at last verification.

## 11. Operational limits and troubleshooting

- **Health endpoint says DB unavailable:** verify Vercel Production `DB_*` values, TiDB instance state/expiry, TLS, and database availability. Do not print password values while debugging.
- **Access denied:** confirm DB username and password pair from TiDB, and that the DB user has access to `darviner_one`.
- **Timeout or name resolution error:** check host/port and network connectivity; TiDB host is not local `localhost`.
- **Login says invalid credentials:** account may be inactive or password may have been reset. An Admin can set a new password from Team; reset revokes the target's active sessions.
- **Signed out after being idle:** sign in again; the browser signs out after six minutes without user activity.
- **401 from an expired session:** sign in again; server sessions expire after six minutes and status is checked on each request.
- **403 on a mutation:** browser Origin must match the configured exact origin and frontend must send `X-Requested-With: DarvinerOne`; API role restrictions also apply.
- **Duplicate check-in, email, holiday, or payslip month:** database uniqueness constraints reject duplicates; inspect existing row before retrying.
- **PDF upload stuck:** retry/finish upload; only five unlinked in-progress uploads per account are allowed at a time, and unlinked uploads older than two hours are cleaned on the next upload start.
- **Leave rejected by validation:** check date format, range order, weekend endpoints, overlap with pending/approved leave, holidays, remaining balance, and the sick-leave attachment rule.
- **Old browser localStorage records missing:** data from the old localStorage-only application was not automatically imported into TiDB. Export/back up it separately before any manual import.
- **Temporary database ending:** claim the existing TiDB instance before its expiry or migrate to a permanent managed DB, apply schema, set Vercel production variables, and redeploy.
- **Workbench compatibility:** TiDB speaks the MySQL protocol; Workbench can connect but TiDB notes some Workbench features may not fully match TiDB. Use TLS and select the TiDB connection host/port/user/password.

## 12. Code-reading path

For a guided tour, read the active code in this order:

1. `package.json` - scripts, runtime engine, and dependencies.
2. `index.html` -> `src/main.jsx` - browser entry.
3. `src/app/App.jsx` - session lookup, refresh, shared state, and page composition.
4. `src/app/navigation.js` and `src/app/layout/AppShell.jsx` - menu entries, role visibility, and sidebar shell.
5. `src/app/features/` - read the feature folder matching the section you want to change.
6. `src/api/services/` and `src/api/request.js` - domain API methods and shared browser-to-API transport.
7. `vercel.json` + `api/index.js` - production request routing and Express entry.
8. `server/app.js` - security middleware, login/session, route implementation, authorization, errors.
9. `server/domain.js` - request schemas, permission scope, manager checks, leave calculations.
10. `server/db.js` - TLS/pool/transactions.
11. `database/schema.sql` -> `server/migrations.js` -> `server/setup.js` - tables, upgrades, initial setup.
12. `server/tests/` and `scripts/verify-demo.js` - expected rules and end-to-end integration evidence.
13. `docs/deployment.md` - deployment operations; `.gitignore` and this guide for repository/secrets orientation.
This guide documents the active code paths and intended behavior; the source files remain the final authority if code changes after the guide's review date.
