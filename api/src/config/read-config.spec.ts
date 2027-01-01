import { readConfig } from './read-config.js';

const good = {
  DATABASE_URL: 'postgresql://daygrove:s3cret-pass@localhost:5432/daygrove',
  JWT_SECRET: 'a-long-enough-secret-for-signing-tokens',
};

function problemsOf(env: Record<string, string | undefined>): string {
  try {
    readConfig(env);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('readConfig did not complain');
}

describe('readConfig', () => {
  it('returns the settings and port 3000 by default', () => {
    expect(readConfig(good)).toEqual({
      databaseUrl: good.DATABASE_URL,
      jwtSecret: good.JWT_SECRET,
      port: 3000,
    });
  });

  it('takes the port from PORT', () => {
    expect(readConfig({ ...good, PORT: '8080' }).port).toBe(8080);
  });

  it('accepts the short postgres:// form', () => {
    const url = 'postgres://daygrove:s3cret-pass@db.example.com/daygrove';
    expect(readConfig({ ...good, DATABASE_URL: url }).databaseUrl).toBe(url);
  });

  it('lists every missing setting at once', () => {
    expect(problemsOf({})).toBe(
      [
        'Cannot start. Fix these settings:',
        '- DATABASE_URL is not set',
        '- JWT_SECRET is not set',
      ].join('\n'),
    );
  });

  it('treats an empty value as missing', () => {
    expect(problemsOf({ DATABASE_URL: '', JWT_SECRET: '' })).toBe(
      [
        'Cannot start. Fix these settings:',
        '- DATABASE_URL is not set',
        '- JWT_SECRET is not set',
      ].join('\n'),
    );
  });

  it('refuses the values from .env.example', () => {
    expect(
      problemsOf({
        DATABASE_URL: 'postgresql://daygrove:change-me@localhost:5432/daygrove',
        JWT_SECRET: 'change-me',
      }),
    ).toBe(
      [
        'Cannot start. Fix these settings:',
        '- DATABASE_URL still has the password from .env.example',
        '- JWT_SECRET is still the value from .env.example',
      ].join('\n'),
    );
  });

  it('wants a JWT secret of at least 32 characters', () => {
    expect(problemsOf({ ...good, JWT_SECRET: 'x'.repeat(31) })).toContain(
      '- JWT_SECRET must be at least 32 characters long',
    );
    expect(readConfig({ ...good, JWT_SECRET: 'x'.repeat(32) }).jwtSecret).toBe(
      'x'.repeat(32),
    );
  });

  it.each(['not a url', 'mysql://user:pass@localhost/daygrove'])(
    'refuses DATABASE_URL %s',
    (value) => {
      expect(problemsOf({ ...good, DATABASE_URL: value })).toContain(
        '- DATABASE_URL must be a postgresql:// address',
      );
    },
  );

  it.each(['0', '65536', '30.5', 'abc', '-1'])('refuses PORT %s', (value) => {
    expect(problemsOf({ ...good, PORT: value })).toBe(
      [
        'Cannot start. Fix these settings:',
        '- PORT must be a whole number from 1 to 65535',
      ].join('\n'),
    );
  });

  it('never shows the values themselves', () => {
    const message = problemsOf({
      DATABASE_URL: 'mysql://user:very-secret-password@localhost/daygrove',
      JWT_SECRET: 'short-secret-value',
    });
    expect(message).not.toContain('very-secret-password');
    expect(message).not.toContain('short-secret-value');
  });
});
