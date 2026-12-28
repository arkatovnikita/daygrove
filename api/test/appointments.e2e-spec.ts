import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Temporal } from 'temporal-polyfill';
import { db } from '../src/prisma/db.js';
import {
  bearer,
  clinicInstant,
  clinicToday,
  createService,
  createTestApp,
  createUser,
  doctorToken,
  resetDatabase,
  testClock,
  TestUser,
} from './helpers.js';

interface SlotBody {
  startsAt: string;
  time: string;
}

const futureDate = clinicToday().add({ days: 14 }).toString();
const seasons = {
  winter: { date: '2027-01-20', now: '2027-01-06T12:00:00Z' },
  summer: { date: '2027-07-20', now: '2027-07-06T12:00:00Z' },
};

describe('Appointments (e2e)', () => {
  let app: INestApplication<App>;
  let admin: TestUser;
  let anna: TestUser;
  let ben: TestUser;
  let doctorId: number;
  let consultationId: number;
  let fillingId: number;

  const freeSlots = async (serviceId = consultationId) => {
    const response = await request(app.getHttpServer())
      .get(`/doctors/${doctorId}/availability`)
      .query({ serviceId, date: futureDate })
      .expect(200);
    return response.body.slots as SlotBody[];
  };

  const startAt = async (time: string, serviceId = consultationId) => {
    const slot = (await freeSlots(serviceId)).find(
      (candidate) => candidate.time === time,
    );
    if (slot === undefined) {
      throw new Error(`No free slot at ${time}`);
    }
    return slot.startsAt;
  };

  const book = (
    user: TestUser,
    startsAt: string,
    serviceId = consultationId,
    withDoctorId = doctorId,
  ) =>
    request(app.getHttpServer())
      .post('/appointments')
      .set(bearer(user))
      .send({ doctorId: withDoctorId, serviceId, startsAt });

  const createDoctor = async (email: string, name: string) => {
    const doctor = await request(app.getHttpServer())
      .post('/doctors')
      .set(bearer(admin))
      .send({
        email,
        name,
        password: 'first-login-password',
        specialty: 'General dentist',
      })
      .expect(201);
    const id = doctor.body.id as number;

    await request(app.getHttpServer())
      .put(`/doctors/${id}/services`)
      .set(bearer(admin))
      .send({ serviceIds: [consultationId, fillingId] })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/doctors/${id}/working-hours`)
      .set(bearer(admin))
      .send({
        intervals: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
          weekday,
          startTime: '09:00',
          endTime: '11:00',
        })),
      })
      .expect(200);

    return id;
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    testClock.unfreeze();
    await resetDatabase();
    admin = await createUser(app, 'admin');
    anna = await createUser(app, 'client', 'anna@test.example');
    ben = await createUser(app, 'client', 'ben@test.example');
    consultationId = await createService('Consultation', 30);
    fillingId = await createService('Filling', 90);

    doctorId = await createDoctor('olivia@test.example', 'Dr. Olivia Brown');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('booking horizon', () => {
    const today = '2027-01-06';
    const lastDay = '2027-04-06';
    const firstDayTooFar = '2027-04-07';

    const slotsOn = async (date: string) => {
      const response = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/availability`)
        .query({ serviceId: consultationId, date })
        .expect(200);
      return response.body.slots as SlotBody[];
    };

    beforeEach(() => {
      testClock.freezeAt(`${today}T12:00:00Z`);
    });

    it('offers times up to 90 days ahead and none after', async () => {
      expect(await slotsOn(lastDay)).not.toEqual([]);
      expect(await slotsOn(firstDayTooFar)).toEqual([]);
    });

    it('books the last day of the horizon', async () => {
      await book(anna, clinicInstant(lastDay, '09:00')).expect(201);
    });

    it.each([
      ['the 91st day', clinicInstant(firstDayTooFar, '09:00')],
      ['the year 9999', '9999-12-31T09:00:00Z'],
    ])('refuses a booking on %s', async (_case, startsAt) => {
      const response = await book(anna, startsAt).expect(400);
      expect(response.body.message).toBe(
        'This time is not offered for booking',
      );
    });
  });

  describe('POST /appointments', () => {
    it('books a free start and shows it in GET /appointments/me', async () => {
      const startsAt = await startAt('09:00');

      const booked = await book(anna, startsAt).expect(201);
      expect(booked.body.startsAt).toBe(startsAt);
      expect(booked.body).toMatchObject({
        doctorId,
        doctorName: 'Dr. Olivia Brown',
        serviceId: consultationId,
        serviceName: 'Consultation',
        date: futureDate,
        time: '09:00',
        status: 'booked',
      });

      const mine = await request(app.getHttpServer())
        .get('/appointments/me')
        .set(bearer(anna))
        .expect(200);
      expect(mine.body).toEqual([booked.body]);
    });

    it('removes the booked time from the free starts', async () => {
      await book(anna, await startAt('09:00')).expect(201);

      const times = (await freeSlots()).map((slot) => slot.time);
      expect(times).not.toContain('09:00');
      expect(times).not.toContain('09:15');
      expect(times).toContain('09:30');
    });

    it('answers 409 when the time is already taken', async () => {
      const startsAt = await startAt('09:00');
      await book(anna, startsAt).expect(201);

      await book(ben, startsAt).expect(409);
    });

    it('does not let a long visit run over a short one', async () => {
      const fillingStart = await startAt('09:00', fillingId);
      await book(anna, await startAt('10:00')).expect(201);

      await book(ben, fillingStart, fillingId).expect(409);
    });

    it('lets visits follow each other end to start', async () => {
      await book(anna, await startAt('09:00')).expect(201);
      await book(ben, await startAt('09:30')).expect(201);
    });

    it.each([
      ['not on the 15 minute grid', '09:05', 'winter'],
      ['not on the 15 minute grid', '09:05', 'summer'],
      ['too late for the visit to end in time', '10:45', 'winter'],
      ['too late for the visit to end in time', '10:45', 'summer'],
      ['before the doctor starts', '08:00', 'winter'],
      ['before the doctor starts', '08:00', 'summer'],
    ] as const)(
      'refuses a start %s (%s in %s)',
      async (_case, time, season) => {
        testClock.freezeAt(seasons[season].now);

        await book(anna, clinicInstant(seasons[season].date, time)).expect(400);
      },
    );

    it('books London time in summer one hour earlier in UTC', async () => {
      testClock.freezeAt(seasons.summer.now);

      const booked = await book(
        anna,
        clinicInstant(seasons.summer.date, '09:00'),
      ).expect(201);

      expect(booked.body.startsAt).toBe(`${seasons.summer.date}T08:00:00Z`);
      expect(booked.body.time).toBe('09:00');
    });

    it('refuses a day off', async () => {
      const startsAt = await startAt('09:00');
      await request(app.getHttpServer())
        .post(`/doctors/${doctorId}/days-off`)
        .set(bearer(admin))
        .send({ from: futureDate })
        .expect(201);

      await book(anna, startsAt).expect(400);
    });

    it('refuses a time in the past', async () => {
      const yesterday = clinicToday().subtract({ days: 1 }).toString();

      await book(anna, clinicInstant(yesterday, '09:00')).expect(400);
    });

    it.each([
      ['without a time zone', '2027-01-18T09:00:00'],
      ['in the wrong format', '18.01.2027 09:00'],
      ['on a day that does not exist', '2027-02-30T09:00:00Z'],
    ])('rejects a start %s', async (_case, startsAt) => {
      await book(anna, startsAt).expect(400);
    });

    it('is only for clients', async () => {
      const startsAt = await startAt('09:00');

      await request(app.getHttpServer())
        .post('/appointments')
        .send({ doctorId, serviceId: consultationId, startsAt })
        .expect(401);
      await book(admin, startsAt).expect(403);
    });
  });

  it('lets only one of 10 simultaneous requests book the same time', async () => {
    const clients = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        createUser(app, 'client', `client${index}@race.example`),
      ),
    );
    const times = ['09:00', '09:30', '10:00'];
    const starts = await Promise.all(times.map((time) => startAt(time)));

    for (const startsAt of starts) {
      const responses = await Promise.all(
        clients.map((client) => book(client, startsAt)),
      );
      const statuses = responses
        .map((response) => response.status)
        .sort((first, second) => first - second);

      expect(statuses).toEqual([
        201, 409, 409, 409, 409, 409, 409, 409, 409, 409,
      ]);
    }

    const rows = await db.orm.public.Appointment.where({
      doctorId,
      status: 'booked',
    }).all();
    expect(rows).toHaveLength(times.length);
  });

  describe('one client and several doctors', () => {
    it('does not let a client see two doctors at the same time', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      const startsAt = await startAt('09:00');
      await book(anna, startsAt).expect(201);

      const second = await book(anna, startsAt, consultationId, jamesId).expect(
        409,
      );
      expect(second.body.message).toBe(
        'You already have an appointment at this time',
      );

      await book(ben, startsAt, consultationId, jamesId).expect(201);
    });

    it('lets a client go from one doctor straight to another', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      await book(anna, await startAt('09:00')).expect(201);
      await book(anna, await startAt('09:30'), consultationId, jamesId).expect(
        201,
      );
    });

    it('books only one of 5 simultaneous requests to 5 doctors', async () => {
      const doctorIds = [doctorId];
      for (let index = 1; index < 5; index++) {
        doctorIds.push(
          await createDoctor(`doctor${index}@test.example`, `Dr. ${index}`),
        );
      }

      for (const time of ['09:00', '09:30', '10:00']) {
        const startsAt = await startAt(time);
        const responses = await Promise.all(
          doctorIds.map((id) => book(anna, startsAt, consultationId, id)),
        );
        const statuses = responses
          .map((response) => response.status)
          .sort((first, second) => first - second);

        expect(statuses).toEqual([201, 409, 409, 409, 409]);
      }
    });
  });

  describe('POST /appointments/:id/cancel', () => {
    const cancel = (user: TestUser, id: number | string) =>
      request(app.getHttpServer())
        .post(`/appointments/${id}/cancel`)
        .set(bearer(user));

    it('cancels and keeps the appointment in the history', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);

      const cancelled = await cancel(anna, booked.body.id).expect(200);
      expect(cancelled.body).toEqual({ ...booked.body, status: 'cancelled' });

      const mine = await request(app.getHttpServer())
        .get('/appointments/me')
        .set(bearer(anna))
        .expect(200);
      expect(mine.body).toEqual([cancelled.body]);
    });

    it('frees the time for another client', async () => {
      const startsAt = await startAt('09:00');
      const booked = await book(anna, startsAt).expect(201);
      await cancel(anna, booked.body.id).expect(200);

      const times = (await freeSlots()).map((slot) => slot.time);
      expect(times).toContain('09:00');
      expect(times).toContain('09:15');

      await book(ben, startsAt).expect(201);
    });

    it('lets the same client book that time again', async () => {
      const startsAt = await startAt('09:00');
      const booked = await book(anna, startsAt).expect(201);
      await cancel(anna, booked.body.id).expect(200);

      await book(anna, startsAt).expect(201);
    });

    it('answers 409 the second time', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      await cancel(anna, booked.body.id).expect(200);

      const again = await cancel(anna, booked.body.id).expect(409);
      expect(again.body.message).toBe('This appointment is already cancelled');
    });

    it('cancels only once when two requests arrive together', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);

      const responses = await Promise.all([
        cancel(anna, booked.body.id),
        cancel(anna, booked.body.id),
      ]);
      const statuses = responses
        .map((response) => response.status)
        .sort((first, second) => first - second);

      expect(statuses).toEqual([200, 409]);
    });

    it('hides appointments of other clients', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);

      await cancel(ben, booked.body.id).expect(404);
      await cancel(anna, 999).expect(404);
      await cancel(anna, 'abc').expect(400);
    });

    it('refuses an appointment that has already started', async () => {
      const past = await db.orm.public.Appointment.create({
        clientId: anna.id,
        doctorId,
        serviceId: consultationId,
        startsAt: new Date(Date.now() - 60 * 60 * 1000),
        endsAt: new Date(Date.now() - 30 * 60 * 1000),
      });

      await cancel(anna, past.id).expect(400);
    });

    it('is closed to guests and doctors', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      const doctor = await createUser(app, 'doctor', 'doc@test.example');

      await request(app.getHttpServer())
        .post(`/appointments/${booked.body.id}/cancel`)
        .expect(401);
      await cancel(doctor, booked.body.id).expect(403);
    });

    describe('by an admin', () => {
      it('cancels any client appointment', async () => {
        const booked = await book(anna, await startAt('09:00')).expect(201);

        const cancelled = await cancel(admin, booked.body.id).expect(200);
        expect(cancelled.body).toEqual({
          ...booked.body,
          status: 'cancelled',
        });

        const annas = await request(app.getHttpServer())
          .get('/appointments/me')
          .set(bearer(anna))
          .expect(200);
        expect(annas.body).toEqual([cancelled.body]);
      });

      it('frees the day for a day off that was refused', async () => {
        const booked = await book(anna, await startAt('09:00')).expect(201);
        const dayOff = () =>
          request(app.getHttpServer())
            .post(`/doctors/${doctorId}/days-off`)
            .set(bearer(admin))
            .send({ from: futureDate });

        await dayOff().expect(409);
        await cancel(admin, booked.body.id).expect(200);
        await dayOff().expect(201);
      });

      it('follows the same rules as a client', async () => {
        const booked = await book(anna, await startAt('09:00')).expect(201);
        await cancel(admin, booked.body.id).expect(200);
        await cancel(admin, booked.body.id).expect(409);

        const past = await db.orm.public.Appointment.create({
          clientId: anna.id,
          doctorId,
          serviceId: consultationId,
          startsAt: new Date(Date.now() - 60 * 60 * 1000),
          endsAt: new Date(Date.now() - 30 * 60 * 1000),
        });
        await cancel(admin, past.id).expect(400);

        await cancel(admin, 999).expect(404);
      });
    });
  });

  describe('limit of upcoming appointments', () => {
    const bookTimes = async (user: TestUser, times: string[]) => {
      const ids: number[] = [];
      for (const time of times) {
        const booked = await book(user, await startAt(time)).expect(201);
        ids.push(booked.body.id as number);
      }
      return ids;
    };

    it('refuses a fourth upcoming appointment', async () => {
      await bookTimes(anna, ['09:00', '09:30', '10:00']);

      const fourth = await book(anna, await startAt('10:30')).expect(409);
      expect(fourth.body.message).toBe(
        'You can have at most 3 upcoming appointments',
      );

      await book(ben, await startAt('10:30')).expect(201);
    });

    it('does not count cancelled appointments', async () => {
      const [firstId] = await bookTimes(anna, ['09:00', '09:30', '10:00']);
      await request(app.getHttpServer())
        .post(`/appointments/${firstId}/cancel`)
        .set(bearer(anna))
        .expect(200);

      await book(anna, await startAt('10:30')).expect(201);
    });

    it('does not count appointments in the past', async () => {
      for (let daysAgo = 1; daysAgo <= 3; daysAgo++) {
        const startsAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
        await db.orm.public.Appointment.create({
          clientId: anna.id,
          doctorId,
          serviceId: consultationId,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
        });
      }

      await book(anna, await startAt('09:00')).expect(201);
    });

    it('keeps the limit when 4 requests to 4 doctors arrive together', async () => {
      const doctorIds = [doctorId];
      for (let index = 1; index < 4; index++) {
        doctorIds.push(
          await createDoctor(`doctor${index}@test.example`, `Dr. ${index}`),
        );
      }
      const starts = await Promise.all(
        ['09:00', '09:30', '10:00', '10:30'].map((time) => startAt(time)),
      );

      const responses = await Promise.all(
        doctorIds.map((id, index) =>
          book(anna, starts[index], consultationId, id),
        ),
      );
      const statuses = responses
        .map((response) => response.status)
        .sort((first, second) => first - second);

      expect(statuses).toEqual([201, 201, 201, 409]);
    });
  });

  describe('days off over booked appointments', () => {
    const addDayOff = (from: string, to?: string) =>
      request(app.getHttpServer())
        .post(`/doctors/${doctorId}/days-off`)
        .set(bearer(admin))
        .send({ from, to });

    const nextDay = (days: number) =>
      Temporal.PlainDate.from(futureDate).add({ days }).toString();

    it('refuses a day off on a day with a booking', async () => {
      await book(anna, await startAt('09:00')).expect(201);

      const response = await addDayOff(futureDate).expect(409);
      expect(response.body.message).toBe(
        'The doctor has 1 appointment on these days',
      );

      const daysOff = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/days-off`)
        .expect(200);
      expect(daysOff.body).toEqual([]);
    });

    it('counts bookings on every day of the range', async () => {
      await book(anna, await startAt('09:00')).expect(201);
      await book(ben, clinicInstant(nextDay(2), '10:00')).expect(201);

      const response = await addDayOff(futureDate, nextDay(3)).expect(409);
      expect(response.body.message).toBe(
        'The doctor has 2 appointments on these days',
      );
    });

    it('allows a day off when the booking was cancelled', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      await request(app.getHttpServer())
        .post(`/appointments/${booked.body.id}/cancel`)
        .set(bearer(anna))
        .expect(200);

      await addDayOff(futureDate).expect(201);
    });

    it('ignores bookings on other days', async () => {
      await book(anna, await startAt('09:00')).expect(201);

      await addDayOff(nextDay(1)).expect(201);
    });

    it('ignores bookings with other doctors', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      await book(
        anna,
        clinicInstant(futureDate, '09:00'),
        consultationId,
        jamesId,
      ).expect(201);

      await addDayOff(futureDate).expect(201);
    });

    it('never ends with a booking on a day off when both arrive together', async () => {
      const clients = await Promise.all(
        [1, 2, 3, 4, 5].map((index) =>
          createUser(app, 'client', `racer${index}@test.example`),
        ),
      );

      for (const [index, client] of clients.entries()) {
        const date = nextDay(index + 1);
        const [dayOff, booking] = await Promise.all([
          addDayOff(date),
          book(client, clinicInstant(date, '09:00')),
        ]);

        expect(['201/400', '409/201']).toContain(
          `${dayOff.status}/${booking.status}`,
        );
      }

      const conflicts = await db.orm.public.Appointment.where({
        doctorId,
        status: 'booked',
      }).all();
      const daysOff = await db.orm.public.DayOff.where({ doctorId }).all();
      const offDates = new Set(daysOff.map((dayOff) => dayOff.date));
      const bookedOnDayOff = conflicts.filter((appointment) =>
        offDates.has(
          Temporal.Instant.fromEpochMilliseconds(appointment.startsAt.getTime())
            .toZonedDateTimeISO('Europe/London')
            .toPlainDate()
            .toString(),
        ),
      );
      expect(bookedOnDayOff).toEqual([]);
    });
  });

  describe('POST /appointments/:id/attendance', () => {
    const mark = (token: string, id: number, attendance: string) =>
      request(app.getHttpServer())
        .post(`/appointments/${id}/attendance`)
        .set('Authorization', `Bearer ${token}`)
        .send({ attendance });

    const bookAndStart = async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      testClock.freezeAt(clinicInstant(futureDate, '09:10'));
      return booked.body.id as number;
    };

    it('lets the doctor mark a started appointment', async () => {
      const id = await bookAndStart();
      const olivia = await doctorToken(app, doctorId);

      const marked = await mark(olivia, id, 'attended').expect(200);
      expect(marked.body).toMatchObject({
        id,
        status: 'booked',
        attendance: 'attended',
      });

      const annas = await request(app.getHttpServer())
        .get('/appointments/me')
        .set(bearer(anna))
        .expect(200);
      expect(annas.body).toEqual([marked.body]);
    });

    it('lets the doctor correct a mark', async () => {
      const id = await bookAndStart();
      const olivia = await doctorToken(app, doctorId);

      await mark(olivia, id, 'no_show').expect(200);
      const corrected = await mark(olivia, id, 'attended').expect(200);
      expect(corrected.body.attendance).toBe('attended');
    });

    it('lets an admin mark any appointment', async () => {
      const id = await bookAndStart();

      const marked = await mark(admin.token, id, 'no_show').expect(200);
      expect(marked.body.attendance).toBe('no_show');
    });

    it('refuses an appointment that has not started', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      const olivia = await doctorToken(app, doctorId);

      const response = await mark(olivia, booked.body.id, 'attended').expect(
        400,
      );
      expect(response.body.message).toBe(
        'Attendance can be marked only after the appointment starts',
      );
    });

    it('refuses a cancelled appointment', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      await request(app.getHttpServer())
        .post(`/appointments/${booked.body.id}/cancel`)
        .set(bearer(anna))
        .expect(200);
      testClock.freezeAt(clinicInstant(futureDate, '09:10'));
      const olivia = await doctorToken(app, doctorId);

      await mark(olivia, booked.body.id, 'attended').expect(409);
    });

    it('hides appointments of other doctors', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      const id = await bookAndStart();
      const james = await doctorToken(app, jamesId);

      await mark(james, id, 'attended').expect(404);
      await mark(james, 999, 'attended').expect(404);
    });

    it('accepts only attended or no_show', async () => {
      const id = await bookAndStart();
      const olivia = await doctorToken(app, doctorId);

      await mark(olivia, id, 'late').expect(400);
    });

    it('is closed to guests and clients', async () => {
      const id = await bookAndStart();

      await request(app.getHttpServer())
        .post(`/appointments/${id}/attendance`)
        .send({ attendance: 'attended' })
        .expect(401);
      await mark(anna.token, id, 'attended').expect(403);
    });
  });

  describe('GET /doctors/me/appointments', () => {
    const listMine = (token: string, query: Record<string, string>) =>
      request(app.getHttpServer())
        .get('/doctors/me/appointments')
        .set('Authorization', `Bearer ${token}`)
        .query(query);

    const period = { from: futureDate, to: futureDate };

    it('shows a doctor only their own appointments', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      await book(anna, await startAt('09:00')).expect(201);
      await book(
        ben,
        clinicInstant(futureDate, '10:00'),
        consultationId,
        jamesId,
      ).expect(201);

      const olivia = await doctorToken(app, doctorId);
      const mine = await listMine(olivia, period).expect(200);
      const forAdmin = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/appointments`)
        .set(bearer(admin))
        .query(period)
        .expect(200);

      expect(mine.body).toHaveLength(1);
      expect(mine.body).toEqual(forAdmin.body);
      expect(mine.body[0]).toMatchObject({
        doctorId,
        clientEmail: 'anna@test.example',
      });
    });

    it('is only for doctors', async () => {
      await request(app.getHttpServer())
        .get('/doctors/me/appointments')
        .query(period)
        .expect(401);
      await listMine(anna.token, period).expect(403);
      await listMine(admin.token, period).expect(403);
    });

    it('rejects an end before the start', async () => {
      const olivia = await doctorToken(app, doctorId);

      await listMine(olivia, { from: '2027-01-20', to: '2027-01-18' }).expect(
        400,
      );
    });

    it('answers 404 for a doctor account without a doctor profile', async () => {
      const bare = await createUser(app, 'doctor', 'bare@test.example');

      await listMine(bare.token, period).expect(404);
    });
  });

  describe('GET /doctors/:id/appointments', () => {
    const list = (
      user: TestUser,
      query: Record<string, string>,
      id: number | string = doctorId,
    ) =>
      request(app.getHttpServer())
        .get(`/doctors/${id}/appointments`)
        .set(bearer(user))
        .query(query);

    const day = (days: number) =>
      Temporal.PlainDate.from(futureDate).add({ days }).toString();

    it('shows the doctor appointments in the period to an admin', async () => {
      const jamesId = await createDoctor(
        'james@test.example',
        'Dr. James Wilson',
      );
      const later = await book(anna, clinicInstant(day(1), '10:00')).expect(
        201,
      );
      const earlier = await book(ben, await startAt('09:00')).expect(201);
      await request(app.getHttpServer())
        .post(`/appointments/${earlier.body.id}/cancel`)
        .set(bearer(ben))
        .expect(200);
      await book(anna, clinicInstant(day(5), '09:00')).expect(201);
      await book(
        ben,
        clinicInstant(day(1), '09:00'),
        consultationId,
        jamesId,
      ).expect(201);

      const response = await list(admin, {
        from: futureDate,
        to: day(1),
      }).expect(200);

      expect(response.body).toEqual([
        {
          ...earlier.body,
          status: 'cancelled',
          clientId: ben.id,
          clientName: 'Test client',
          clientEmail: 'ben@test.example',
        },
        {
          ...later.body,
          clientId: anna.id,
          clientName: 'Test client',
          clientEmail: 'anna@test.example',
        },
      ]);
    });

    it('is empty when the doctor has nothing booked', async () => {
      await list(admin, { from: futureDate, to: futureDate }).expect(200, []);
    });

    it('is only for admins', async () => {
      const query = { from: futureDate, to: futureDate };

      await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/appointments`)
        .query(query)
        .expect(401);
      await list(anna, query).expect(403);
    });

    it.each([
      ['a missing end', { from: '2027-01-18' }],
      ['an end before the start', { from: '2027-01-20', to: '2027-01-18' }],
      ['a day that does not exist', { from: '2027-02-30', to: '2027-03-01' }],
      ['more than 60 days', { from: '2027-01-01', to: '2027-03-02' }],
    ])('rejects %s', async (_case, query) => {
      await list(admin, query).expect(400);
    });

    it('answers 404 for a doctor that does not exist', async () => {
      await list(admin, { from: futureDate, to: futureDate }, 999).expect(404);
    });
  });

  describe('working hours over booked appointments', () => {
    const everyDay = (startTime: string, endTime: string) =>
      [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
        weekday,
        startTime,
        endTime,
      }));

    const setHours = (intervals: ReturnType<typeof everyDay>) =>
      request(app.getHttpServer())
        .put(`/doctors/${doctorId}/working-hours`)
        .set(bearer(admin))
        .send({ intervals });

    const withoutWeekdayOf = (date: string) => {
      const weekday = Temporal.PlainDate.from(date).dayOfWeek;
      return everyDay('09:00', '11:00').filter(
        (interval) => interval.weekday !== weekday,
      );
    };

    const day = (days: number) =>
      Temporal.PlainDate.from(futureDate).add({ days }).toString();

    it('refuses hours that leave a booking outside', async () => {
      await book(anna, await startAt('09:00')).expect(201);

      const response = await setHours(everyDay('10:00', '11:00')).expect(409);
      expect(response.body.message).toBe(
        '1 appointment would fall outside the new working hours',
      );

      const hours = await request(app.getHttpServer())
        .get(`/doctors/${doctorId}/working-hours`)
        .expect(200);
      expect(hours.body).toHaveLength(7);
      expect(hours.body[0]).toMatchObject({
        startTime: '09:00',
        endTime: '11:00',
      });
    });

    it('refuses hours that drop the whole day of a booking', async () => {
      await book(anna, await startAt('09:00')).expect(201);
      await book(ben, clinicInstant(day(1), '10:00')).expect(201);

      const response = await setHours([]).expect(409);
      expect(response.body.message).toBe(
        '2 appointments would fall outside the new working hours',
      );
      await setHours(withoutWeekdayOf(futureDate)).expect(409);
    });

    it('allows hours that still hold the whole visit', async () => {
      await book(anna, await startAt('09:00')).expect(201);

      await setHours(everyDay('09:00', '09:30')).expect(200);
      await setHours(everyDay('09:15', '11:00')).expect(409);
    });

    it('ignores cancelled and past bookings', async () => {
      const booked = await book(anna, await startAt('09:00')).expect(201);
      await request(app.getHttpServer())
        .post(`/appointments/${booked.body.id}/cancel`)
        .set(bearer(anna))
        .expect(200);
      await db.orm.public.Appointment.create({
        clientId: ben.id,
        doctorId,
        serviceId: consultationId,
        startsAt: new Date(Date.now() - 60 * 60 * 1000),
        endsAt: new Date(Date.now() - 30 * 60 * 1000),
      });

      await setHours([]).expect(200);
    });

    it('never keeps a booking outside the hours when both arrive together', async () => {
      const clients = await Promise.all(
        [1, 2, 3, 4, 5].map((index) =>
          createUser(app, 'client', `racer${index}@test.example`),
        ),
      );

      for (const [index, client] of clients.entries()) {
        await setHours(everyDay('09:00', '11:00')).expect(200);
        const date = day(index);
        const [hours, booking] = await Promise.all([
          setHours(withoutWeekdayOf(date)),
          book(client, clinicInstant(date, '09:00')),
        ]);

        expect(['200/400', '409/201']).toContain(
          `${hours.status}/${booking.status}`,
        );
      }
    });
  });

  it('shows each client only their own appointments', async () => {
    await book(anna, await startAt('09:00')).expect(201);

    const bens = await request(app.getHttpServer())
      .get('/appointments/me')
      .set(bearer(ben))
      .expect(200);

    expect(bens.body).toEqual([]);
  });
});
