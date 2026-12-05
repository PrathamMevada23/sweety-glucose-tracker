import {
  calendarDate,
  calendarParts,
  daysInMonth,
  previousMonth,
} from '@sweety/shared';
import type { ReportKind } from '@sweety/shared';
import { ApiError } from '../../utils/http.js';

export function reportRange(kind: ReportKind, date: string) {
  const [year, month] = calendarParts(date);
  if (kind === 'daily') return { startDate: date, endDate: date };
  if (kind === 'month-to-date')
    return { startDate: calendarDate(year, month, 1), endDate: date };

  const [previousYear, previous] = previousMonth(year, month);
  if (previousYear < 1) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'The previous month is outside the supported date range.',
    );
  }
  return {
    startDate: calendarDate(previousYear, previous, 1),
    endDate: calendarDate(
      previousYear,
      previous,
      daysInMonth(previousYear, previous),
    ),
  };
}
