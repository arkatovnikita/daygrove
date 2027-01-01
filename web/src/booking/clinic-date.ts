export const CLINIC_TIME_ZONE = 'Europe/London';
export const BOOKING_HORIZON_DAYS = 90;
export const HISTORY_DAYS = 30;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const clinicDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: CLINIC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const dayLabelFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const longDayFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const clinicTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: CLINIC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toUtcMidnight(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUtcMidnight(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function todayInClinic(): string {
  return clinicDateFormat.format(new Date());
}

export function isCalendarDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (match === null) {
    return false;
  }
  return fromUtcMidnight(toUtcMidnight(value)) === value;
}

export function addDays(date: string, days: number): string {
  return fromUtcMidnight(toUtcMidnight(date) + days * DAY_IN_MS);
}

export function earliestShownDay(today: string): string {
  return addDays(today, -HISTORY_DAYS);
}

export function weekdayOf(date: string): number {
  const day = new Date(toUtcMidnight(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function startOfWeek(date: string): string {
  return addDays(date, 1 - weekdayOf(date));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / DAY_IN_MS);
}

export function formatDayLabel(date: string): string {
  return dayLabelFormat.format(toUtcMidnight(date));
}

export function formatLongDay(date: string): string {
  return longDayFormat.format(toUtcMidnight(date));
}

export function formatClinicTime(instant: string): string {
  return clinicTimeFormat.format(new Date(instant));
}
