import { z } from 'zod';

export const slots = [
  'MORNING_FASTING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
] as const;
export type Slot = (typeof slots)[number];
export const slotLabels: Record<Slot, string> = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export const MAX_READINGS_MESSAGE = 'You can add only 4 readings per day.';
export const REQUIRED_VALUE_MESSAGE = 'Please enter a glucose value.';
export const INVALID_VALUE_MESSAGE =
  'Value must be a whole number between 40 and 600 mg/dl.';

export function duplicateMessage(slot: Slot) {
  const article = slot === 'MORNING_FASTING' ? 'a' : 'an';
  return `You already have ${article} ${slotLabels[slot]} reading for this date.`;
}

export function calendarToday(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const find = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${find('year')}-${find('month')}-${find('day')}`;
}

export const dateSchema = z.iso
  .date({ error: 'Enter a valid date in YYYY-MM-DD format.' })
  .refine(
    (date) => !date.startsWith('0000-'),
    'Enter a valid date in YYYY-MM-DD format.',
  );

export function readingDateSchema(today: string) {
  return dateSchema.refine(
    (date) => date <= today,
    'Date cannot be in the future.',
  );
}

const glucoseValue = z
  .number({
    error: (issue) => {
      return issue.input === undefined || issue.input === null
        ? REQUIRED_VALUE_MESSAGE
        : INVALID_VALUE_MESSAGE;
    },
  })
  .int(INVALID_VALUE_MESSAGE)
  .min(40, INVALID_VALUE_MESSAGE)
  .max(600, INVALID_VALUE_MESSAGE);

export function readingSchema(today: string) {
  return z.strictObject({
    date: readingDateSchema(today),
    slot: z.enum(slots, { error: 'Select a valid time slot.' }),
    value: glucoseValue,
  });
}

export const readingFormSchema = (today: string) =>
  readingSchema(today).extend({
    value: z
      .string()
      .transform((value, context) => {
        const input = value.trim();
        if (!input || !/^\d+$/.test(input)) {
          context.addIssue({
            code: 'custom',
            message: input ? INVALID_VALUE_MESSAGE : REQUIRED_VALUE_MESSAGE,
          });
          return z.NEVER;
        }
        return Number(input);
      })
      .pipe(glucoseValue),
  });

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: 'Enter a valid email address.' }));
const password = z
  .string()
  .min(1, 'Enter your password.')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'Password must be 72 bytes or fewer.',
  );

export const loginSchema = z.strictObject({ email, password });
export const registrationSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100, 'Name must be 100 characters or fewer.'),
  password: password.min(8, 'Use at least 8 characters.'),
});

export type ReadingInput = z.output<ReturnType<typeof readingSchema>>;
export type Reading = ReadingInput & {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
};
export type ReadingsPageData = {
  readings: Reading[];
  totalCount: number;
  totalPages: number;
  page: number;
  pageSize: number;
};
export type Session = {
  user: { id: string; name: string; email: string };
  today: string;
  timezone: string;
};

export const reportKinds = ['daily', 'month-to-date', 'monthly'] as const;
export type ReportKind = (typeof reportKinds)[number];
export type Report = {
  startDate: string;
  endDate: string;
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
  readings?: Reading[];
};

export function calendarParts(date: string): [number, number, number] {
  return [
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)),
    Number(date.slice(8, 10)),
  ];
}

export function calendarDate(year: number, month: number, day: number) {
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

export function previousMonth(year: number, month: number): [number, number] {
  return month === 1 ? [year - 1, 12] : [year, month - 1];
}

export function daysInMonth(year: number, month: number) {
  if (month === 2)
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
