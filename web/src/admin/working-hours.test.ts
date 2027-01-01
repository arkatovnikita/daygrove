import { findHoursProblem, summarizeHours } from './working-hours.ts';

function interval(weekday: number, startTime: string, endTime: string) {
  return { weekday, startTime, endTime };
}

describe('summarizeHours', () => {
  it('joins days in a row that have the same hours', () => {
    const hours = [1, 2, 3, 4, 5].flatMap((weekday) => [
      interval(weekday, '14:00', '18:00'),
      interval(weekday, '09:00', '13:00'),
    ]);

    expect(summarizeHours(hours)).toEqual([
      { days: 'Mon–Fri', hours: '09:00–13:00, 14:00–18:00' },
      { days: 'Sat, Sun', hours: 'Not working' },
    ]);
  });

  it('keeps a day on its own when its hours differ', () => {
    const hours = [
      interval(1, '09:00', '17:00'),
      interval(2, '09:00', '17:00'),
      interval(3, '10:00', '14:00'),
      interval(4, '09:00', '17:00'),
    ];

    expect(summarizeHours(hours)).toEqual([
      { days: 'Mon, Tue', hours: '09:00–17:00' },
      { days: 'Wed', hours: '10:00–14:00' },
      { days: 'Thu', hours: '09:00–17:00' },
      { days: 'Fri–Sun', hours: 'Not working' },
    ]);
  });

  it('says the whole week is free when there are no hours', () => {
    expect(summarizeHours([])).toEqual([
      { days: 'Mon–Sun', hours: 'Not working' },
    ]);
  });
});

describe('findHoursProblem', () => {
  it('accepts hours that follow each other', () => {
    expect(
      findHoursProblem([
        interval(1, '14:00', '18:00'),
        interval(1, '09:00', '14:00'),
        interval(2, '09:00', '18:00'),
      ]),
    ).toBeNull();
  });

  it('asks for both times', () => {
    expect(findHoursProblem([interval(6, '09:00', '')])).toBe(
      'Saturday: enter a start and an end time.',
    );
  });

  it('wants the start before the end', () => {
    expect(findHoursProblem([interval(3, '18:00', '14:00')])).toBe(
      'Wednesday: 18:00 must be earlier than 14:00.',
    );
    expect(findHoursProblem([interval(3, '14:00', '14:00')])).toBe(
      'Wednesday: 14:00 must be earlier than 14:00.',
    );
  });

  it('names hours that overlap on the same day', () => {
    expect(
      findHoursProblem([
        interval(1, '12:00', '18:00'),
        interval(1, '09:00', '13:00'),
      ]),
    ).toBe('Monday: 09:00–13:00 overlaps 12:00–18:00.');
  });

  it('allows the same hours on different days', () => {
    expect(
      findHoursProblem([
        interval(1, '09:00', '13:00'),
        interval(2, '09:00', '13:00'),
      ]),
    ).toBeNull();
  });
});
