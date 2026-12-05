import {
  calendarDate,
  calendarParts,
  calendarToday,
  daysInMonth,
  previousMonth,
  slots,
} from '@sweety/shared';
import type { ReadingInput } from '@sweety/shared';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { readConfig } from '../config/env.js';
import { passwordCost } from '../modules/auth/routes.js';
import { connectDatabase } from './client.js';
import { readings, users } from './schema.js';

const config = readConfig();
if (config.production)
  throw new Error(
    'Demo data can only be seeded in a non-production environment.',
  );

const demo = {
  name: 'Maya Shah',
  email: 'demo@example.com',
  password: 'SweetyDemo123!',
};
const today = calendarToday(config.timezone);
const [year, month, day] = calendarParts(today);
const [previousYear, previous] = previousMonth(year, month);
const currentExamples = [day - 1, day - 3, day - 6].filter((date) => date >= 1);
const batches: { date: string; values: number[] }[] = [
  { date: today, values: [106, 148] },
  ...currentExamples.map((date, index) => ({
    date: calendarDate(year, month, date),
    values:
      [
        [98, 135, 142, 128],
        [102, 151],
        [111, 147, 162, 139],
      ][index] ?? [],
  })),
  {
    date: calendarDate(previousYear, previous, 6),
    values: [95, 137, 151, 126],
  },
  { date: calendarDate(previousYear, previous, 19), values: [104] },
  {
    date: calendarDate(
      previousYear,
      previous,
      daysInMonth(previousYear, previous),
    ),
    values: [108, 145, 157, 134],
  },
];

const { db, pool } = connectDatabase(config.databaseUrl);
try {
  const passwordHash = await bcrypt.hash(demo.password, passwordCost);
  const inserted = await db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values({ name: demo.name, email: demo.email, passwordHash })
      .onConflictDoNothing({ target: users.email });
    const [account] = await tx
      .select()
      .from(users)
      .where(eq(users.email, demo.email))
      .for('update');
    if (
      !account ||
      account.name !== demo.name ||
      !(await bcrypt.compare(demo.password, account.passwordHash))
    ) {
      throw new Error(
        'The demo email belongs to an existing account. No data was changed.',
      );
    }
    const seed: ReadingInput[] = batches.flatMap(({ date, values }) =>
      slots.flatMap((slot, index) => {
        const value = values[index];
        return value === undefined ? [] : [{ date, slot, value }];
      }),
    );
    return tx
      .insert(readings)
      .values(seed.map((reading) => ({ ...reading, userId: account.id })))
      .onConflictDoNothing({
        target: [readings.userId, readings.date, readings.slot],
      })
      .returning({ id: readings.id });
  });
  console.log(
    `Local demo user is ready. Added ${inserted.length} synthetic readings.`,
  );
} finally {
  await pool.end();
}
