import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from 'argon2';
import { App } from 'supertest/types.js';
import { Temporal } from 'temporal-polyfill';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { Clock } from '../src/clock/clock.js';
import type { Role } from '../src/auth/auth-user.js';
import { CLINIC_TIME_ZONE } from '../src/availability/slots.js';
import { db } from '../src/prisma/db.js';

export const TEST_PASSWORD = 'test-password-123';

export interface TestUser {
  id: number;
  email: string;
  token: string;
}

export class TestClock extends Clock {
  private frozenAt: Temporal.Instant | undefined;

  override now(): Temporal.Instant {
    return this.frozenAt ?? super.now();
  }

  freezeAt(instant: string): void {
    this.frozenAt = Temporal.Instant.from(instant);
  }

  unfreeze(): void {
    this.frozenAt = undefined;
  }
}

export const testClock = new TestClock();

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(Clock)
    .useValue(testClock)
    .compile();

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

export async function doctorToken(
  app: INestApplication,
  doctorId: number,
): Promise<string> {
  const doctor = await db.orm.public.Doctor.first({ id: doctorId });
  if (doctor === null) {
    throw new Error(`Doctor ${doctorId} does not exist`);
  }

  return app.get(JwtService).signAsync({ sub: doctor.userId, role: 'doctor' });
}

export function clinicToday(): Temporal.PlainDate {
  return Temporal.Now.plainDateISO(CLINIC_TIME_ZONE);
}

export function clinicInstant(date: string, time: string): string {
  return Temporal.PlainDateTime.from(`${date}T${time}`)
    .toZonedDateTime(CLINIC_TIME_ZONE)
    .toInstant()
    .toString();
}
