import { BadRequestException } from '@nestjs/common';
import { MAX_ID, ParseIdPipe } from './parse-id.pipe.js';

const metadata = { type: 'param', data: 'id' } as const;

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it('turns a numeric string into a number', () => {
    expect(pipe.transform('42', metadata)).toBe(42);
  });

  it('accepts the largest id the database can store', () => {
    expect(pipe.transform(String(MAX_ID), metadata)).toBe(MAX_ID);
  });

  it.each(['0', '-1', '1.5', 'abc', '', String(MAX_ID + 1), '99999999999'])(
    'rejects %j',
    (value) => {
      expect(() => pipe.transform(value, metadata)).toThrow(
        BadRequestException,
      );
    },
  );

  it('rejects a missing value unless it is optional', () => {
    expect(() => pipe.transform(undefined, metadata)).toThrow(
      BadRequestException,
    );
    expect(
      new ParseIdPipe({ optional: true }).transform(undefined, metadata),
    ).toBeUndefined();
  });
});
