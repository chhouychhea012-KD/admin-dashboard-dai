# ChamNongDai · ចំណងដៃ

A private, bilingual wedding contribution ledger built on the DropX Admin layout. The frontend uses Next.js 16, React 19, TypeScript and Tailwind CSS. The API uses Java 21, Spring Boot, Spring Security, Spring Data JPA, PostgreSQL and Flyway.

The application records actual gifts separately from reciprocal expectations. Each account owns its own contacts, ceremonies and ledger. Administrators manage accounts and system security activity without access to other users’ private ledgers.

## Local Docker setup

1. Copy `.env.example` to `.env` and replace every password placeholder with a unique secret.
2. Run `docker compose up --build`.
3. Open [http://localhost:3000](http://localhost:3000) and sign in with the bootstrap account.
4. Change the temporary password when prompted. Remove `APP_BOOTSTRAP_SECRET` and `APP_BOOTSTRAP_ADMIN_EMAIL` from the environment after provisioning.

The Compose ports bind to the loopback interface. Change `POSTGRES_PORT` or `BACKEND_PORT` if those ports are occupied. The frontend always reaches the backend through the internal Compose network.

## Run without Compose

Requirements include Node.js 20 or newer, Java 21, PostgreSQL 16 and Docker for integration tests. npm is the canonical frontend package manager.

Start PostgreSQL, create a dedicated database and configure the backend environment.

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/chamnongdai"
$env:SPRING_DATASOURCE_USERNAME = "chamnongdai"
$env:SPRING_DATASOURCE_PASSWORD = "<database password>"
$env:APP_BOOTSTRAP_ADMIN_EMAIL = "<initial admin email>"
$env:APP_BOOTSTRAP_SECRET = "<unique temporary password, at least 12 characters>"
cd chamnongdai-backend
.\mvnw.cmd spring-boot:run
```

In a second terminal, from the repository root

```powershell
npm ci
$env:NEXT_SERVER_API_BASE_URL = "http://127.0.0.1:8080"
npm run dev
```

On macOS or Linux use `bash ./mvnw spring-boot:run` from the backend directory and export the same environment variables. Bootstrap runs only when the users table is empty. Remove its secret after provisioning.

PDF export requires a Chromium or Chrome executable. Set `APP_CHROMIUM_PATH` to its absolute path. The backend embeds licensed Noto Sans Khmer fonts in the print document. The container includes Chromium. Keep the browser sandbox enabled on hosts that support it. The container uses `APP_CHROMIUM_NO_SANDBOX=true` for its restricted non-root runtime, with escaped content, a restrictive document policy and network resolution disabled. Review container isolation before production deployment.

## Verification

```powershell
npm run lint
npm run typecheck
npm run test:unit
npm run build
cd chamnongdai-backend
.\mvnw.cmd verify
.\mvnw.cmd spotless:check
```

The backend integration suite starts PostgreSQL through Testcontainers. Docker Engine 29 installations that reject the default Docker API version can run Maven with `JAVA_TOOL_OPTIONS=-Dapi.version=1.44`. Set `CND_TEST_CHROMIUM` to a local Chrome or Chromium executable to include the Khmer PDF integration test.

Playwright tests require a separate, disposable local deployment and a provisioned administrator. Set `CND_E2E_ALLOW=1`, `CND_E2E_ADMIN_EMAIL` and `CND_E2E_ADMIN_PASSWORD`, then run `npm run test:e2e`. Set `CND_E2E_BOOTSTRAP_PASSWORD` only when the administrator still has its initial password. Set `CND_CHROME_PATH` to use an installed Chrome executable or install Playwright Chromium with `npx playwright install chromium`. The tests create synthetic accounts and records. Never point them at production. Set `CND_CAPTURE=1` to capture the dashboard screenshots into `docs/screenshots`.

See [the API contract](docs/openapi.json), [architecture and business rules](docs/architecture.md), and [release checklist](docs/release-checklist.md).

## Security and operations

The browser uses same-origin API requests with an HttpOnly session cookie and CSRF tokens. Sessions expire after 30 minutes of inactivity and eight hours absolutely. Account changes revoke existing sessions. Passwords use BCrypt and initial passwords require replacement. Private API responses are not cacheable.

For production, terminate TLS at a trusted reverse proxy, set `APP_SECURE_COOKIE=true` and set `APP_ALLOWED_ORIGINS` to the exact public origin. Keep PostgreSQL and the backend private. Configure the frontend’s `NEXT_SERVER_API_BASE_URL` at build time and runtime. Restrict forwarded headers to the trusted proxy. Store secrets in a secret manager and remove bootstrap credentials after provisioning.

Back up PostgreSQL daily with an encrypted, access-controlled destination. Test restores in an isolated database and reconcile counts and currency totals before release. The included backup script requires the `age` CLI and a configured recipient. See the release checklist for deployment and restore steps.

## Attribution

Designed & developed by [DataDropX](https://datadropx.net). The original DropX Admin license and visible footer credit are retained.
