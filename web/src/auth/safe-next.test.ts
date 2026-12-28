import { safeNext, withNext } from './safe-next.ts';

describe('safeNext', () => {
  it.each(['/', '/book', '/book?serviceId=1&doctorId=2'])(
    'keeps the address %s on this site',
    (value) => {
      expect(safeNext(value)).toBe(value);
    },
  );

  it.each([
    null,
    '',
    'book',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    'javascript:alert(1)',
  ])('replaces %s with the home page', (value) => {
    expect(safeNext(value)).toBe('/');
  });
});

describe('withNext', () => {
  it('adds the address to come back to', () => {
    expect(withNext('/login', '/book?serviceId=1&doctorId=2')).toBe(
      '/login?next=%2Fbook%3FserviceId%3D1%26doctorId%3D2',
    );
  });

  it('leaves the home page out', () => {
    expect(withNext('/login', '/')).toBe('/login');
  });
});
