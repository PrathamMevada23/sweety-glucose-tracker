import { calendarParts } from '@sweety/shared';
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export function displayDate(date: string, includeYear = true) {
  const [year, month, day] = calendarParts(date);
  return `${day} ${months[month - 1]}${includeYear ? ` ${year}` : ''}`;
}

export function displayRange(startDate: string, endDate: string) {
  return startDate === endDate
    ? displayDate(startDate)
    : `${displayDate(startDate)} – ${displayDate(endDate)}`;
}
