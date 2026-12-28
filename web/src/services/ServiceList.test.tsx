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
      { id: 1, name: 'Consultation', durationMinutes: 30, pricePence: 4000 },
      { id: 3, name: 'Filling', durationMinutes: 90, pricePence: 12000 },
    ]);

    renderWithQueryClient(<ServiceList />);

    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Consultation30 min£40.00',
      'Filling1 h 30 min£120.00',
    ]);
    expect(fetchMock).toHaveBeenCalledWith('/api/services', expect.anything());
  });

  it('shows the server message when loading fails', async () => {
    stubApiResponse(503, { message: 'Service Unavailable' });

    renderWithQueryClient(<ServiceList />);

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not load services: Service Unavailable',
    );
  });
});
