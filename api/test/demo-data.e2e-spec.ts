import { INestApplication } from '@nestjs/common';
import { verify } from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Temporal } from 'temporal-polyfill';
import { CLINIC_TIME_ZONE } from '../src/availability/slots.js';
import { db } from '../src/prisma/db.js';
import { nthWorkingDay, resetDemoData } from '../src/prisma/demo-data.js';
import { createService, createTestApp, resetDatabase } from './helpers.js';

const friday = Temporal.PlainDate.from('2027-01-01');

async function visitsInClinicTime() {
  const appointments = await db.orm.public.Appointment.include(
    'doctor',
    (doctor) =>
      doctor.include('user', (user) => user.select('name')).select('id'),
  )
    .include('client', (client) => client.select('name'))
    .include('service', (service) => service.select('name'))
    .orderBy((appointment) => appointment.id.asc())
    .all();

  return appointments.map((appointment) => {
    const start = Temporal.Instant.fromEpochMilliseconds(
      appointment.startsAt.getTime(),
    ).toZonedDateTimeISO(CLINIC_TIME_ZONE);
    const end = Temporal.Instant.fromEpochMilliseconds(
      appointment.endsAt.getTime(),
    ).toZonedDateTimeISO(CLINIC_TIME_ZONE);
    return [
      appointment.doctor?.user?.name,
      appointment.client?.name,
      appointment.service?.name,
      `${start.toPlainDate()} ${start.toPlainTime().toString({ smallestUnit: 'minute' })}–${end.toPlainTime().toString({ smallestUnit: 'minute' })}`,
      appointment.status,
    ];
  });
}

describe('Demo data reset (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await app.close();
  });

  it('removes what visitors added and starts the ids again', async () => {
    await createService('Dental X-ray', 15);
    await db.orm.public.User.create({
      email: 'visitor@example.com',
      name: 'Visitor',
      role: 'client',
      passwordHash: 'not-a-real-hash',
    });

    await resetDemoData(db, friday);

    const services = await db.orm.public.Service.orderBy((service) =>
      service.id.asc(),
    ).all();
    expect(services.map((service) => [service.id, service.name])).toEqual([
      [1, 'Consultation'],
      [2, 'Teeth cleaning'],
      [3, 'Filling'],
      [4, 'Teeth whitening'],
    ]);
    const users = await db.orm.public.User.orderBy((user) =>
      user.id.asc(),
    ).all();
    expect(users.map((user) => [user.email, user.role])).toEqual([
      ['admin@daygrove.test', 'admin'],
      ['client@daygrove.test', 'client'],
      ['doctor@daygrove.test', 'doctor'],
      ['james.wilson@daygrove.test', 'doctor'],
      ['amelia.clarke@daygrove.test', 'client'],
      ['noah.patel@daygrove.test', 'client'],
    ]);
    expect(await db.orm.public.DayOff.all()).toEqual([]);
  });

  it('books demo visits on the next working days of each doctor', async () => {
    await resetDemoData(db, friday);

    expect(await visitsInClinicTime()).toEqual([
      [
        'Dr. Olivia Brown',
        'Demo Client',
        'Consultation',
        '2027-01-04 09:30–10:00',
        'booked',
      ],
      [
        'Dr. Olivia Brown',
        'Amelia Clarke',
        'Teeth cleaning',
        '2027-01-04 11:00–12:00',
        'booked',
      ],
      [
        'Dr. Olivia Brown',
        'Noah Patel',
        'Filling',
        '2027-01-05 14:00–15:30',
        'booked',
      ],
      [
        'Dr. James Wilson',
        'Noah Patel',
        'Teeth whitening',
        '2027-01-02 10:30–11:15',
        'booked',
      ],
      [
        'Dr. James Wilson',
        'Demo Client',
        'Consultation',
        '2027-01-03 16:00–16:30',
        'booked',
      ],
    ]);
  });

  it('gives the same data when it runs again', async () => {
    await resetDemoData(db, friday);
    const first = await visitsInClinicTime();

    await resetDemoData(db, friday);

    expect(await visitsInClinicTime()).toEqual(first);
    expect(await db.orm.public.User.all()).toHaveLength(6);
  });

  it('lets the demo accounts log in and keeps visitors out', async () => {
    await resetDemoData(db, friday);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'client@daygrove.test', password: 'demo-client-password' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@daygrove.test', password: 'demo-admin-password' })
      .expect(200);
    for (const email of [
      'amelia.clarke@daygrove.test',
      'noah.patel@daygrove.test',
    ]) {
      const visitor = await db.orm.public.User.firstOrThrow({ email });
      for (const password of [
        'demo-client-password',
        'demo-admin-password',
        'demo-doctor-password',
      ]) {
        expect(await verify(visitor.passwordHash, password)).toBe(false);
      }
    }
  });

  it('makes every service with a doctor bookable', async () => {
    await resetDemoData(db, friday);

    const response = await request(app.getHttpServer())
      .get('/services')
      .expect(200);
    expect(
      response.body.map((service: { available: boolean }) => service.available),
    ).toEqual([true, true, true, true]);
  });
});

describe('nthWorkingDay', () => {
  it.each([
    ['2027-01-01', [1, 2, 3, 4, 5], 1, '2027-01-04'],
    ['2027-01-01', [1, 2, 3, 4, 5], 2, '2027-01-05'],
    ['2027-01-05', [1, 2, 3, 4, 5], 1, '2027-01-06'],
    ['2027-01-05', [3, 4, 5, 6, 7], 1, '2027-01-06'],
    ['2027-01-03', [3, 4, 5, 6, 7], 1, '2027-01-06'],
  ])('from %s on days %j, day %i is %s', (today, days, n, expected) => {
    expect(
      nthWorkingDay(Temporal.PlainDate.from(today), days, n).toString(),
    ).toBe(expected);
  });
});
