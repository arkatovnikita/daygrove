import { readId } from './read-id.ts';

describe('readId', () => {
  it.each([
    ['3', 3],
    ['42', 42],
  ])('reads %s as %i', (value, expected) => {
    expect(readId(value)).toBe(expected);
  });

  it.each([null, '', '0', '-1', '1.5', 'abc', '3abc', '01', '99999999999'])(
    'ignores %s',
    (value) => {
      expect(readId(value)).toBeNull();
    },
  );
});
