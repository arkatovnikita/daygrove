import { Temporal } from 'temporal-polyfill';

export const CLINIC_TIME_ZONE = 'Europe/London';
export const SLOT_STEP_MINUTES = 15;
export const BOOKING_HORIZON_DAYS = 90;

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

export function isWithinBookingHorizon(
  date: string,
  now: Temporal.Instant,
): boolean {
  const lastBookableDate = now
    .toZonedDateTimeISO(CLINIC_TIME_ZONE)
    .toPlainDate()
    .add({ days: BOOKING_HORIZON_DAYS });

  return Temporal.PlainDate.compare(date, lastBookableDate) <= 0;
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
          time: clinicTimeOf(start.toInstant()),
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

export interface TakenInterval {
  startsAt: Date;
  endsAt: Date;
}

export function removeTakenSlots(
  slots: Slot[],
  taken: TakenInterval[],
): Slot[] {
  return slots.filter((slot) => {
    const slotStart = Date.parse(slot.startsAt);
    const slotEnd = Date.parse(slot.endsAt);

    return taken.every(
      (interval) =>
        slotEnd <= interval.startsAt.getTime() ||
        interval.endsAt.getTime() <= slotStart,
    );
  });
}

export function clinicDayBounds(date: string): { start: Date; end: Date } {
  const start = Temporal.PlainDate.from(date).toZonedDateTime(CLINIC_TIME_ZONE);
  const end = start.add({ days: 1 });

  return {
    start: new Date(start.epochMilliseconds),
    end: new Date(end.epochMilliseconds),
  };
}

export function clinicDateOf(instant: Temporal.Instant): string {
  return instant.toZonedDateTimeISO(CLINIC_TIME_ZONE).toPlainDate().toString();
}

export function clinicTimeOf(instant: Temporal.Instant): string {
  return instant
    .toZonedDateTimeISO(CLINIC_TIME_ZONE)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
}

export function toUtcString(date: Date): string {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime()).toString();
}
