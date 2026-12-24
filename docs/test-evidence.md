# Verification evidence

The automated checks exercise the release requirements against PostgreSQL and a local browser. They provide grouped evidence for the handout's acceptance IDs.

## Executed checks

| Check | Result |
| --- | --- |
| Maven `spotless:apply verify spotless:check` with PostgreSQL Testcontainers and Chrome | 24 passed, 0 failed, 0 skipped |
| Frontend `npm run test:unit` | 4 passed |
| Frontend Yarn lint and typecheck, Next.js production build | Passed |
| `npm audit --audit-level=high` | 0 vulnerabilities reported |
| Docker Compose production images and fresh PostgreSQL migration | Passed |
| Playwright desktop and mobile against the Compose deployment | 10 passed, 0 failed |

Browser checks include report printing, downloads, route access, language persistence, theme switching and failed-save recovery. Screenshots are in `docs/screenshots`. The browser suite uses synthetic accounts in a disposable deployment.

| Acceptance IDs | Evidence |
| --- | --- |
| A01–A12 | `authenticationAndLedger`, `accountRevocationAndReauthentication`, `accountFiltersAndSessionRotation`, `logoutAndPrivateActivity`, `loginAndReauthenticationAreThrottled`, `passwordResetRevokesSessionsAndRequiresReauthentication` |
| A13–A17 | `accessAndDirectoryIsolation`, `historicalReportsAndForeignCeremonies` |
| A18–A30 | `authenticationAndLedger`, `ledgerReconciliationAndReversals`, `validationAndIdempotency`, `concurrentReturnsAndRetries`, `invalidMoney` |
| A31–A39 | `ledgerReconciliationAndReversals`, `correctionAndArchive`, `correctReturnAndReportRevision`, `invalidFiltersDatesAndSnapshots`, `historicalReportsAndForeignCeremonies` |
| A40–A49 | `reportsAndExports`, `khmerPdfEmbedsTheKhmerFont`, `invalidFiltersDatesAndSnapshots`, `emptyLedgersIndependentNamesAndDatePagination`, `historicalReportsAndForeignCeremonies`, `reportReversalHistoryAndDirectoryFilters` |
| A50–A51 | `logoutAndPrivateActivity` and the append-only audit schema and event writers |
| A52–A56 | Playwright language persistence, failed-save retry, responsive navigation and theme tests |
| A57–A60 | Fresh Compose deployment, PostgreSQL dump/restore reconciliation, independent account/contact tests and Playwright route sweeps |
| A61–A65 | `passwordResetRevokesSessionsAndRequiresReauthentication`, `reportReversalHistoryAndDirectoryFilters`, `accountRevocationAndReauthentication`, `invalidFiltersDatesAndSnapshots`, `auditFailureRollsBackFinancialWrite` |
| A66–A70 | `emptyLedgersIndependentNamesAndDatePagination`, `historicalReportsAndForeignCeremonies`, `concurrentAdminDemotionsPreserveAnActiveAdmin`, and browser route checks |

## Release checks

Run Maven verification with Docker available and `CND_TEST_CHROMIUM` set. Run Yarn lint and typecheck, the Next.js production build, npm audit and the desktop/mobile Playwright suite against a disposable deployment. See the README for commands.

The Khmer PDF sample was rendered and visually inspected. The sample exports and screenshots contain synthetic data. A PostgreSQL custom-format dump was restored into a separate temporary database and its row counts and per-currency totals matched the source.

## Remaining release review

- The encrypted PowerShell backup/restore workflow requires the external `age` CLI. The database dump/restore was tested directly; encryption and the complete script still need a staging run with the operator's recipient and identity.
- A product owner should review Khmer terminology and accessibility with native speakers.
- Review TLS, production origin settings, operational monitoring, backup retention and deployment-specific permissions in staging.
- The table groups related checks. It does not certify every acceptance criterion independently or replace owner signoff.
