import { Temporal } from 'temporal-polyfill';

export const CLINIC_TIME_ZONE = 'Europe/London';
export const SLOT_STEP_MINUTES = 15;

export interface DayInterval {
  startTime: string;
  endTime: string;
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  time: string;
}

export function weekdayOf(date: string): number {
  return Temporal.PlainDate.from(date).dayOfWeek;
}

export function buildSlots(
  date: string,
  intervals: DayInterval[],
  durationMinutes: number,
  now: Temporal.Instant,
): Slot[] {
  const day = Temporal.PlainDate.from(date);
  const sortedIntervals = [...intervals].sort((first, second) =>
    first.startTime.localeCompare(second.startTime),
  );
  const slots: Slot[] = [];

  for (const interval of sortedIntervals) {
    const intervalEnd = toClinicTime(day, interval.endTime);
    let start = toClinicTime(day, interval.startTime);
    let end = start.add({ minutes: durationMinutes });

    while (Temporal.ZonedDateTime.compare(end, intervalEnd) <= 0) {
      if (Temporal.Instant.compare(start.toInstant(), now) > 0) {
        slots.push({
          startsAt: start.toInstant().toString(),
          endsAt: end.toInstant().toString(),
          time: start.toPlainTime().toString({ smallestUnit: 'minute' }),
        });
      }

      start = start.add({ minutes: SLOT_STEP_MINUTES });
      end = start.add({ minutes: durationMinutes });
    }
  }

  return slots;
}

function toClinicTime(
  day: Temporal.PlainDate,
  time: string,
): Temporal.ZonedDateTime {
  return day
    .toPlainDateTime(Temporal.PlainTime.from(time))
    .toZonedDateTime(CLINIC_TIME_ZONE);
}
