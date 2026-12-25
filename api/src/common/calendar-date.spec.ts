import { datesFromTo, isRealCalendarDate } from './calendar-date.js';

describe('isRealCalendarDate', () => {
  it.each(['2026-12-31', '2027-01-01', '2028-02-29', '2000-02-29'])(
    'accepts %s',
    (date) => {
      expect(isRealCalendarDate(date)).toBe(true);
    },
  );

  it.each([
    '2027-02-29',
    '2100-02-29',
    '2027-02-30',
    '2026-13-01',
    '2026-00-10',
    '31.12.2026',
  ])('rejects %s', (date) => {
    expect(isRealCalendarDate(date)).toBe(false);
  });
});

describe('datesFromTo', () => {
  it('returns one day when both ends are the same', () => {
    expect(datesFromTo('2026-12-31', '2026-12-31')).toEqual(['2026-12-31']);
  });

  it('crosses the end of a month and a year', () => {
    expect(datesFromTo('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('includes 29 February only in a leap year', () => {
    expect(datesFromTo('2028-02-28', '2028-03-01')).toEqual([
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
    expect(datesFromTo('2027-02-28', '2027-03-01')).toEqual([
      '2027-02-28',
      '2027-03-01',
    ]);
  });

  it('does not skip or repeat a day when London clocks change', () => {
    expect(datesFromTo('2027-03-27', '2027-03-29')).toEqual([
      '2027-03-27',
      '2027-03-28',
      '2027-03-29',
    ]);
  });
});
