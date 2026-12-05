# Sweety — Blood Glucose Tracker

Sweety is a full-stack demonstration app for recording blood glucose in mg/dL and reviewing daily, month-to-date, and previous-calendar-month reports. It is a demonstration tracking application and is not a clinically validated medical device.

## Features

- Register, log in, and log out with an expiring cookie session. Refreshing the page restores an active session.
- Add, edit, filter, and delete readings. History is paginated, and deleting a reading requires confirmation.
- Review highest, lowest, one-decimal average, and count for a selected date. Daily reports show all four time slots and completion progress.
- View a monthly glucose trend built from saved readings. Missing slots appear as gaps.
- Try the full application using the repeatable local demo seed.

## Screenshot gallery

All views use synthetic demo data. Open an image for its full-size view.

### Dashboard and mobile

![Desktop dashboard with daily metrics, four reading slots, recent readings, and the monthly trend](docs/screenshots/dashboard.png)

[Mobile dashboard and navigation](docs/screenshots/dashboard-mobile.png) · [Readings history](docs/screenshots/readings-history.png)

<details>
<summary>Account access</summary>

| Sign in                                                                                                           | Create an account                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ![Sign-in form with email, password visibility control, and a registration link](docs/screenshots/auth-login.png) | ![Registration form with name, email, password, and the minimum password length](docs/screenshots/auth-registration.png) |

</details>

<details>
<summary>Reading management and validation</summary>

| Whole-number validation                                                                                                                | Prefilled edit form                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Add reading form retaining the decimal value and showing the 40–600 mg/dL validation error](docs/screenshots/reading-validation.png) | ![Edit form with the existing date, time slot, and glucose value](docs/screenshots/reading-edit.png) |

| Four-slot daily limit                                                                                            | Delete confirmation                                                                           |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![Add form showing all four slots occupied and a disabled save button](docs/screenshots/reading-daily-limit.png) | ![Confirmation dialog identifying the reading to delete](docs/screenshots/reading-delete.png) |

[Reading saved and daily count updated](docs/screenshots/reading-added.png) · [Date-range filter and page 2 of the results](docs/screenshots/history-filter-pagination.png)

</details>

<details>
<summary>Reports and glucose trend</summary>

| Month-to-date report                                                                                                                        | Previous calendar month                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ![Month-to-date report with an inclusive range from the start of the month to the selected date](docs/screenshots/report-month-to-date.png) | ![Monthly report with the entire previous calendar month and its four summary metrics](docs/screenshots/report-monthly.png) |

| Empty daily report                                                                                                      | Monthly trend tooltip                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ![Empty daily report with zero readings, missing metrics, and four unrecorded slots](docs/screenshots/report-empty.png) | ![Monthly chart showing a recorded value with the date, slot, and mg/dL in its tooltip](docs/screenshots/trend-tooltip.png) |

</details>

The [API integration tests](server/tests/api.test.ts) and [reading form tests](client/tests/reading-editor.test.tsx) cover behavior such as user isolation, duplicate protection, date validation, and form submission. The Compose setup is documented below. The [hosted CI workflow](.github/workflows/ci.yml) runs migrations, lint, type checks, both test suites, and the build.

## Stack and architecture

The npm workspaces form a modular monolith. `client/` contains the React and Vite interface, with strict TypeScript, React Router, TanStack Query, React Hook Form, Tailwind CSS, shadcn/ui components backed by Radix, Lucide, and Recharts. `server/` contains the Express REST API, Drizzle ORM, PostgreSQL, authentication middleware, and the committed SQL migration. `packages/shared/` contains Zod validation, calendar helpers, and API types. Vitest, Supertest, and React Testing Library cover the API and form behavior. ESLint and Prettier run locally and in GitHub Actions.

Vite forwards `/api` to Express during development. The production Express server serves the built client and API from the same origin behind HTTPS.

## Run locally

Use Node.js 22.13+ on the 22.x line or Node.js 24+, npm, and either PostgreSQL 17 or Docker with Compose. Start by installing dependencies and creating the local environment file.

```bash
npm ci
cp .env.example .env
node -e 'const fs = require("node:fs"); const { randomBytes } = require("node:crypto"); const file = ".env"; const env = fs.readFileSync(file, "utf8"); fs.writeFileSync(file, env.replace("replace-this-with-a-long-random-local-secret", randomBytes(48).toString("hex"))); fs.chmodSync(file, 0o600);'
```

### Docker Compose

Start the PostgreSQL development and test services, then run the app on the host.

```bash
docker compose --profile test up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

Open [Sweety locally](http://localhost:5173). The Express API listens on port 4000. The development database listens on loopback port 5432, and the separate test database listens on port 5433. Both have persistent volumes and health checks.

To stop the Compose services while retaining their volumes, run `docker compose --profile test down`.

**Local demo credentials**

| Email              | Password         |
| ------------------ | ---------------- |
| `demo@example.com` | `SweetyDemo123!` |

These are public, local demonstration credentials. The seed uses dates relative to the application timezone and adds only missing synthetic demo readings. It preserves existing records, and production mode disables the seed.

### PostgreSQL without Docker

If you use a local PostgreSQL installation, complete the environment setup above and skip the Compose commands. Create the two databases with a role that owns them. Update both connection strings in `.env` to match your role, host, and ports. A single PostgreSQL server can host both databases.

```bash
createdb sweety
createdb sweety_test
npm run db:migrate
npm run db:seed
npm run dev
```

For either setup, use `npm run db:generate` after a schema change and commit the generated migration with its metadata. Use `npm run db:migrate` to apply migrations.

### Environment

| Variable                              | Purpose                                                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                            | `development`, `test`, or `production`. Defaults to `development`.                                         |
| `PORT`                                | Express listener. Defaults to `4000`.                                                                      |
| `DATABASE_URL`                        | PostgreSQL connection string for the app and migration runner.                                             |
| `TEST_DATABASE_URL`                   | Separate test PostgreSQL connection string. Its database name must end in `_test`.                         |
| `JWT_SECRET`                          | Signing secret, with at least 32 characters. Generate it with the setup command or `openssl rand -hex 48`. |
| `JWT_EXPIRES_IN`                      | Token lifetime in seconds, minutes, hours, or days, such as `1d`.                                          |
| `CLIENT_ORIGIN`                       | Exact web origin, including a nonstandard port if used. Production requires HTTPS.                         |
| `APP_TIMEZONE`                        | IANA timezone for all app calendar dates. Defaults to `Asia/Kolkata`.                                      |
| `TRUST_PROXY_HOPS`                    | Trusted proxy hop count for Express. Defaults to `0`.                                                      |
| `VITE_API_URL`                        | Public build-time API prefix, normally `/api/v1`.                                                          |
| `API_PROXY_TARGET`                    | Development Vite proxy target. Defaults to `http://localhost:4000`.                                        |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`  | Compose database credentials. Keep both connection strings in sync if changed.                             |
| `POSTGRES_PORT`, `TEST_POSTGRES_PORT` | Compose loopback ports. Defaults are `5432` and `5433`.                                                    |

The project ignores real `.env` files. Put secrets in server configuration. Only public values belong in `VITE_*` variables.

### Tests and build

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

The backend suite uses real PostgreSQL through Supertest. It requires a dedicated test database, applies the committed migrations, and uses uniquely named synthetic users that it removes after the run. Frontend form tests use React Testing Library and jsdom. The GitHub Actions workflow installs from the lockfile, starts a PostgreSQL service, runs migrations, executes both suites, and builds the application.

Submission verification used a clean copy of the repository and fresh PostgreSQL development and test databases. Installation, migrations, lint, formatting, type checking, 33 PostgreSQL integration tests, six form tests, and the production build passed. A second seed run inserted zero additional readings. A Chromium smoke run over local HTTPS verified the secure cookie, registration, refresh, reading management, user isolation, reports, chart, pagination, logout, and responsive layouts. The [initial hosted GitHub Actions run](https://github.com/PrathamMevada23/sweety-glucose-tracker/actions/runs/47534530325) also passed.

### Production

Run migrations with the deployment database credentials and build the application with the intended public API prefix. Start the built server with `NODE_ENV=production npm start`. Configure `CLIENT_ORIGIN` to the exact public HTTPS origin, use a random production JWT secret, and terminate HTTPS at a reverse proxy. Set `TRUST_PROXY_HOPS` to the actual number of trusted hops and keep the Express port private to the proxy.

The production cookie uses the `__Host-` prefix, `Secure`, `HttpOnly`, and `SameSite=Lax`. Run the client and API under the same HTTPS origin so the configured cookie behavior and request-origin checks match. Use synthetic records for demonstrations. Deployment with real health data would require a separate privacy and operational review, including access, retention, encryption, and incident handling.

## Database

| Table      | Design                                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `users`    | UUID primary key, name, normalized unique email, bcrypt hash, and timezone-aware creation and update timestamps.                                                                     |
| `readings` | UUID primary key, owning user foreign key with cascade deletion, PostgreSQL DATE, chronological enum slot, integer glucose value, and timezone-aware creation and update timestamps. |

The composite unique index on user, date, and slot supports owner/date lookups. Required columns are non-null, and the database checks that the integer glucose value is between 40 and 600 inclusive.

## API

All routes use the `/api/v1` prefix. JSON writes require `Content-Type: application/json` and an `Origin` matching `CLIENT_ORIGIN`. API clients should retain the session cookie from login or registration and send it with subsequent requests.

| Method and path              | Input                                                    | Successful response                                                  |
| ---------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /health`                | None                                                     | `200` with `{status:"ok"}` if PostgreSQL responds.                   |
| `POST /auth/register`        | `{name,email,password}`                                  | `201`, session cookie, and `{user,today,timezone}`.                  |
| `POST /auth/login`           | `{email,password}`                                       | `200`, session cookie, and `{user,today,timezone}`.                  |
| `POST /auth/logout`          | None                                                     | `200` and `data: null`. Clears the cookie.                           |
| `GET /auth/me`               | Session cookie                                           | `200` with `{user,today,timezone}`.                                  |
| `POST /readings`             | `{date,slot,value}`                                      | `201` with the new reading.                                          |
| `GET /readings`              | Optional `startDate`, `endDate`, `page`, `limit`         | `200` with `{readings,totalCount,totalPages,page,pageSize}`.         |
| `GET /readings/:id`          | Reading UUID                                             | `200` with the reading.                                              |
| `PATCH /readings/:id`        | Reading UUID and at least one of `date`, `slot`, `value` | `200` with the updated reading.                                      |
| `DELETE /readings/:id`       | Reading UUID                                             | `204` with no body.                                                  |
| `GET /reports/daily`         | Required `date`                                          | `200` with metrics and a slot-ordered `readings` array.              |
| `GET /reports/month-to-date` | Required `date`                                          | `200` with metrics for the selected month through the selected date. |
| `GET /reports/monthly`       | Required `date`                                          | `200` with metrics for the previous calendar month.                  |

A user contains `id`, `name`, and `email`. A reading contains `id`, `userId`, `date`, `slot`, `value`, `createdAt`, and `updatedAt`. All ranges are inclusive. Pagination defaults to page 1 and limit 20 with a maximum limit of 100. Lists order by date descending and slot ascending. An empty result has `totalPages: 0`, and a page beyond the last returns an empty `readings` array.

Valid slots in display order are `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, and `AFTER_DINNER`. Report metrics are `startDate`, `endDate`, `highest`, `lowest`, `average`, and `count`. Empty reports return zero count and null glucose metrics. The daily endpoint always returns a readings array for its date.

Success uses `{success:true,data:...}`. The 204 response has no JSON body. An error uses `{success:false,error:{code,message,fields?}}`. The optional `fields` object maps field names to readable messages. Invalid JSON and validation use 400, unauthenticated access uses 401, origin checks use 403, and missing or cross-user reading IDs use 404. Conflicts use 409, oversized bodies use 413, rate limits use 429, unexpected errors use 500, and a failed database health check uses 503.

## Notes and assumptions

- **Report dates.** For selected date 15 October 2026, Daily covers 15 October, Month-to-date covers 1–15 October, and Monthly covers 1–30 September. Calendar arithmetic handles month lengths, leap years, and year changes.
- **Timezone.** All users share one configurable application timezone. Reading dates stay as PostgreSQL DATE and `YYYY-MM-DD` strings. The session response exposes the application date and timezone for frontend controls.
- **Daily limit and conflicts.** PostgreSQL permits exactly four distinct slots per date and user. A transaction locks the owner row before checking or changing slots, and the database unique constraint prevents duplicates even across other writers. A valid create on a fully occupied day returns `DAILY_LIMIT` first. An occupied requested slot on a partly occupied day returns `DUPLICATE_SLOT`. Edits exclude their own row and check the destination date.
- **Authentication.** Passwords use bcrypt cost 12 and have a 72-byte ceiling. The API verifies the JWT signature, issuer, audience, and expiration. The readable session response omits both password hashes and tokens. A mutation needs an exact allowed browser origin in addition to the cookie settings. Auth attempts are rate-limited per IP on each server process.
- **Chart dates.** The trend covers the selected date's calendar month through the earlier of month-end and the application date. For an earlier day in the current month, it can show readings after the selected day. Each chart point is a real date and slot reading. Missing slots break the line.
- **Privacy.** The demo uses synthetic data. Logging omits request bodies, tokens and glucose readings.

## Bonuses and limitations

Docker Compose provides separate PostgreSQL services. The application runs through npm on the host. Pagination, the Recharts monthly trend, and six form tests are implemented. Authentication has no server-side token revocation or account recovery. Logout clears the browser cookie, while a previously issued token expires at its original time. The rate limiter is process-local. With more time, useful extensions would include server-side session revocation, account recovery, and an accessibility audit across additional browsers.
