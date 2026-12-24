export const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function toUtcMidnight(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function toCalendarDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isRealCalendarDate(date: string): boolean {
  if (!CALENDAR_DATE.test(date)) {
    return false;
  }

  const parsed = toUtcMidnight(date);
  return !Number.isNaN(parsed.getTime()) && toCalendarDate(parsed) === date;
}

export function datesFromTo(from: string, to: string): string[] {
  const dates: string[] = [];
  const last = toUtcMidnight(to).getTime();

  for (
    let current = toUtcMidnight(from).getTime();
    current <= last;
    current += DAY_IN_MILLISECONDS
  ) {
    dates.push(toCalendarDate(new Date(current)));
  }

  return dates;
}
