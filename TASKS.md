# Sweety implementation checklist

- [x] Foundation: npm workspaces, strict TypeScript, lint/format tooling, PostgreSQL schema and migrations, environment validation.
- [x] Backend: authentication, protection, reading CRUD and filtering, concurrency-safe validation, reports and health.
- [x] Backend verification: execute the integration suite against isolated PostgreSQL.
- [x] Frontend: authentication, responsive protected navigation, dashboard, report tabs, reading forms and history.
- [x] End-to-end verification: exercise real workflows and inspect mobile and desktop.
- [x] Docker Compose: development and test databases, healthy startup, migrations, and repeated seed.
- [x] Pagination: API ordering, metadata, limits, and filter reset in the browser.
- [x] Recharts trend: selected calendar month through today, with gaps for missing slots.
- [x] React Testing Library: required, range, decimal, success, conflict, and edit prefill.
- [x] Submission: idempotent seed, CI configuration, setup, browser screenshots, and demo script.
- [x] Local acceptance: clean install, lint, formatting, typecheck, 33 PostgreSQL tests, six form tests, and production build.
- [x] Production browser acceptance: local HTTPS, Secure HttpOnly cookie, core workflows, chart, pagination, and responsive navigation.
- [x] Final submission audit: verify a clean repository copy against fresh PostgreSQL databases, inspect Git history, and scan for secrets.
- [ ] Public GitHub repository and first hosted Actions run are pending publication.

## Decisions

- Store reading dates as calendar strings backed by PostgreSQL DATE.
- Use the configured application timezone for date validation and report selection.
- Lock the owning user row before changing readings so same-user writes and conflict checks serialize.
- Use a signed, expiring JWT in an HttpOnly cookie, with explicit origin checks on browser mutations.
- Use a fixed Docker Compose project name so the setup commands work from differently named checkouts.
- Keep the app on the host for local development and use Compose for the PostgreSQL services.
