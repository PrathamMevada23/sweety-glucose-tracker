# Sweety implementation checklist

- [x] Foundation: npm workspaces, strict TypeScript, lint/format tooling, PostgreSQL schema and migrations, environment validation.
- [x] Backend: authentication, protection, reading CRUD and filtering, concurrency-safe validation, reports and health.
- [x] Backend verification: execute the integration suite against isolated PostgreSQL.
- [x] Frontend: authentication, responsive protected navigation, dashboard, report tabs, reading forms and history.
- [x] End-to-end verification: exercise real workflows and inspect mobile and desktop.
- [ ] Bonuses in order: Docker Compose, pagination, chart and form tests, after core verification.
- [ ] Submission: idempotent seed, CI, reproducible setup, final checks, demo assets and Git review.

## Decisions

- Store reading dates as calendar strings backed by PostgreSQL DATE.
- Use the configured application timezone for date validation and report selection.
- Lock the owning user row before changing readings so same-user writes and conflict checks serialize.
- Use a signed, expiring JWT in an HttpOnly cookie, with explicit origin checks on browser mutations.
