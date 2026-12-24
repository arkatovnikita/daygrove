import { execSync } from 'node:child_process';

export default function setup(): void {
  execSync('npx prisma db migrate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
  });
}
