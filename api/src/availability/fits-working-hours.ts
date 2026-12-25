import { Temporal } from 'temporal-polyfill';
import type { WorkingInterval } from '../doctors/schedule-problems.js';
import { CLINIC_TIME_ZONE } from './slots.js';

function toClinicTime(date: Date): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(
    date.getTime(),
  ).toZonedDateTimeISO(CLINIC_TIME_ZONE);
}

export function fitsWorkingHours(
  startsAt: Date,
  endsAt: Date,
  intervals: WorkingInterval[],
): boolean {
  const start = toClinicTime(startsAt);
  const end = toClinicTime(endsAt);
  if (!start.toPlainDate().equals(end.toPlainDate())) {
    return false;
  }

  return intervals.some(
    (interval) =>
      interval.weekday === start.dayOfWeek &&
      Temporal.PlainTime.compare(
        Temporal.PlainTime.from(interval.startTime),
        start.toPlainTime(),
      ) <= 0 &&
      Temporal.PlainTime.compare(
        end.toPlainTime(),
        Temporal.PlainTime.from(interval.endTime),
      ) <= 0,
  );
}
