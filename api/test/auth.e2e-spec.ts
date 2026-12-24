import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import {
  bearer,
  createTestApp,
  createUser,
  resetDatabase,
  TEST_PASSWORD,
} from './helpers.js';

describe('Auth (e2e)', () => {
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

  describe('POST /auth/register', () => {
    it('creates a client with a lowercase email and a trimmed name', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'Anna@Example.com',
          name: '  Anna Smith  ',
          password: TEST_PASSWORD,
        })
        .expect(201);

      expect(response.body).toMatchObject({
        email: 'anna@example.com',
        name: 'Anna Smith',
        role: 'client',
      });
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('rejects an email that is already taken in another case', async () => {
      await createUser(app, 'client', 'anna@example.com');

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'ANNA@example.com',
          name: 'Anna',
          password: TEST_PASSWORD,
        })
        .expect(409);
    });

    it('rejects a name made of spaces and a chosen role', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'anna@example.com',
          name: '   ',
          password: TEST_PASSWORD,
          role: 'admin',
        })
        .expect(400);

      expect(response.body.message).toEqual(
        expect.arrayContaining([
          'property role should not exist',
          'name must be longer than or equal to 1 characters',
        ]),
      );
    });
  });

  describe('POST /auth/login', () => {
    it('returns a token that opens GET /auth/me', async () => {
      const user = await createUser(app, 'client');

      const login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: user.email, password: TEST_PASSWORD })
        .expect(200);

      const me = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200);

      expect(me.body).toMatchObject({ id: user.id, role: 'client' });
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const user = await createUser(app, 'client');

      const wrongPassword = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: user.email, password: 'not-the-password' })
        .expect(401);

      const unknownEmail = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nobody@example.com', password: TEST_PASSWORD })
        .expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });
  });

  describe('GET /auth/me', () => {
    it('needs a token', () => {
      return request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('rejects a token that was not signed by the server', () => {
      return request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer not.a.real.token')
        .expect(401);
    });

    it('tells a deleted user that the account is gone', async () => {
      const user = await createUser(app, 'client');
      await resetDatabase();

      await request(app.getHttpServer())
        .get('/auth/me')
        .set(bearer(user))
        .expect(401);
    });
  });
});
