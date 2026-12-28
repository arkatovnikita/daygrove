import { saveToken } from '../auth/token-storage.ts';
import { ApiError, apiGet, apiPost } from './client.ts';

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
