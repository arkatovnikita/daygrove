import { ApiError, apiGet } from './client.ts';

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
  });

  it('asks the API through the /api prefix and returns the body', async () => {
    const fetchMock = respondWith(200, [{ id: 1, name: 'Consultation' }]);

    const services = await apiGet<{ id: number; name: string }[]>('/services');

    expect(services).toEqual([{ id: 1, name: 'Consultation' }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/services', {
      headers: { Accept: 'application/json' },
    });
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
