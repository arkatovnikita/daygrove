import { fitsWorkingHours } from './fits-working-hours.js';

const monday = [
  { weekday: 1, startTime: '09:00', endTime: '13:00' },
  { weekday: 1, startTime: '14:00', endTime: '18:00' },
];

const visit = (startsAt: string, endsAt: string) =>
  fitsWorkingHours(new Date(startsAt), new Date(endsAt), monday);

describe('fitsWorkingHours', () => {
  it('accepts a visit inside an interval', () => {
    expect(visit('2027-01-25T16:00:00Z', '2027-01-25T16:30:00Z')).toBe(true);
  });

  it('accepts a visit that ends exactly when the interval ends', () => {
    expect(visit('2027-01-25T12:30:00Z', '2027-01-25T13:00:00Z')).toBe(true);
  });

  it('refuses a visit that runs into the lunch break', () => {
    expect(visit('2027-01-25T12:30:00Z', '2027-01-25T14:00:00Z')).toBe(false);
  });

  it('refuses a visit on a day the doctor does not work', () => {
    expect(visit('2027-01-26T10:00:00Z', '2027-01-26T10:30:00Z')).toBe(false);
  });

  it('reads the visit in London time', () => {
    expect(visit('2027-07-05T08:00:00Z', '2027-07-05T08:30:00Z')).toBe(true);
    expect(visit('2027-01-25T08:00:00Z', '2027-01-25T08:30:00Z')).toBe(false);
  });
});
