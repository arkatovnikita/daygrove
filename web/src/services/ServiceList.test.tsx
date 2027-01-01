import { screen } from '@testing-library/react';
import { renderWithQueryClient, stubApiResponse } from '../test/render.tsx';
import { ServiceList } from './ServiceList.tsx';

describe('ServiceList', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows a loading message first', () => {
    stubApiResponse(200, []);

    renderWithQueryClient(<ServiceList />);

    expect(screen.getByRole('status').textContent).toBe('Loading services…');
  });

  it('shows every service with its length and price', async () => {
    const fetchMock = stubApiResponse(200, [
      {
        id: 1,
        name: 'Consultation',
        durationMinutes: 30,
        pricePence: 4000,
        available: true,
      },
      {
        id: 3,
        name: 'Filling',
        durationMinutes: 90,
        pricePence: 12000,
        available: true,
      },
    ]);

    renderWithQueryClient(<ServiceList />);

    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Consultation30 min£40.00Book',
      'Filling1 h 30 min£120.00Book',
    ]);
    expect(fetchMock).toHaveBeenCalledWith('/api/services', expect.anything());
  });

  it('offers no booking for a service no doctor provides', async () => {
    stubApiResponse(200, [
      {
        id: 6,
        name: 'Dental X-ray',
        durationMinutes: 15,
        pricePence: 3500,
        available: false,
      },
    ]);

    renderWithQueryClient(<ServiceList />);

    const [item] = await screen.findAllByRole('listitem');
    expect(item.textContent).toBe('Dental X-ray15 min£35.00Not available yet');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('links each service to the booking page', async () => {
    stubApiResponse(200, [
      {
        id: 3,
        name: 'Filling',
        durationMinutes: 90,
        pricePence: 12000,
        available: true,
      },
    ]);

    renderWithQueryClient(<ServiceList />);

    const link = await screen.findByRole('link', { name: 'Book Filling' });
    expect(link.getAttribute('href')).toBe('/book?serviceId=3');
  });

  it('shows the server message when loading fails', async () => {
    stubApiResponse(503, { message: 'Service Unavailable' });

    renderWithQueryClient(<ServiceList />);

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not load services: Service Unavailable',
    );
  });
});
