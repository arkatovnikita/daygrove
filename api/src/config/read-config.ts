export interface AppConfig {
  databaseUrl: string;
  jwtSecret: string;
  port: number;
}

type Environment = Record<string, string | undefined>;

const EXAMPLE_VALUE = 'change-me';
const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_PORT = 3000;

function checkDatabaseUrl(value: string | undefined): string | null {
  if (value === undefined || value === '') {
    return 'DATABASE_URL is not set';
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return 'DATABASE_URL must be a postgresql:// address';
  }
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    return 'DATABASE_URL must be a postgresql:// address';
  }
  if (decodeURIComponent(url.password) === EXAMPLE_VALUE) {
    return 'DATABASE_URL still has the password from .env.example';
  }
  return null;
}

function checkJwtSecret(value: string | undefined): string | null {
  if (value === undefined || value === '') {
    return 'JWT_SECRET is not set';
  }
  if (value === EXAMPLE_VALUE) {
    return 'JWT_SECRET is still the value from .env.example';
  }
  if (value.length < MIN_JWT_SECRET_LENGTH) {
    return `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`;
  }
  return null;
}

function readPort(value: string | undefined): number | null {
  if (value === undefined || value === '') {
    return DEFAULT_PORT;
  }
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : null;
}

export function readConfig(env: Environment): AppConfig {
  const port = readPort(env.PORT);
  const problems = [
    checkDatabaseUrl(env.DATABASE_URL),
    checkJwtSecret(env.JWT_SECRET),
    port === null ? 'PORT must be a whole number from 1 to 65535' : null,
  ].filter((problem) => problem !== null);

  if (problems.length > 0 || port === null) {
    throw new Error(
      [
        'Cannot start. Fix these settings:',
        ...problems.map((problem) => `- ${problem}`),
      ].join('\n'),
    );
  }

  return {
    databaseUrl: env.DATABASE_URL as string,
    jwtSecret: env.JWT_SECRET as string,
    port,
  };
}
