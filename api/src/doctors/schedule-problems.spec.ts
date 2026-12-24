import { findScheduleProblem } from './schedule-problems.js';

describe('findScheduleProblem', () => {
  it('accepts an empty week', () => {
    expect(findScheduleProblem([])).toBeNull();
  });

  it('accepts a day with a lunch break', () => {
    expect(
      findScheduleProblem([
        { weekday: 1, startTime: '14:00', endTime: '18:00' },
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
      ]),
    ).toBeNull();
  });

  it('accepts intervals that touch end to start', () => {
    expect(
      findScheduleProblem([
        { weekday: 2, startTime: '09:00', endTime: '13:00' },
        { weekday: 2, startTime: '13:00', endTime: '16:00' },
      ]),
    ).toBeNull();
  });

  it('accepts the same hours on different days', () => {
    expect(
      findScheduleProblem([
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
        { weekday: 2, startTime: '09:00', endTime: '13:00' },
      ]),
    ).toBeNull();
  });

  it('rejects an interval that ends before it starts', () => {
    expect(
      findScheduleProblem([
        { weekday: 1, startTime: '18:00', endTime: '09:00' },
      ]),
    ).toBe('On day 1, 18:00 must be earlier than 09:00');
  });

  it('rejects an interval that ends when it starts', () => {
    expect(
      findScheduleProblem([
        { weekday: 1, startTime: '09:00', endTime: '09:00' },
      ]),
    ).not.toBeNull();
  });

  it('rejects overlapping intervals given in any order', () => {
    expect(
      findScheduleProblem([
        { weekday: 3, startTime: '12:00', endTime: '16:00' },
        { weekday: 3, startTime: '09:00', endTime: '13:00' },
      ]),
    ).toBe('On day 3, 09:00-13:00 overlaps 12:00-16:00');
  });

  it('rejects an interval inside another one', () => {
    expect(
      findScheduleProblem([
        { weekday: 4, startTime: '09:00', endTime: '18:00' },
        { weekday: 4, startTime: '10:00', endTime: '11:00' },
      ]),
    ).not.toBeNull();
  });
});
