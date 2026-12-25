import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from 'argon2';
import { App } from 'supertest/types.js';
import { Temporal } from 'temporal-polyfill';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Role } from '../src/auth/auth-user.js';
import { CLINIC_TIME_ZONE } from '../src/availability/slots.js';
import { db } from '../src/prisma/db.js';

export const TEST_PASSWORD = 'test-password-123';

export interface TestUser {
  id: number;
  email: string;
  token: string;
}

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

export async function resetDatabase(): Promise<void> {
  await db.execute(
    db.raw
      .sql`TRUNCATE appointments, days_off, working_hours, doctor_services, doctors, users, services RESTART IDENTITY CASCADE`
      .affectedCount()
      .build(),
  );
}

export async function createUser(
  app: INestApplication,
  role: Role,
  email = `${role}@test.example`,
): Promise<TestUser> {
  const user = await db.orm.public.User.create({
    email,
    name: `Test ${role}`,
    role,
    passwordHash: await hash(TEST_PASSWORD),
  });

  const token = await app
    .get(JwtService)
    .signAsync({ sub: user.id, role: user.role });

  return { id: user.id, email: user.email, token };
}

export async function createService(
  name: string,
  durationMinutes = 30,
): Promise<number> {
  const service = await db.orm.public.Service.create({
    name,
    durationMinutes,
    pricePence: 4000,
  });
  return service.id;
}

export function bearer(user: TestUser): { Authorization: string } {
  return { Authorization: `Bearer ${user.token}` };
}

export function clinicToday(): Temporal.PlainDate {
  return Temporal.Now.plainDateISO(CLINIC_TIME_ZONE);
}

export function nextClinicDate(month: number, day: number): string {
  const today = clinicToday();
  const thisYear = today.with({ month, day });
  const earliest = today.add({ days: 2 });

  return Temporal.PlainDate.compare(thisYear, earliest) >= 0
    ? thisYear.toString()
    : thisYear.add({ years: 1 }).toString();
}

export function clinicInstant(date: string, time: string): string {
  return Temporal.PlainDateTime.from(`${date}T${time}`)
    .toZonedDateTime(CLINIC_TIME_ZONE)
    .toInstant()
    .toString();
}
