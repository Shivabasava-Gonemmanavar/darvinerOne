# Vercel demo deployment

## Live deployment

The application is deployed at **https://darvinerone.vercel.app** in the `darvinerone` project. React, `/api/*` functions, secure login cookies, and the hosted TiDB database are connected. The Vercel database credentials are production environment secrets; local `.env` and cloud claim files are excluded from the upload. Vercel SSO protection is disabled so visitors can open the app without a Vercel account.

This was a direct CLI deployment. The linked checkout can publish a future production release with `vercel deploy --prod --yes` after signing into the Vercel CLI.

This repo deploys React static files and Express `/api/*` endpoints to one Vercel project. The database is a separate hosted MySQL-compatible service. The supplied demo uses TiDB (Apache-2.0 open-source database engine) over verified TLS. Your local MySQL database remains separate and unchanged.

## Prepared cloud demo

The replacement TiDB Cloud Zero instance expires **13 January 2027** unless claimed before expiry. The provider applies demo usage quotas. The instance credentials live only in ignored `.env.demo`; the private claim link and exact expiry are in ignored `demo-database.json`. Open the claim link to keep the database in your TiDB Cloud account beyond its temporary lifetime. Do not upload that JSON or the ignored `.expired-demo-data/` backup to Git or share claim details publicly.

The cloud database already has the schema and demo users. The requested admin login is `admin@company.com` with the unchanged password `Admin@123456`. Demo employee `rahul@company.com`, manager `priya@company.com`, and employee `arun@company.com` use the same demo password. Priya, Rahul, and Arun share Engineering for approval demonstrations. The original local database's manager department is not modified.

## Deploy from the Vercel dashboard

1. Push this source to your Git repository. `.env`, `.env.demo`, `.env.vercel`, and `demo-database.json` are ignored and must stay out of the repository.
2. Run `npm.cmd run vercel:env`. This generates an ignored `.env.vercel` containing only the cloud runtime database variables.
3. In Vercel choose **Add New → Project**, import the repository, and select **Vite**. Keep the root directory at the repo root. Build command: `npm run build`; output: `dist`; Node: **24.x**. The repository includes the API handler and routing in `vercel.json`.
4. Under **Environment Variables**, import `.env.vercel` for Production (and Preview if you want preview deployments to share this demo database). Do not upload `.env` or point Vercel to `127.0.0.1`.
5. Deploy. No database initialization runs in the build or on login; the hosted database is already initialized. Do not set `ADMIN_PASSWORD` on Vercel: it is a setup-only credential, and the runtime uses the stored bcrypt hash.
6. Open the deployed `/api/health` URL. It must return `{"status":"ok","database":"connected"}`. Then sign in with the demo admin account.

The Vercel deployment and production project hostnames are allowed automatically through Vercel's trusted system environment variables. If you attach a custom domain, set `APP_ORIGIN=https://your-custom-domain` and redeploy. Multiple explicitly approved origins can be comma-separated. All calls use relative `/api` URLs and same-origin HTTP-only cookies; no separate frontend API URL is needed.

An authenticated Vercel account connection is required for future deployments. This checkout is already linked; a fresh checkout should explicitly link to the existing project rather than creating a second project.

## Run the cloud-backed demo locally

```powershell
npm.cmd run dev:demo
```

Open **http://127.0.0.1:5175**. This uses the hosted database through a backend on port 3002. It does not replace `.env` or the original local MySQL configuration. Production Vercel deployments connect to this same cloud database.

## Live demonstration

Use separate browser profiles (or normal/incognito windows) for Employee, Manager, and Admin. Apply for leave as Rahul; approve it as Priya; the employee's status and balance update automatically within approximately **10 seconds** while the tab is visible. Updates also refresh when the window regains focus. This is polling, not a WebSocket push service. Editing dialogs pause background synchronization to protect forms.

Other demo flows: employee check-in/out, admin employee creation and account activation, holidays, monthly report downloads, issue ticket resolution, and admin salary PDF upload with employee-only access. PDF files up to **5 MB** are stored in TiDB. Browser upload and download use authenticated chunks so each Vercel Function request and response remains below Hobby payload limits; no separate file store or large-request beta is required.

## Verification

```powershell
npm.cmd run check
npm.cmd run test:demo
npm.cmd run test:browser:demo
```

The second command uses real database writes through the exported Vercel handler. It creates temporary accounts, checks role isolation, attendance, exactly-once leave approval, salary PDF access, ticket resolution, reports, and logout, then removes its test accounts and related records. The third command requires `dev:demo` running and Microsoft Edge installed; it verifies desktop admin login, mobile navigation, and cross-session employee/manager updates in real browsers, then deletes its test ticket. Public Vercel routing, login cookies, and the production health endpoint have been verified.

## Recreate or use a permanent database

For a fresh checkout without the private files, either supply a hosted MySQL/TiDB database using `.env.vercel.example`, or run `npm.cmd run db:demo:provision` after setting `ADMIN_PASSWORD` in `.env`. Provisioning requests one temporary database and saves its credentials privately; it does not run automatically on deployment. Never delete the metadata simply to retry a partially completed provisioning operation.

Run `npm.cmd run db:demo:setup` once to initialize the new database, then `npm.cmd run vercel:env` and update the Vercel environment. If your provider pre-creates a database and forbids CREATE DATABASE, set `DB_CREATE_DATABASE=false` for setup. This initial demo schema does not contain an incremental migration system.

This configuration is for the requested public demo. It does not add production audit trails, permanent record retention, or a distributed rate-limit store. Cloud hosting and demo quotas are provider-controlled.
