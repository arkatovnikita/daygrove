import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Temporal } from 'temporal-polyfill';
import {
  bearer,
  createService,
  createTestApp,
  createUser,
  resetDatabase,
  TestUser,
} from './helpers.js';

const clinicToday = () => Temporal.Now.plainDateISO('Europe/London');

describe('Availability (e2e)', () => {
  let app: INestApplication<App>;
  let admin: TestUser;
  let doctorId: number;
  let consultationId: number;
  let fillingId: number;

  const futureDate = clinicToday().add({ days: 14 }).toString();

  const availability = (
    query: Record<string, string | number>,
    id = doctorId,
  ) =>
    request(app.getHttpServer())
      .get(`/doctors/${id}/availability`)
      .query(query);

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase();
    admin = await createUser(app, 'admin');
    consultationId = await createService('Consultation', 30);
    fillingId = await createService('Filling', 90);

    const doctor = await request(app.getHttpServer())
      .post('/doctors')
      .set(bearer(admin))
      .send({
        email: 'olivia@test.example',
        name: 'Dr. Olivia Brown',
        password: 'first-login-password',
        specialty: 'General dentist',
      })
      .expect(201);
    doctorId = doctor.body.id;

    await request(app.getHttpServer())
      .put(`/doctors/${doctorId}/services`)
      .set(bearer(admin))
      .send({ serviceIds: [consultationId] })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/doctors/${doctorId}/working-hours`)
      .set(bearer(admin))
      .send({
        intervals: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
          weekday,
          startTime: '09:00',
          endTime: '10:00',
        })),
      })
      .expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists every start where the visit fits', async () => {
    const response = await availability({
      serviceId: consultationId,
      date: futureDate,
    }).expect(200);

    expect(response.body.date).toBe(futureDate);
    expect(response.body.timeZone).toBe('Europe/London');
    expect(
      response.body.slots.map((slot: { time: string }) => slot.time),
    ).toEqual(['09:00', '09:15', '09:30']);
  });

  it('is empty on a day off', async () => {
    await request(app.getHttpServer())
      .post(`/doctors/${doctorId}/days-off`)
      .set(bearer(admin))
      .send({ from: futureDate })
      .expect(201);

    const response = await availability({
      serviceId: consultationId,
      date: futureDate,
    }).expect(200);

    expect(response.body.slots).toEqual([]);
  });

  it('is empty for a day that has already passed', async () => {
    const response = await availability({
      serviceId: consultationId,
      date: clinicToday().subtract({ days: 1 }).toString(),
    }).expect(200);

    expect(response.body.slots).toEqual([]);
  });

  it('refuses a service the doctor does not provide', () => {
    return availability({ serviceId: fillingId, date: futureDate }).expect(400);
  });

  it('answers 404 for an unknown service or doctor', async () => {
    await availability({ serviceId: 999, date: futureDate }).expect(404);
    await availability(
      { serviceId: consultationId, date: futureDate },
      999,
    ).expect(404);
  });

  it.each([
    ['a missing serviceId', { date: '2027-01-05' }],
    [
      'a serviceId that is not a number',
      { serviceId: 'abc', date: '2027-01-05' },
    ],
    ['a date in the wrong format', { serviceId: 1, date: '05.01.2027' }],
    ['a date that does not exist', { serviceId: 1, date: '2027-02-30' }],
  ])('rejects %s', async (_case, query) => {
    await availability(query).expect(400);
  });
});
