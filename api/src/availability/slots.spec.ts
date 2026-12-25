import { Temporal } from 'temporal-polyfill';
import {
  buildSlots,
  clinicDateOf,
  clinicDayBounds,
  isWithinBookingHorizon,
  removeTakenSlots,
  toUtcString,
  weekdayOf,
} from './slots.js';

const longAgo = Temporal.Instant.from('2000-01-01T00:00:00Z');

describe('weekdayOf', () => {
  it('counts Monday as 1 and Sunday as 7', () => {
    expect(weekdayOf('2027-01-04')).toBe(1);
    expect(weekdayOf('2027-01-10')).toBe(7);
  });

  it('knows the weekday of 29 February in a leap year', () => {
    expect(weekdayOf('2028-02-29')).toBe(2);
  });
});

describe('buildSlots', () => {
  it('offers a start every 15 minutes while the visit still fits', () => {
    const slots = buildSlots(
      '2027-01-05',
      [{ startTime: '09:00', endTime: '10:00' }],
      30,
      longAgo,
    );

    expect(slots.map((slot) => slot.time)).toEqual(['09:00', '09:15', '09:30']);
    expect(slots[2]).toEqual({
      startsAt: '2027-01-05T09:30:00Z',
      endsAt: '2027-01-05T10:00:00Z',
      time: '09:30',
    });
  });

  it('never lets a visit run into the lunch break', () => {
    const slots = buildSlots(
      '2027-01-05',
      [
        { startTime: '14:00', endTime: '15:30' },
        { startTime: '11:00', endTime: '13:00' },
      ],
      90,
      longAgo,
    );

    expect(slots.map((slot) => slot.time)).toEqual([
      '11:00',
      '11:15',
      '11:30',
      '14:00',
    ]);
  });

  it('returns nothing when the visit is longer than the interval', () => {
    expect(
      buildSlots(
        '2027-01-05',
        [{ startTime: '09:00', endTime: '10:00' }],
        90,
        longAgo,
      ),
    ).toEqual([]);
  });

  it('returns nothing on a day without working hours', () => {
    expect(buildSlots('2027-01-05', [], 30, longAgo)).toEqual([]);
  });

  it('hides starts that are already in the past', () => {
    const now = Temporal.Instant.from('2027-01-05T09:20:00Z');

    const slots = buildSlots(
      '2027-01-05',
      [{ startTime: '09:00', endTime: '10:00' }],
      30,
      now,
    );

    expect(slots.map((slot) => slot.time)).toEqual(['09:30']);
  });

  it('uses London summer time after the clocks go forward in March', () => {
    const before = buildSlots(
      '2027-03-21',
      [{ startTime: '10:00', endTime: '10:30' }],
      30,
      longAgo,
    );
    const after = buildSlots(
      '2027-03-28',
      [{ startTime: '10:00', endTime: '10:30' }],
      30,
      longAgo,
    );

    expect(before[0].startsAt).toBe('2027-03-21T10:00:00Z');
    expect(after[0].startsAt).toBe('2027-03-28T09:00:00Z');
    expect(after[0].time).toBe('10:00');
  });

  it('goes back to winter time after the clocks go back in October', () => {
    const slots = buildSlots(
      '2027-10-31',
      [{ startTime: '10:00', endTime: '10:30' }],
      30,
      longAgo,
    );

    expect(slots[0].startsAt).toBe('2027-10-31T10:00:00Z');
  });
});

describe('removeTakenSlots', () => {
  const slots = buildSlots(
    '2027-01-05',
    [{ startTime: '09:00', endTime: '11:00' }],
    30,
    longAgo,
  );

  it('removes every start whose visit would overlap a booking', () => {
    const free = removeTakenSlots(slots, [
      {
        startsAt: new Date('2027-01-05T09:30:00Z'),
        endsAt: new Date('2027-01-05T10:00:00Z'),
      },
    ]);

    expect(free.map((slot) => slot.time)).toEqual([
      '09:00',
      '10:00',
      '10:15',
      '10:30',
    ]);
  });

  it('keeps everything when nothing is booked', () => {
    expect(removeTakenSlots(slots, [])).toEqual(slots);
  });
});

describe('clinic day helpers', () => {
  it('finds the UTC bounds of a London day in summer', () => {
    expect(clinicDayBounds('2027-07-01')).toEqual({
      start: new Date('2027-06-30T23:00:00Z'),
      end: new Date('2027-07-01T23:00:00Z'),
    });
  });

  it('puts a late UTC evening in summer on the next London day', () => {
    expect(clinicDateOf(Temporal.Instant.from('2027-06-30T23:30:00Z'))).toBe(
      '2027-07-01',
    );
  });
});

describe('toUtcString', () => {
  it('writes a database time the same way as a free start', () => {
    const [slot] = buildSlots(
      '2027-01-05',
      [{ startTime: '09:00', endTime: '09:30' }],
      30,
      longAgo,
    );

    expect(toUtcString(new Date('2027-01-05T09:00:00.000Z'))).toBe(
      slot.startsAt,
    );
  });
});

describe('isWithinBookingHorizon', () => {
  const now = Temporal.Instant.from('2027-01-06T12:00:00Z');

  it('allows dates up to 90 days ahead', () => {
    expect(isWithinBookingHorizon('2027-01-06', now)).toBe(true);
    expect(isWithinBookingHorizon('2027-04-06', now)).toBe(true);
  });

  it('refuses the 91st day and later', () => {
    expect(isWithinBookingHorizon('2027-04-07', now)).toBe(false);
    expect(isWithinBookingHorizon('9999-12-31', now)).toBe(false);
  });

  it('counts days from the London date', () => {
    const londonAfterMidnight = Temporal.Instant.from('2027-06-30T23:30:00Z');

    expect(isWithinBookingHorizon('2027-09-29', londonAfterMidnight)).toBe(
      true,
    );
    expect(isWithinBookingHorizon('2027-09-30', londonAfterMidnight)).toBe(
      false,
    );
  });
});
