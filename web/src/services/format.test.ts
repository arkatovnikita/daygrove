import { formatDuration, formatPrice } from './format.ts';

describe('formatPrice', () => {
  it.each([
    [4000, '£40.00'],
    [12050, '£120.50'],
    [99, '£0.99'],
    [150000, '£1,500.00'],
  ])('shows %i pence as %s', (pence, expected) => {
    expect(formatPrice(pence)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it.each([
    [15, '15 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [120, '2 h'],
  ])('shows %i minutes as %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});
