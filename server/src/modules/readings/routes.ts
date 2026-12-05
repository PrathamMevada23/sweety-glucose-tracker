import {
  calendarToday,
  dateSchema,
  duplicateMessage,
  INVALID_VALUE_MESSAGE,
  MAX_READINGS_MESSAGE,
  readingSchema,
  slots,
} from '@sweety/shared';
import type { ReadingInput, Slot } from '@sweety/shared';
import { and, asc, count, desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../../config/env.js';
import type { Database, Transaction } from '../../db/client.js';
import { readings, users } from '../../db/schema.js';
import { requireAuth } from '../../middleware/auth.js';
import { ApiError, databaseError, success } from '../../utils/http.js';
import { readingRange } from './queries.js';

const positiveInteger = (maximum: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, 'Enter a positive whole number.')
    .transform(Number)
    .pipe(z.number().int().max(maximum));

const listSchema = z
  .strictObject({
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
    page: positiveInteger(Math.floor(Number.MAX_SAFE_INTEGER / 100)).default(1),
    limit: positiveInteger(100).default(20),
  })
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    { path: ['endDate'], message: 'End date must be on or after start date.' },
  );
const idSchema = z.uuid({ error: 'Enter a valid reading ID.' });
const readingNotFound = () =>
  new ApiError(404, 'READING_NOT_FOUND', 'Reading not found.');
const ownedReading = (userId: string, id: string) =>
  and(eq(readings.userId, userId), eq(readings.id, id));

function conflict(slot: Slot, full: boolean) {
  const message = full ? MAX_READINGS_MESSAGE : duplicateMessage(slot);
  return new ApiError(409, full ? 'DAILY_LIMIT' : 'DUPLICATE_SLOT', message, {
    slot: message,
  });
}

async function occupiedSlots(
  db: Database | Transaction,
  userId: string,
  date: string,
  exceptId?: string,
) {
  const rows = await db
    .select({ id: readings.id, slot: readings.slot })
    .from(readings)
    .where(readingRange(userId, date, date));
  return rows.filter((row) => row.id !== exceptId).map((row) => row.slot);
}

// All app writes acquire the same owner row lock before reading or changing readings.
async function lockOwner(tx: Transaction, userId: string) {
  const [owner] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .for('update');
  if (!owner)
    throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
}

async function writeAtSlot(
  tx: Transaction,
  userId: string,
  input: ReadingInput,
  id?: string,
) {
  const occupied = await occupiedSlots(tx, userId, input.date, id);
  if (occupied.length === slots.length || occupied.includes(input.slot)) {
    throw conflict(input.slot, occupied.length === slots.length);
  }

  try {
    // A savepoint makes the constraint catch readable even for an external writer
    // that bypasses the application's owner lock.
    return await tx.transaction(async (write) => {
      const [reading] = id
        ? await write
            .update(readings)
            .set({ ...input, updatedAt: new Date() })
            .where(ownedReading(userId, id))
            .returning()
        : await write
            .insert(readings)
            .values({ ...input, userId })
            .returning();
      if (!reading) throw readingNotFound();
      return reading;
    });
  } catch (error) {
    if (databaseError(error, '23505', 'readings_user_date_slot_unique')) {
      const occupied = await occupiedSlots(tx, userId, input.date, id);
      throw conflict(input.slot, occupied.length === slots.length);
    }
    if (databaseError(error, '23514', 'readings_value_range')) {
      const message = INVALID_VALUE_MESSAGE;
      throw new ApiError(400, 'VALIDATION_ERROR', message, { value: message });
    }
    throw error;
  }
}

export function readingRoutes(db: Database, config: Config) {
  const router = Router();
  router.use(requireAuth(config));

  router.get('/', async (request, response) => {
    const {
      startDate,
      endDate,
      page,
      limit: pageSize,
    } = listSchema.parse(request.query);
    const where = readingRange(
      response.locals.userId as string,
      startDate,
      endDate,
    );
    const result = await db.transaction(
      async (tx) => {
        const [summary] = await tx
          .select({ totalCount: count() })
          .from(readings)
          .where(where);
        if (!summary) throw new Error('Count returned no row');
        const { totalCount } = summary;
        const totalPages = Math.ceil(totalCount / pageSize);
        const rows =
          page > totalPages
            ? []
            : await tx
                .select()
                .from(readings)
                .where(where)
                .orderBy(desc(readings.date), asc(readings.slot))
                .limit(pageSize)
                .offset((page - 1) * pageSize);
        return { readings: rows, totalCount, totalPages, page, pageSize };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
    success(response, result);
  });

  router.post('/', async (request, response) => {
    const userId = response.locals.userId as string;
    const input = readingSchema(calendarToday(config.timezone)).parse(
      request.body,
    );
    const reading = await db.transaction(async (tx) => {
      await lockOwner(tx, userId);
      return writeAtSlot(tx, userId, input);
    });
    success(response, reading, 201);
  });

  router.get('/:id', async (request, response) => {
    const [reading] = await db
      .select()
      .from(readings)
      .where(
        ownedReading(
          response.locals.userId as string,
          idSchema.parse(request.params.id),
        ),
      );
    if (!reading) throw readingNotFound();
    success(response, reading);
  });

  router.patch('/:id', async (request, response) => {
    const id = idSchema.parse(request.params.id);
    const userId = response.locals.userId as string;
    const schema = readingSchema(calendarToday(config.timezone));
    const changes = schema
      .partial()
      .refine(
        (data) => Object.keys(data).length > 0,
        'Provide at least one reading field.',
      )
      .parse(request.body);
    const reading = await db.transaction(async (tx) => {
      await lockOwner(tx, userId);
      const [current] = await tx
        .select()
        .from(readings)
        .where(ownedReading(userId, id));
      if (!current) throw readingNotFound();
      const input = schema.parse({
        date: current.date,
        slot: current.slot,
        value: current.value,
        ...changes,
      });
      return writeAtSlot(tx, userId, input, id);
    });
    success(response, reading);
  });

  router.delete('/:id', async (request, response) => {
    const id = idSchema.parse(request.params.id);
    const userId = response.locals.userId as string;
    await db.transaction(async (tx) => {
      await lockOwner(tx, userId);
      const [deleted] = await tx
        .delete(readings)
        .where(ownedReading(userId, id))
        .returning({ id: readings.id });
      if (!deleted) throw readingNotFound();
    });
    response.status(204).end();
  });

  return router;
}
