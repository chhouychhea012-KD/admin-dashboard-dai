# ChamNongDai · ចំណងដៃ

A private, bilingual wedding contribution ledger built on the DropX Admin layout. The frontend uses Next.js 16, React 19, TypeScript and Tailwind CSS. The API uses Java 21, Spring Boot, Spring Security, Spring Data JPA, PostgreSQL and Flyway.

The application records actual gifts separately from reciprocal expectations. Each account owns its own contacts, ceremonies and ledger. Administrators manage accounts and system security activity without access to other users’ private ledgers.

## Project structure

The repository contains the Next.js application in `frontend/` and the Spring Boot API in `backend/`. Shared documentation lives in `docs/`, and database operations scripts live in `scripts/`. Run Docker Compose from the repository root.

## Local Docker setup

1. Copy `.env.example` to `.env` and replace every password placeholder with a unique secret.
2. Run `docker compose up --build`.
3. Open [http://localhost:3000](http://localhost:3000) and sign in with the bootstrap account.
4. Change the temporary password when prompted. Remove `APP_BOOTSTRAP_SECRET` and `APP_BOOTSTRAP_ADMIN_EMAIL` from the environment after provisioning.

The Compose ports bind to the loopback interface. Change `POSTGRES_PORT` or `BACKEND_PORT` if those ports are occupied. The frontend always reaches the backend through the internal Compose network.

## Optional sample dataset

The sample import is opt-in and runs once in a transaction. It adds 10 labeled
people, ceremonies, original gifts and obligations, plus related returns,
waivers, reversals, audit events, idempotency records, two sample roles and
10 disabled sample accounts with generated avatars. Sample passwords are
random and discarded. Existing records are preserved. The sample ledger belongs
to the selected administrator and contributes to that administrator's reports
and dashboard totals.

For an existing local Compose installation with exactly one active administrator,
run the following from the repository root.

```powershell
docker compose build backend
docker compose run --rm --no-deps backend --spring.main.web-application-type=none --app.demo-seed=true
```

If there are multiple active administrators, specify the intended owner with
`--app.demo-owner-email=admin@example.com`. Repeating the import for the same
owner makes no changes. The importer stops if sample role codes or email
addresses already exist. The sample accounts can be activated after an
administrator resets their passwords. Normal application startup never imports
sample data.

## Run without Compose

Requirements include Node.js 20 or newer, Java 21, PostgreSQL 16 and Docker for integration tests. npm is the canonical frontend package manager.

Start PostgreSQL, create a dedicated database and configure the backend environment.

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/chamnongdai"
$env:SPRING_DATASOURCE_USERNAME = "chamnongdai"
$env:SPRING_DATASOURCE_PASSWORD = "<database password>"
$env:APP_BOOTSTRAP_ADMIN_EMAIL = "<initial admin email>"
$env:APP_BOOTSTRAP_SECRET = "<unique temporary password, at least 12 characters>"
cd backend
.\mvnw.cmd spring-boot:run
```

In a second terminal, from the repository root

```powershell
cd frontend
npm ci
$env:NEXT_SERVER_API_BASE_URL = "http://127.0.0.1:8080"
npm run dev
```

On macOS or Linux use `bash ./mvnw spring-boot:run` from the backend directory and export the same environment variables. Bootstrap runs only when the users table is empty. Remove its secret after provisioning.

PDF export requires a Chromium or Chrome executable. Set `APP_CHROMIUM_PATH` to its absolute path. The backend embeds licensed Noto Sans Khmer fonts in the print document. The container includes Chromium. Keep the browser sandbox enabled on hosts that support it. The container uses `APP_CHROMIUM_NO_SANDBOX=true` for its restricted non-root runtime, with escaped content, a restrictive document policy and network resolution disabled. Review container isolation before production deployment.

## Verification

```powershell
cd frontend
npm run lint
npm run typecheck
npm run test:unit
npm run build
cd ../backend
.\mvnw.cmd verify
.\mvnw.cmd spotless:check
```

The backend integration suite starts PostgreSQL through Testcontainers. Docker Engine 29 installations that reject the default Docker API version can run Maven with `JAVA_TOOL_OPTIONS=-Dapi.version=1.44`. Set `CND_TEST_CHROMIUM` to a local Chrome or Chromium executable to include the Khmer PDF integration test.

Playwright tests require a separate, disposable local deployment and a provisioned administrator. Set `CND_E2E_ALLOW=1`, `CND_E2E_ADMIN_EMAIL` and `CND_E2E_ADMIN_PASSWORD`, then run `npm run test:e2e`. Set `CND_E2E_BOOTSTRAP_PASSWORD` only when the administrator still has its initial password. Set `CND_CHROME_PATH` to use an installed Chrome executable or install Playwright Chromium with `npx playwright install chromium`. The tests create synthetic accounts and records. Never point them at production. Set `CND_CAPTURE=1` to capture the dashboard screenshots into `docs/screenshots`.

See [administration and permissions](docs/administration.md), [the API contract](docs/openapi.json), [architecture and business rules](docs/architecture.md), and [release checklist](docs/release-checklist.md).

## Calendar and invitation follow-up

Open **Calendar** to switch between month, week, day and list views. Select a day
to see its events, or use the event type filter to focus on invitations, weddings
or repayments. The follow-up section shows up to 20 open reminders that are
overdue or due within 30 days.

Choose **Add notification** to record the person, who delivered the invitation,
the date you were notified and the wedding date. Select whether they will repay
you, you will repay them, or the notice is informational. Repayment notices also
require a due date and can link to an existing contribution or record an expected
amount and currency. Link a ceremony to keep its wedding date in sync.

Open an event to view or edit the notice, mark it completed or cancelled, or
record a return against a linked open contribution. Calendar notices never
change ledger balances. Linked amounts reflect the current outstanding balance.
These reminders appear in the application and do not send email or push alerts.

Calendar access is controlled by `CALENDAR_READ` and `CALENDAR_WRITE`. Creating
or editing a notice also requires directory access and access to any linked
ceremony or contribution. Recording a return requires `LEDGER_WRITE`.

## Paper records and record review

When entering a gift or return from a paper ledger, use **Paper record reference**
to record the book, page and line. The reference is optional, searchable in Gift
Records and included in cash report exports. Use the existing correction workflow
to amend financial details while preserving the original record.

**Record review** lists open contributions without a linked reminder, overdue
reminders, reminders linked to closed contributions and links to archived
directory records. Use **Schedule reminder** to open a prefilled calendar form
for an outstanding contribution. Review items are suggestions and never change
balances automatically. The screen requires ledger, calendar, people and ceremony
read permissions.

## Security and operations

The browser uses same-origin API requests with an HttpOnly session cookie and CSRF tokens. Sessions expire 24 hours after sign-in, even with continued activity. The server inactivity timeout and cookie lifetime also default to 24 hours. Account changes revoke existing sessions. Passwords use BCrypt and initial passwords require replacement. Private API responses are not cacheable.

For production, terminate TLS at a trusted reverse proxy, set `APP_SECURE_COOKIE=true` and set `APP_ALLOWED_ORIGINS` to the exact public origin. Keep PostgreSQL and the backend private. Configure the frontend’s `NEXT_SERVER_API_BASE_URL` at build time and runtime. Restrict forwarded headers to the trusted proxy. Store secrets in a secret manager and remove bootstrap credentials after provisioning.

Back up PostgreSQL daily with an encrypted, access-controlled destination. Test restores in an isolated database and reconcile counts and currency totals before release. The included backup script requires the `age` CLI and a configured recipient. See the release checklist for deployment and restore steps.

## Attribution

Designed & developed by [DataDropX](https://datadropx.net). The original DropX Admin license and visible footer credit are retained.
