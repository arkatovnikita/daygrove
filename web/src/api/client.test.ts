import { saveToken } from '../auth/token-storage.ts';
import { ApiError, apiDelete, apiGet, apiPost, apiPut } from './client.ts';

function respondWith(status: number, body: unknown, statusText = '') {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        statusText,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('apiGet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('asks the API through the /api prefix and returns the body', async () => {
    const fetchMock = respondWith(200, [{ id: 1, name: 'Consultation' }]);

    const services = await apiGet<{ id: number; name: string }[]>('/services');

    expect(services).toEqual([{ id: 1, name: 'Consultation' }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/services', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      body: undefined,
    });
  });

  it('sends the saved token', async () => {
    const fetchMock = respondWith(200, {});
    saveToken('token-123');

    await apiGet('/auth/me');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer token-123',
        },
      }),
    );
  });

  it('turns an error answer into an ApiError with the server message', async () => {
    respondWith(404, { message: 'Doctor not found', statusCode: 404 });

    const error = await apiGet('/doctors/999/working-hours').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: 'Doctor not found' });
  });

  it('joins validation messages into one sentence', async () => {
    respondWith(400, {
      message: [
        'date must look like 2027-01-05',
        'serviceId must be an integer',
      ],
    });

    await expect(apiGet('/doctors/1/availability')).rejects.toMatchObject({
      status: 400,
      message: 'date must look like 2027-01-05. serviceId must be an integer',
    });
  });

  it('falls back to the status text when the body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<html>Bad Gateway</html>', {
            status: 502,
            statusText: 'Bad Gateway',
          }),
      ),
    );

    await expect(apiGet('/services')).rejects.toMatchObject({
      status: 502,
      message: 'Bad Gateway',
    });
  });
});

describe('apiPost', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the body as JSON', async () => {
    const fetchMock = respondWith(200, { accessToken: 'abc' });

    const answer = await apiPost<{ accessToken: string }>('/auth/login', {
      email: 'anna@example.com',
      password: 'secret-password',
    });

    expect(answer).toEqual({ accessToken: 'abc' });
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'anna@example.com',
        password: 'secret-password',
      }),
    });
  });
});

describe('apiDelete', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('sends DELETE with the token and accepts an empty answer', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    saveToken('token-123');

    await expect(apiDelete('/doctors/1/days-off/2027-01-04')).resolves.toBe(
      undefined,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/doctors/1/days-off/2027-01-04',
      {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer token-123',
        },
        body: undefined,
      },
    );
  });

  it('turns an error answer into an ApiError', async () => {
    respondWith(404, { message: 'This day off does not exist' });

    const error = await apiDelete('/doctors/1/days-off/2027-01-04').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      message: 'This day off does not exist',
    });
  });
});

describe('apiPut', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('sends the body as JSON with PUT and returns the answer', async () => {
    const hours = [{ weekday: 1, startTime: '09:00', endTime: '13:00' }];
    const fetchMock = respondWith(200, hours);

    const saved = await apiPut('/doctors/1/working-hours', {
      intervals: hours,
    });

    expect(saved).toEqual(hours);
    expect(fetchMock).toHaveBeenCalledWith('/api/doctors/1/working-hours', {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ intervals: hours }),
    });
  });
});
