import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Auth rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase();
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks the sixth login attempt in a minute', async () => {
    const statuses: number[] = [];

    for (let attempt = 1; attempt <= 6; attempt++) {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'anna@example.com', password: 'guess-guess' });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });
});
