# Administration

User Management, Roles & Permissions and System Activity use the authenticated
API under `/api/v1`. Obtain a CSRF token from `GET /auth/csrf` and send it as
`X-XSRF-TOKEN` with each mutation. Reauthenticate with
`POST /auth/reauthenticate` and the current password before sensitive changes.
The server accepts reauthentication for five minutes.

## Accounts

| Method | Endpoint | Permission |
| --- | --- | --- |
| GET | `/users`, `/users/{id}`, `/user-role-filters` | USER_READ |
| POST | `/users` | USER_CREATE |
| PATCH | `/users/{id}` | USER_UPDATE |
| DELETE | `/users/{id}` | USER_DISABLE |
| POST | `/users/{id}/restore` | USER_DISABLE |
| POST | `/users/{id}/reset-password` | USER_RESET_PASSWORD |
| GET | `/role-options` | USER_CREATE, USER_UPDATE or ROLE_ASSIGN |

The list accepts `q`, `role`, `active`, `includeDeleted`, `sort`, `page`
and `size`. Create with `name`, `email`, `role` and optional `locale`.
Creation and password reset return a temporary password once. The user must
change it at sign-in. Editing requires the latest `version` and a reason for
security changes. Role changes additionally require ROLE_ASSIGN and status
changes require USER_DISABLE. Deletion and restoration accept `version` and
`reason`. Deletion disables the account and preserves historical records.

## Roles and activity

| Method | Endpoint | Permission |
| --- | --- | --- |
| GET | `/roles`, `/roles/{code}`, `/roles/permissions` | ROLE_READ or ROLE_MANAGE |
| POST | `/roles` | ROLE_MANAGE |
| PATCH, DELETE | `/roles/{code}` | ROLE_MANAGE |
| GET | `/audit`, `/audit/{id}` | SYSTEM_AUDIT_READ |

Create a role with `role` (an uppercase code), `name`, `description`,
`permissions` and `reason`. Updates require `version` and the full permission
list. Deletion requires `version` and `reason`. A role must be unassigned
before deletion, including from deleted accounts. The built-in USER and ADMIN
roles are protected. Managers can grant only permissions they hold, and only
an administrator can assign the ADMIN role. Role changes revoke affected
sessions. The system protects the last active administrator and prevents
users from disabling or changing their own role.

Mutation conflicts return HTTP 409, including stale versions and roles in use.
Refresh the record before retrying. Permission and CSRF failures return 403.

## Calendar

| Method | Endpoint | Permission |
| --- | --- | --- |
| GET | `/calendar?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | CALENDAR_READ |
| GET | `/calendar/attention`, `/calendar/notices/{id}` | CALENDAR_READ |
| POST | `/calendar/notices` | CALENDAR_WRITE, CONTACT_READ |
| PATCH | `/calendar/notices/{id}` | CALENDAR_WRITE, CONTACT_READ |

Linking a ceremony requires CEREMONY_READ. Linking a contribution requires
LEDGER_READ. Editing a notice requires its current version. Calendar access is
scoped to the current account. The follow-up endpoint returns up to 20 open
repayment notices due within 30 days or already overdue. Recording a return
requires LEDGER_WRITE and uses the contribution workflow.
