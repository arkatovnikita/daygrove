import type { WorkingInterval } from '../api/client.ts';

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const SHORT_WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface HoursSummaryLine {
  days: string;
  hours: string;
}

function byStartTime(first: WorkingInterval, second: WorkingInterval) {
  return first.startTime.localeCompare(second.startTime);
}

function hoursOfDay(hours: WorkingInterval[], weekday: number): string {
  const intervals = hours
    .filter((interval) => interval.weekday === weekday)
    .toSorted(byStartTime);
  if (intervals.length === 0) {
    return 'Not working';
  }
  return intervals
    .map((interval) => `${interval.startTime}–${interval.endTime}`)
    .join(', ');
}

function daysLabel(first: number, last: number): string {
  const from = SHORT_WEEKDAY_NAMES[first - 1];
  const to = SHORT_WEEKDAY_NAMES[last - 1];
  if (first === last) {
    return from;
  }
  if (last - first === 1) {
    return `${from}, ${to}`;
  }
  return `${from}–${to}`;
}

export function summarizeHours(hours: WorkingInterval[]): HoursSummaryLine[] {
  const groups: { first: number; last: number; hours: string }[] = [];

  for (let weekday = 1; weekday <= 7; weekday++) {
    const dayHours = hoursOfDay(hours, weekday);
    const previous = groups.at(-1);
    if (previous !== undefined && previous.hours === dayHours) {
      previous.last = weekday;
    } else {
      groups.push({ first: weekday, last: weekday, hours: dayHours });
    }
  }

  return groups.map((group) => ({
    days: daysLabel(group.first, group.last),
    hours: group.hours,
  }));
}

export function findHoursProblem(intervals: WorkingInterval[]): string | null {
  for (let weekday = 1; weekday <= 7; weekday++) {
    const day = WEEKDAY_NAMES[weekday - 1];
    const intervalsOfDay = intervals.filter(
      (interval) => interval.weekday === weekday,
    );

    for (const interval of intervalsOfDay) {
      if (interval.startTime === '' || interval.endTime === '') {
        return `${day}: enter a start and an end time.`;
      }
      if (interval.startTime >= interval.endTime) {
        return `${day}: ${interval.startTime} must be earlier than ${interval.endTime}.`;
      }
    }

    const sorted = intervalsOfDay.toSorted(byStartTime);
    for (let index = 1; index < sorted.length; index++) {
      const previous = sorted[index - 1];
      const current = sorted[index];
      if (previous.endTime > current.startTime) {
        return `${day}: ${previous.startTime}–${previous.endTime} overlaps ${current.startTime}–${current.endTime}.`;
      }
    }
  }

  return null;
}
