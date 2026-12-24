# Release checklist

## Automated gates

- Run npm ci, lint, typecheck, production build and npm audit.
- Run Maven verify on Java 21 with Docker available.
- Run the Khmer PDF integration test with CND_TEST_CHROMIUM configured.
- Run Playwright against an isolated deployment on desktop and mobile.
- Review screenshots in both languages and themes.
- Review access-control, concurrent-write, export and reconciliation test results.

## Deployment

- Provision a private PostgreSQL database and a least-privilege application role.
- Take an encrypted backup before migrations and test restoration separately.
- Build images with the intended private API address.
- Set the public HTTPS origin, secure cookies and restricted proxy headers.
- Provision the initial administrator with a unique temporary secret and remove bootstrap settings after password change.
- Verify login, permissions, CSRF rejection, report export and a synthetic ledger workflow in staging.
- Configure monitoring for failed logins, database availability and request errors without logging passwords or private ledger rows.
- Assign a backup owner and retention policy. A daily schedule with 30-day retention is a starting point for review.
- Obtain owner signoff after acceptance and restore evidence are reviewed.

## Restore verification

Use an isolated database. Never restore over the live database as part of a test. The PowerShell verification script decrypts a backup into a uniquely named temporary database, compares counts and currency totals with the source, and removes only that temporary database. Run reconciliation during a quiet period or compare against a backup-time snapshot if writes continue. Store the reconciliation record alongside the encrypted backup.

## Evidence

The PostgreSQL integration tests and Playwright suite are the executable evidence. Record the exact commands, environment, test counts, failures and manual review results for each release. A passing subset does not establish that all handout acceptance criteria have passed.
