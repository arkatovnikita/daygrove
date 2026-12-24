import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import {
  bearer,
  createService,
  createTestApp,
  createUser,
  resetDatabase,
  TestUser,
} from './helpers.js';

describe('Doctors (e2e)', () => {
  let app: INestApplication<App>;
  let admin: TestUser;
  let client: TestUser;
  let doctorId: number;
  let consultationId: number;
  let fillingId: number;

  const newDoctor = {
    email: 'olivia@test.example',
    name: 'Dr. Olivia Brown',
    password: 'first-login-password',
    specialty: 'General dentist',
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase();
    admin = await createUser(app, 'admin');
    client = await createUser(app, 'client');
    consultationId = await createService('Consultation');
    fillingId = await createService('Filling', 90);

    const created = await request(app.getHttpServer())
      .post('/doctors')
      .set(bearer(admin))
      .send(newDoctor)
      .expect(201);
    doctorId = created.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /doctors', () => {
    it('creates a doctor who can log in', async () => {
      const login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: newDoctor.email, password: newDoctor.password })
        .expect(200);

      const me = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200);

      expect(me.body.role).toBe('doctor');
    });

    it('rejects an email that is already registered', () => {
      return request(app.getHttpServer())
        .post('/doctors')
        .set(bearer(admin))
        .send(newDoctor)
        .expect(409);
    });

    it('is forbidden for a client', () => {
      return request(app.getHttpServer())
        .post('/doctors')
        .set(bearer(client))
        .send({ ...newDoctor, email: 'other@test.example' })
        .expect(403);
    });
  });

  describe('doctor services', () => {
    const setServices = (serviceIds: number[], user = admin) =>
      request(app.getHttpServer())
        .put(`/doctors/${doctorId}/services`)
        .set(bearer(user))
        .send({ serviceIds });

    it('replaces the whole list', async () => {
      await setServices([consultationId, fillingId]).expect(200);
      const response = await setServices([fillingId]).expect(200);

      expect(response.body.serviceIds).toEqual([fillingId]);
    });

    it('keeps the old list when a service does not exist', async () => {
      await setServices([consultationId]).expect(200);
      await setServices([fillingId, 999]).expect(400);

      const doctors = await request(app.getHttpServer())
        .get('/doctors')
        .expect(200);
      expect(doctors.body[0].serviceIds).toEqual([consultationId]);
    });

    it('filters doctors by service', async () => {
      await setServices([fillingId]).expect(200);

      const withFilling = await request(app.getHttpServer())
        .get(`/doctors?serviceId=${fillingId}`)
        .expect(200);
      const withConsultation = await request(app.getHttpServer())
        .get(`/doctors?serviceId=${consultationId}`)
        .expect(200);

      expect(withFilling.body).toHaveLength(1);
      expect(withConsultation.body).toHaveLength(0);
    });

    it('is forbidden for a client', () => {
      return setServices([consultationId], client).expect(403);
    });

    it.each(['abc', '0', '99999999999'])('rejects the id %s', async (id) => {
      await request(app.getHttpServer())
        .put(`/doctors/${id}/services`)
        .set(bearer(admin))
        .send({ serviceIds: [] })
        .expect(400);
    });

    it('answers 404 for a doctor that does not exist', () => {
      return request(app.getHttpServer())
        .put('/doctors/999/services')
        .set(bearer(admin))
        .send({ serviceIds: [] })
        .expect(404);
    });
  });

  describe('working hours', () => {
    const setHours = (
      intervals: { weekday: number; startTime: string; endTime: string }[],
    ) =>
      request(app.getHttpServer())
        .put(`/doctors/${doctorId}/working-hours`)
        .set(bearer(admin))
        .send({ intervals });

    it('saves a week and returns it in order', async () => {
      await setHours([
        { weekday: 2, startTime: '09:00', endTime: '13:00' },
        { weekday: 1, startTime: '14:00', endTime: '18:00' },
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
      ]).expect(200);

      const response = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/working-hours`)
        .expect(200);

      expect(response.body).toEqual([
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
        { weekday: 1, startTime: '14:00', endTime: '18:00' },
        { weekday: 2, startTime: '09:00', endTime: '13:00' },
      ]);
    });

    it('rejects overlapping intervals and keeps the old week', async () => {
      await setHours([
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
      ]).expect(200);

      await setHours([
        { weekday: 1, startTime: '09:00', endTime: '13:00' },
        { weekday: 1, startTime: '12:00', endTime: '16:00' },
      ]).expect(400);

      const response = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/working-hours`)
        .expect(200);
      expect(response.body).toHaveLength(1);
    });

    it('rejects a time in the wrong format', () => {
      return setHours([
        { weekday: 1, startTime: '9am', endTime: '13:00' },
      ]).expect(400);
    });
  });

  describe('days off', () => {
    const addDaysOff = (body: { from: string; to?: string }) =>
      request(app.getHttpServer())
        .post(`/doctors/${doctorId}/days-off`)
        .set(bearer(admin))
        .send(body);

    it('adds a range without repeating days that already exist', async () => {
      await addDaysOff({ from: '2027-01-10', to: '2027-01-12' }).expect(201);
      const response = await addDaysOff({
        from: '2027-01-12',
        to: '2027-01-13',
      }).expect(201);

      expect(response.body).toEqual([
        { date: '2027-01-10' },
        { date: '2027-01-11' },
        { date: '2027-01-12' },
        { date: '2027-01-13' },
      ]);
    });

    it.each([
      ['a day that does not exist', { from: '2027-02-30' }],
      ['an end before the start', { from: '2027-01-20', to: '2027-01-10' }],
      ['more than 60 days', { from: '2027-01-01', to: '2027-12-31' }],
    ])('rejects %s', async (_case, body) => {
      await addDaysOff(body).expect(400);
    });

    it('removes a day off once', async () => {
      await addDaysOff({ from: '2026-12-31' }).expect(201);

      await request(app.getHttpServer())
        .delete(`/doctors/${doctorId}/days-off/2026-12-31`)
        .set(bearer(admin))
        .expect(204);

      await request(app.getHttpServer())
        .delete(`/doctors/${doctorId}/days-off/2026-12-31`)
        .set(bearer(admin))
        .expect(404);
    });
  });
});
