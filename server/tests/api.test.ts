import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  calendarToday,
  duplicateMessage,
  INVALID_VALUE_MESSAGE,
  MAX_READINGS_MESSAGE,
  REQUIRED_VALUE_MESSAGE,
  slots,
} from '@sweety/shared';
import bcrypt from 'bcrypt';
import { eq, inArray } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadProjectEnv, postgresUrl } from '../src/config/env.js';
import type { Config } from '../src/config/env.js';
import { connectDatabase } from '../src/db/client.js';
import { users } from '../src/db/schema.js';
import { reportRange } from '../src/modules/reports/ranges.js';

loadProjectEnv();
const testUrl = new URL(postgresUrl.parse(process.env.TEST_DATABASE_URL));
const devName = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).pathname
  : undefined;
if (
  !/^\/[a-zA-Z0-9_]+_test$/.test(testUrl.pathname) ||
  testUrl.pathname === devName
) {
  throw new Error(
    'TEST_DATABASE_URL must name a dedicated PostgreSQL database ending in _test, separate from DATABASE_URL.',
  );
}

const isolated = connectDatabase(testUrl.href);
const origin = 'http://localhost:5173';
const config: Config = {
  production: false,
  port: 4000,
  databaseUrl: testUrl.href,
  jwtSecret: randomUUID() + randomUUID(),
  jwtSeconds: 3600,
  clientOrigin: origin,
  timezone: 'Asia/Kolkata',
  trustProxyHops: 0,
};
const app = createApp(isolated.db, config);
const alice = request.agent(app);
const bob = request.agent(app);
const prefix = '/api/v1';
const runId = randomUUID();
const email = `alice-${runId}@example.com`;
const bobEmail = `bob-${runId}@example.com`;
const credentials = {
  name: 'Alice Example',
  email: ` ${email.toUpperCase()} `,
  password: 'Fre5hPassword!',
};

beforeAll(async () => {
  await migrate(isolated.db, {
    migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  });
  await alice
    .post(prefix + '/auth/register')
    .set('Origin', origin)
    .send(credentials)
    .expect(201);
  await bob
    .post(prefix + '/auth/register')
    .set('Origin', origin)
    .send({ ...credentials, name: 'Bob Example', email: bobEmail })
    .expect(201);
}, 20000);

afterAll(async () => {
  try {
    await isolated.db
      .delete(users)
      .where(inArray(users.email, [email, bobEmail]));
  } finally {
    await isolated.pool.end();
  }
});

const add = (
  date: string,
  slot: (typeof slots)[number],
  value: number,
  agent = alice,
) =>
  agent
    .post(prefix + '/readings')
    .set('Origin', origin)
    .send({ date, slot, value });
const report = (kind: string, date: string, agent = alice) =>
  agent.get(prefix + '/reports/' + kind).query({ date });
const sample = { date: '2024-04-15', slot: slots[0], value: 120 };

describe('authentication', () => {
  it('registers, normalizes email, exposes only public fields and stores a bcrypt hash', async () => {
    const logged = await alice.get(prefix + '/auth/me').expect(200);
    expect(logged.body.data).toMatchObject({
      user: { email, name: 'Alice Example' },
      timezone: 'Asia/Kolkata',
      today: calendarToday(config.timezone),
    });
    expect(Object.keys(logged.body.data.user).sort()).toEqual([
      'email',
      'id',
      'name',
    ]);
    const [stored] = await isolated.db
      .select()
      .from(users)
      .where(eq(users.email, email));
    expect(stored?.passwordHash).toMatch(/^\$2[ab]\$12\$/);
    expect(
      await bcrypt.compare(credentials.password, stored?.passwordHash ?? ''),
    ).toBe(true);
  });

  it('rejects normalized duplicates and passwords longer than 72 bytes', async () => {
    const api = request(app);
    await api
      .post(prefix + '/auth/register')
      .set('Origin', origin)
      .send(credentials)
      .expect(409);
    const bad = await api
      .post(prefix + '/auth/register')
      .set('Origin', origin)
      .send({ ...credentials, password: 'é'.repeat(37) })
      .expect(400);
    expect(bad.body.error.fields.password).toMatch(/72 bytes/);
  });

  it('logs in, sets a persistent HttpOnly cookie, and clears it on logout', async () => {
    const client = request.agent(app);
    const login = await client
      .post(prefix + '/auth/login')
      .set('Origin', origin)
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);
    const cookie = String(login.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=3600');
    await client.get(prefix + '/auth/me').expect(200);
    await client
      .post(prefix + '/auth/logout')
      .set('Origin', origin)
      .expect(200);
    await client.get(prefix + '/auth/me').expect(401);
  });

  it('returns the same generic error for an incorrect password or an unknown email', async () => {
    const client = request(app);
    const wrong = async (email: string) =>
      client
        .post(prefix + '/auth/login')
        .set('Origin', origin)
        .send({ email, password: 'incorrect' })
        .expect(401);
    expect((await wrong(credentials.email)).body).toEqual(
      (await wrong('absent@example.com')).body,
    );
  });

  it('rejects unauthenticated, expired and foreign-origin requests', async () => {
    await request(app)
      .get(prefix + '/readings')
      .expect(401);
    await request(app)
      .get(prefix + '/reports/daily')
      .query({ date: sample.date })
      .expect(401);
    const me = await alice.get(prefix + '/auth/me').expect(200);
    const token = jwt.sign({}, config.jwtSecret, {
      algorithm: 'HS256',
      issuer: 'sweety',
      audience: 'sweety-web',
      subject: me.body.data.user.id as string,
      expiresIn: -1,
    });
    await request(app)
      .get(prefix + '/auth/me')
      .set('Cookie', `sweety_session=${token}`)
      .expect(401);
    await alice
      .post(prefix + '/readings')
      .set('Origin', 'https://other.example')
      .send(sample)
      .expect(403);
    await alice
      .post(prefix + '/readings')
      .send(sample)
      .expect(403);
    const health = await request(app)
      .get(prefix + '/health')
      .expect(200);
    expect(health.headers['access-control-allow-origin']).toBe(origin);
    expect(health.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('readings', () => {
  it.each([
    [undefined, REQUIRED_VALUE_MESSAGE],
    [39, INVALID_VALUE_MESSAGE],
    [601, INVALID_VALUE_MESSAGE],
    [120.5, INVALID_VALUE_MESSAGE],
    [-10, INVALID_VALUE_MESSAGE],
    ['120', INVALID_VALUE_MESSAGE],
    ['invalid', INVALID_VALUE_MESSAGE],
    [true, INVALID_VALUE_MESSAGE],
    [{}, INVALID_VALUE_MESSAGE],
  ])('rejects glucose value %j', async (value, message) => {
    const result = await alice
      .post(prefix + '/readings')
      .set('Origin', origin)
      .send({ ...sample, value })
      .expect(400);
    expect(result.body.error.fields.value).toBe(message);
  });

  it.each([
    ['date', '2024-02-30', 'Enter a valid date in YYYY-MM-DD format.'],
    ['date', '2024-2-01', 'Enter a valid date in YYYY-MM-DD format.'],
    ['date', '9999-01-01', 'Date cannot be in the future.'],
    ['slot', 'MIDNIGHT', 'Select a valid time slot.'],
  ])('rejects invalid %s %s', async (field, value, message) => {
    const result = await alice
      .post(prefix + '/readings')
      .set('Origin', origin)
      .send({ ...sample, [field]: value })
      .expect(400);
    expect(result.body.error.fields[field]).toBe(message);
  });

  it('creates inclusive boundary values, sorts slots logically, and filters by date range', async () => {
    const date = '2024-04-10';
    const first = await add(date, slots[3], 600).expect(201);
    await add(date, slots[0], 40).expect(201);
    await add('2024-04-11', slots[0], 120).expect(201);
    const detail = await alice
      .get(prefix + '/readings/' + first.body.data.id)
      .expect(200);
    expect(detail.body.data).toMatchObject({
      date,
      value: 600,
      slot: slots[3],
    });
    const result = await alice
      .get(prefix + '/readings')
      .query({ startDate: date, endDate: date })
      .expect(200);
    expect(
      result.body.data.readings.map((row: { value: number }) => row.value),
    ).toEqual([40, 600]);
    await alice
      .get(prefix + '/readings')
      .query({ startDate: date, endDate: '2024-04-09' })
      .expect(400);
  });

  it('prioritizes the daily limit after the fourth slot and returns a duplicate error on partly occupied days', async () => {
    const date = '2024-04-12';
    await add(date, slots[2], 120).expect(201);
    const dup = await add(date, slots[2], 140).expect(409);
    expect(dup.body.error).toMatchObject({
      code: 'DUPLICATE_SLOT',
      message: duplicateMessage(slots[2]),
    });
    for (const slot of [slots[0], slots[1], slots[3]])
      await add(date, slot, 120).expect(201);
    for (const slot of slots) {
      const full = await add(date, slot, 150).expect(409);
      expect(full.body.error).toMatchObject({
        code: 'DAILY_LIMIT',
        message: MAX_READINGS_MESSAGE,
      });
    }
  });

  it('serializes concurrent duplicates, including simultaneous requests for the final available slot', async () => {
    for (const [date, initial] of [
      ['2024-04-13', 0],
      ['2024-04-14', 3],
    ] as const) {
      for (const slot of slots.slice(0, initial))
        await add(date, slot, 100).expect(201);
      const responses = await Promise.all([
        add(date, slots[3], 101),
        add(date, slots[3], 102),
      ]);
      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
      const error = responses.find((res) => res.status === 409)?.body.error;
      expect(error.code).toBe(initial === 3 ? 'DAILY_LIMIT' : 'DUPLICATE_SLOT');
      const rows = await alice
        .get(prefix + '/readings')
        .query({ startDate: date, endDate: date })
        .expect(200);
      expect(rows.body.data.readings).toHaveLength(initial + 1);
    }
  });

  it('edits the original slot, rejects occupied destinations, moves between dates and allows reuse after deletion', async () => {
    const date = '2024-05-02';
    const destination = '2024-05-03';
    const first = await add(date, slots[0], 100).expect(201);
    const path = prefix + '/readings/' + first.body.data.id;
    const patch = (body: object) =>
      alice.patch(path).set('Origin', origin).send(body);
    const updated = await patch({ value: 110 }).expect(200);
    expect(updated.body.data).toMatchObject({
      value: 110,
      date,
      slot: slots[0],
    });
    await add(date, slots[1], 150).expect(201);
    expect((await patch({ slot: slots[1] }).expect(409)).body.error.code).toBe(
      'DUPLICATE_SLOT',
    );
    for (const slot of slots) await add(destination, slot, 120).expect(201);
    expect(
      (await patch({ date: destination }).expect(409)).body.error.code,
    ).toBe('DAILY_LIMIT');
    await patch({ date: '2024-05-04' }).expect(200);
    const deleted = await alice.delete(path).set('Origin', origin).expect(204);
    expect(deleted.text).toBe('');
    await alice.get(path).expect(404);
    await add('2024-05-04', slots[0], 130).expect(201);
  });

  it('paginates in deterministic date and slot order and validates page and limit', async () => {
    const date = '2024-05-10';
    await add(date, slots[3], 130).expect(201);
    await add(date, slots[0], 100).expect(201);
    await add('2024-05-09', slots[1], 110).expect(201);
    await add(date, slots[2], 170, bob).expect(201);
    const filters = { startDate: '2024-05-09', endDate: date, limit: 2 };
    const get = (query: object) => alice.get(prefix + '/readings').query(query);
    const first = await get(filters).expect(200);
    expect(first.body.data).toMatchObject({
      totalCount: 3,
      totalPages: 2,
      page: 1,
      pageSize: 2,
    });
    expect(
      first.body.data.readings.map((row: { value: number }) => row.value),
    ).toEqual([100, 130]);
    const second = await get({ ...filters, page: 2 }).expect(200);
    expect(second.body.data.readings).toHaveLength(1);
    expect(second.body.data.readings[0].value).toBe(110);
    expect(
      (await get({ ...filters, page: 3 }).expect(200)).body.data.readings,
    ).toEqual([]);
    for (const invalid of [
      { page: 0 },
      { page: '1.5' },
      { page: '1e2' },
      { limit: 101 },
    ]) {
      await get(invalid).expect(400);
    }
    await get({ limit: 100 }).expect(200);
  });

  it('returns 404 for an otherwise valid cross-user get, edit or delete', async () => {
    const first = await add(sample.date, slots[0], 100).expect(201);
    const path = prefix + '/readings/' + first.body.data.id;
    await bob.get(path).expect(404);
    await bob
      .patch(path)
      .set('Origin', origin)
      .send({ value: 210 })
      .expect(404);
    await bob.delete(path).set('Origin', origin).expect(404);
    const listed = await bob
      .get(prefix + '/readings')
      .query({ startDate: sample.date, endDate: sample.date })
      .expect(200);
    expect(listed.body.data).toEqual({
      readings: [],
      totalCount: 0,
      totalPages: 0,
      page: 1,
      pageSize: 20,
    });
  });
});

describe('reports', () => {
  it('returns ordered real daily slots and accurate aggregates, isolated by user', async () => {
    const date = '2024-09-15';
    for (const [index, slot] of slots.entries())
      await add(date, slot, 90 + 30 * index).expect(201);
    await add(date, slots[0], 220, bob).expect(201);
    const result = await report('daily', date).expect(200);
    expect(result.body.data).toMatchObject({
      startDate: date,
      endDate: date,
      highest: 180,
      lowest: 90,
      average: 135,
      count: 4,
    });
    expect(
      result.body.data.readings.map((row: { slot: string }) => row.slot),
    ).toEqual([...slots]);
    const other = await report('daily', date, bob).expect(200);
    expect(other.body.data).toMatchObject({
      highest: 220,
      lowest: 220,
      average: 220,
      count: 1,
    });
  });

  it('uses the selected date to cut off month-to-date and reports the entire previous month', async () => {
    for (const [date, value] of [
      ['2024-09-30', 300],
      ['2024-10-01', 100],
      ['2024-10-15', 101],
      ['2024-10-16', 102],
    ] as const) {
      await add(date, slots[0], value).expect(201);
    }
    const mtd = await report('month-to-date', '2024-10-15').expect(200);
    expect(mtd.body.data).toEqual({
      startDate: '2024-10-01',
      endDate: '2024-10-15',
      count: 2,
      highest: 101,
      lowest: 100,
      average: 100.5,
    });
    const monthly = await report('monthly', '2024-10-15').expect(200);
    expect(monthly.body.data).toEqual({
      startDate: '2024-09-01',
      endDate: '2024-09-30',
      count: 5,
      highest: 300,
      lowest: 90,
      average: 168,
    });
  });

  it.each([
    ['2024-01-01', '2023-12-01', '2023-12-31'],
    ['2024-03-31', '2024-02-01', '2024-02-29'],
    ['2023-03-01', '2023-02-01', '2023-02-28'],
    ['2024-05-31', '2024-04-01', '2024-04-30'],
  ])(
    'computes previous-month boundaries for %s',
    (date, startDate, endDate) => {
      expect(reportRange('monthly', date)).toEqual({ startDate, endDate });
    },
  );

  it('includes leap day and previously recorded December data across January', async () => {
    await add('2024-02-29', slots[0], 99).expect(201);
    await add('2023-12-31', slots[0], 117).expect(201);
    const march = await report('monthly', '2024-03-01').expect(200);
    expect(march.body.data).toMatchObject({
      endDate: '2024-02-29',
      count: 1,
      highest: 99,
    });
    const january = await report('monthly', '2024-01-01').expect(200);
    expect(january.body.data).toMatchObject({
      endDate: '2023-12-31',
      count: 1,
      highest: 117,
    });
  });

  it('rounds to one decimal and reflects edits and deletions through to an empty report', async () => {
    const date = '2024-10-21';
    const ids: string[] = [];
    for (const [index, slot] of slots.slice(0, 3).entries()) {
      const created = await add(date, slot, index === 0 ? 100 : 101).expect(
        201,
      );
      ids.push(created.body.data.id as string);
    }
    expect((await report('daily', date).expect(200)).body.data.average).toBe(
      100.7,
    );
    await alice
      .patch(prefix + '/readings/' + ids[0])
      .set('Origin', origin)
      .send({ value: 120 })
      .expect(200);
    expect((await report('daily', date).expect(200)).body.data).toMatchObject({
      average: 107.3,
      highest: 120,
    });
    for (const id of ids.slice(1))
      await alice
        .delete(prefix + '/readings/' + id)
        .set('Origin', origin)
        .expect(204);
    expect((await report('daily', date).expect(200)).body.data).toMatchObject({
      count: 1,
      average: 120,
    });
    await alice
      .delete(prefix + '/readings/' + ids[0])
      .set('Origin', origin)
      .expect(204);
    expect((await report('daily', date).expect(200)).body.data).toEqual({
      startDate: date,
      endDate: date,
      count: 0,
      highest: null,
      lowest: null,
      average: null,
      readings: [],
    });
  });

  it('uses the configured zone when the UTC date rolls over at a different time', () => {
    const afterMidnight = new Date('2026-10-14T18:30:00.000Z');
    expect(calendarToday('Asia/Kolkata', afterMidnight)).toBe('2026-10-15');
    expect(calendarToday('UTC', afterMidnight)).toBe('2026-10-14');
  });
});
