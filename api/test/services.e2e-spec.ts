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

describe('Services (e2e)', () => {
  let app: INestApplication<App>;
  let admin: TestUser;
  let client: TestUser;
  let doctor: TestUser;

  const whitening = {
    name: 'Teeth whitening',
    durationMinutes: 45,
    pricePence: 15000,
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase();
    admin = await createUser(app, 'admin');
    client = await createUser(app, 'client');
    doctor = await createUser(app, 'doctor');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /services is open to everyone', async () => {
    await createService('Consultation');

    const response = await request(app.getHttpServer())
      .get('/services')
      .expect(200);

    expect(response.body).toEqual([
      {
        id: 1,
        name: 'Consultation',
        durationMinutes: 30,
        pricePence: 4000,
        available: false,
      },
    ]);
  });

  it('GET /services says which services a doctor provides', async () => {
    const consultationId = await createService('Consultation');
    const fillingId = await createService('Filling', 90);
    await createService('Dental X-ray', 15);
    const olivia = await addDoctor('olivia@test.example');
    const james = await addDoctor('james@test.example');
    await setServices(olivia, [consultationId, fillingId]);
    await setServices(james, [consultationId]);

    const response = await request(app.getHttpServer())
      .get('/services')
      .expect(200);

    expect(
      response.body.map((service: { name: string; available: boolean }) => [
        service.name,
        service.available,
      ]),
    ).toEqual([
      ['Consultation', true],
      ['Filling', true],
      ['Dental X-ray', false],
    ]);
  });

  it('GET /services follows changes to what doctors provide', async () => {
    const consultationId = await createService('Consultation');
    const olivia = await addDoctor('olivia@test.example');

    await setServices(olivia, [consultationId]);
    await expectAvailable(true);

    await setServices(olivia, []);
    await expectAvailable(false);
  });

  async function addDoctor(email: string): Promise<number> {
    const response = await request(app.getHttpServer())
      .post('/doctors')
      .set(bearer(admin))
      .send({
        email,
        name: 'Dr. Test',
        password: 'first-login-password',
        specialty: 'General dentist',
      })
      .expect(201);
    return response.body.id;
  }

  async function setServices(
    doctorId: number,
    serviceIds: number[],
  ): Promise<void> {
    await request(app.getHttpServer())
      .put(`/doctors/${doctorId}/services`)
      .set(bearer(admin))
      .send({ serviceIds })
      .expect(200);
  }

  async function expectAvailable(available: boolean): Promise<void> {
    const response = await request(app.getHttpServer())
      .get('/services')
      .expect(200);
    expect(response.body[0].available).toBe(available);
  }

  describe('POST /services', () => {
    it('needs a token', () => {
      return request(app.getHttpServer())
        .post('/services')
        .send(whitening)
        .expect(401);
    });

    it.each(['client', 'doctor'] as const)(
      'is forbidden for a %s',
      async (role) => {
        const user = role === 'client' ? client : doctor;
        await request(app.getHttpServer())
          .post('/services')
          .set(bearer(user))
          .send(whitening)
          .expect(403);
      },
    );

    it('lets an admin add a service once', async () => {
      await request(app.getHttpServer())
        .post('/services')
        .set(bearer(admin))
        .send(whitening)
        .expect(201)
        .expect({ id: 1, ...whitening, available: false });

      await request(app.getHttpServer())
        .post('/services')
        .set(bearer(admin))
        .send(whitening)
        .expect(409);
    });

    it.each([
      ['a too short duration', { durationMinutes: 2 }],
      ['a negative price', { pricePence: -1 }],
      ['a price with pence after the dot', { pricePence: 40.5 }],
      ['a name of spaces', { name: '   ' }],
    ])('rejects %s', async (_case, change) => {
      await request(app.getHttpServer())
        .post('/services')
        .set(bearer(admin))
        .send({ ...whitening, ...change })
        .expect(400);
    });
  });
});
