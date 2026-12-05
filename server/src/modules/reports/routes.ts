import { calendarToday, readingDateSchema, reportKinds } from '@sweety/shared';
import { asc, count, max, min, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { readings } from '../../db/schema.js';
import { requireAuth } from '../../middleware/auth.js';
import { ApiError, success } from '../../utils/http.js';
import { readingRange } from '../readings/queries.js';
import { reportRange } from './ranges.js';

export function reportRoutes(db: Database, config: Config) {
  const router = Router();
  router.use(requireAuth(config));
  router.get('/:kind', async (request, response) => {
    const kind = z.enum(reportKinds).safeParse(request.params.kind);
    if (!kind.success)
      throw new ApiError(404, 'NOT_FOUND', 'Report not found.');
    const { date } = z
      .strictObject({ date: readingDateSchema(calendarToday(config.timezone)) })
      .parse(request.query);
    const range = reportRange(kind.data, date);
    const where = readingRange(
      response.locals.userId as string,
      range.startDate,
      range.endDate,
    );

    const result = await db.transaction(
      async (tx) => {
        const [metrics] = await tx
          .select({
            highest: max(readings.value),
            lowest: min(readings.value),
            count: count(),
            average: sql<
              number | null
            >`round(avg(${readings.value}), 1)`.mapWith(Number),
          })
          .from(readings)
          .where(where);
        if (!metrics) throw new Error('Aggregate returned no row');
        if (kind.data !== 'daily') return { ...range, ...metrics };
        const rows = await tx
          .select()
          .from(readings)
          .where(where)
          .orderBy(asc(readings.slot));
        return { ...range, ...metrics, readings: rows };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );

    success(response, result);
  });
  return router;
}
