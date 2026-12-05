import { and, eq, gte, lte } from 'drizzle-orm';
import { readings } from '../../db/schema.js';

export function readingRange(
  userId: string,
  startDate?: string,
  endDate?: string,
) {
  return and(
    eq(readings.userId, userId),
    startDate ? gte(readings.date, startDate) : undefined,
    endDate ? lte(readings.date, endDate) : undefined,
  );
}
