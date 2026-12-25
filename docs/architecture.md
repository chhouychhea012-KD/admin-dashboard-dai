# Architecture

## Request path

The browser talks to the Next.js origin using `/api/v1`. Next.js forwards requests to the private Spring Boot service. Server-rendered layouts independently validate the session against the API. The API derives the owner and role from the authenticated session.

```text
Browser → Next.js → Spring Security → REST controllers
                                      ↓
                              Transactional services
                                      ↓
                           PostgreSQL + Flyway
```

Spring Data JPA manages accounts and their optimistic versions. Ledger queries use parameterized PostgreSQL SQL for owner-scoped reporting, views, row locks and advisory locks. Financial mutations and audit events share a transaction.

## Ledger

An original GIVEN gift with an expectation creates a RECEIVABLE. An original RECEIVED gift with an expectation creates a PAYABLE. A gift without an expectation creates no obligation.

Returns inherit the person, currency and direction from the selected obligation. Remaining balance is expected less active returns and active waivers. A waiver is noncash. Reversals append history, and corrections reverse and replace atomically. A reversed original cancels its obligation. Dependent returns and waivers must be reversed first.

Amounts use PostgreSQL NUMERIC and Java BigDecimal. API amounts are decimal strings. USD supports two decimal places and KHR supports whole riel. Currencies are never combined or converted. Business dates use Asia/Phnom_Penh.

## Concurrency and privacy

Return and waiver writes lock the obligation and check its version. Idempotency keys are scoped to the owner and action and include a request fingerprint. Account changes are serialized to protect the last administrator. Reads and writes are scoped to the signed-in owner, including contact and ceremony references.

Reports use a repeatable-read snapshot. Preview revisions detect changes before export. Exports are capped at 10,000 rows and require narrower filters beyond that limit. Current outstanding reports use the original gift date for filtering. Closed reports use the final settlement, waiver or reversal date.
