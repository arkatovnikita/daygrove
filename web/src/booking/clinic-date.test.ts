import {
  addDays,
  daysBetween,
  formatClinicTime,
  formatDayLabel,
  formatLongDay,
  isCalendarDate,
  startOfWeek,
  todayInClinic,
  weekdayOf,
} from './clinic-date.ts';

describe('clinic dates', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['2026-12-28T12:00:00Z', '2026-12-28'],
    ['2026-07-01T23:30:00Z', '2026-07-02'],
    ['2026-12-31T23:30:00Z', '2026-12-31'],
  ])('at %s it is %s in London', (now, expected) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));

    expect(todayInClinic()).toBe(expected);
  });

  it.each(['2026-12-28', '2028-02-29'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each([
    '2026-13-01',
    '2027-02-29',
    '2026-12-32',
    '28-12-2026',
    'today',
    '',
  ])('rejects %s', (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });

  it('adds days across months, years and the clock change', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(addDays('2026-12-28', 90)).toBe('2027-03-28');
  });

  it.each([
    ['2026-12-28', 1],
    ['2026-12-31', 4],
    ['2027-01-03', 7],
  ])('knows that %s is weekday %i', (date, weekday) => {
    expect(weekdayOf(date)).toBe(weekday);
  });

  it.each([
    ['2026-12-28', '2026-12-28'],
    ['2027-01-01', '2026-12-28'],
    ['2027-01-03', '2026-12-28'],
    ['2027-03-31', '2027-03-29'],
  ])('starts the week of %s on Monday %s', (date, monday) => {
    expect(startOfWeek(date)).toBe(monday);
  });

  it('counts days between two dates', () => {
    expect(daysBetween('2026-12-28', '2027-03-28')).toBe(90);
    expect(daysBetween('2026-12-28', '2026-12-27')).toBe(-1);
  });

  it('formats days for people', () => {
    expect(formatDayLabel('2026-12-29')).toBe('Tue 29 Dec');
    expect(formatLongDay('2026-12-29')).toBe('Tuesday, 29 December 2026');
  });

  it.each([
    ['2026-12-29T09:30:00Z', '09:30'],
    ['2027-06-01T08:00:00Z', '09:00'],
    ['2027-06-01T23:15:00Z', '00:15'],
  ])('shows %s as %s in London', (instant, expected) => {
    expect(formatClinicTime(instant)).toBe(expected);
  });
});
