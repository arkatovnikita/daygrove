import { fireEvent, screen, within } from '@testing-library/react';
import type { DoctorAppointment } from '../api/client.ts';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

function user(id: number, role: 'client' | 'doctor' | 'admin') {
  return {
    id,
    email: `${role}${id}@daygrove.test`,
    name: `Demo ${role} ${id}`,
    role,
    createdAt: '2026-12-24T10:00:00.000Z',
  };
}

function visit(
  id: number,
  startsAt: string,
  endsAt: string,
  changes: Partial<DoctorAppointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName: 'Consultation',
    startsAt,
    endsAt,
    date: startsAt.slice(0, 10),
    time: startsAt.slice(11, 16),
    status: 'booked',
    attendance: null,
    clientId: 4,
    clientName: 'Anna Smith',
    clientEmail: 'anna@example.com',
    ...changes,
  } satisfies DoctorAppointment;
}

function dayUrl(date: string) {
  return `GET /api/doctors/me/appointments?from=${date}&to=${date}`;
}

function callsTo(fetchMock: ReturnType<typeof fakeApi>, prefix: string) {
  return fetchMock.mock.calls.filter(([url]) => url.startsWith(prefix)).length;
}

function mainMenu() {
  return within(screen.getByRole('navigation', { name: 'Main' }));
}

function days() {
  return within(screen.getByRole('navigation', { name: 'Days' }));
}

function location(router: ReturnType<typeof renderRoute>) {
  return router.state.location.pathname + router.state.location.search;
}

describe('doctor: my day', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows today’s visits in time order with each client', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
      [dayUrl('2026-12-28')]: {
        status: 200,
        body: [
          visit(2, '2026-12-28T14:30:00Z', '2026-12-28T15:30:00Z', {
            serviceName: 'Filling',
            clientName: 'Ben Jones',
            clientEmail: 'ben@example.com',
          }),
          visit(3, '2026-12-28T10:00:00Z', '2026-12-28T10:30:00Z', {
            status: 'cancelled',
          }),
          visit(1, '2026-12-28T09:00:00Z', '2026-12-28T09:30:00Z', {
            attendance: 'attended',
          }),
        ],
      },
    });
    renderRoute('/my-day');

    const day = await screen.findByRole('region', {
      name: 'Monday, 28 December 2026',
    });
    await within(day).findByRole('list');
    expect(
      within(day)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '09:00–09:30ConsultationAnna Smith · anna@example.comAttendedMissed',
      '10:00–10:30ConsultationCancelledAnna Smith · anna@example.com',
      '14:30–15:30FillingBen Jones · ben@example.comYou can mark attendance from 14:30.',
    ]);
    expect(
      within(day)
        .getByRole('link', { name: 'ben@example.com' })
        .getAttribute('href'),
    ).toBe('mailto:ben@example.com');
    expect(
      days().getByRole('link', { name: 'Today' }).getAttribute('aria-current'),
    ).toBe('date');
  });

  it('uses the London date late in the evening', async () => {
    vi.setSystemTime(new Date('2027-06-01T23:30:00Z'));
    saveToken('token-1');
    const fetchMock = fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
    });
    renderRoute('/my-day');

    expect(
      await screen.findByRole('heading', { name: 'Wednesday, 2 June 2027' }),
    ).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(
        ([url]) =>
          url === '/api/doctors/me/appointments?from=2027-06-02&to=2027-06-02',
      ),
    ).toBe(true);
  });

  it('moves between days and back to today', async () => {
    saveToken('token-1');
    const fetchMock = fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
    });
    const router = renderRoute('/my-day');

    await screen.findByRole('navigation', { name: 'Days' });
    fireEvent.click(days().getByRole('link', { name: 'Next day →' }));
    expect(location(router)).toBe('/my-day?date=2026-12-29');
    expect(
      await screen.findByRole('heading', { name: 'Tuesday, 29 December 2026' }),
    ).toBeTruthy();
    expect(
      days().getByRole('link', { name: 'Today' }).getAttribute('aria-current'),
    ).toBeNull();

    fireEvent.click(days().getByRole('link', { name: '← Previous day' }));
    expect(location(router)).toBe('/my-day');

    fireEvent.click(days().getByRole('link', { name: '← Previous day' }));
    expect(location(router)).toBe('/my-day?date=2026-12-27');
    expect(
      await screen.findByText('No visits on Sunday, 27 December 2026.'),
    ).toBeTruthy();

    fireEvent.click(days().getByRole('link', { name: 'Today' }));
    expect(location(router)).toBe('/my-day');
    const requestedDays = fetchMock.mock.calls
      .map(([url]) => new URL(url, 'http://localhost').searchParams.get('from'))
      .filter((date) => date !== null);
    expect(new Set(requestedDays)).toEqual(
      new Set(['2026-12-28', '2026-12-29', '2026-12-27']),
    );
  });

  it.each(['2026-02-30', 'tomorrow'])(
    'explains that %s is not a day',
    async (date) => {
      saveToken('token-1');
      const fetchMock = fakeApi({
        'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
      });
      const router = renderRoute(`/my-day?date=${date}`);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe('This date does not exist. Show today');
      expect(callsTo(fetchMock, '/api/doctors/me/appointments')).toBe(0);

      fireEvent.click(within(alert).getByRole('link', { name: 'Show today' }));
      expect(location(router)).toBe('/my-day');
    },
  );

  it('goes back no further than 30 days', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
    });
    const router = renderRoute('/my-day?date=2026-11-29');

    await screen.findByRole('heading', { name: 'Sunday, 29 November 2026' });
    fireEvent.click(days().getByRole('link', { name: '← Previous day' }));

    expect(location(router)).toBe('/my-day?date=2026-11-28');
    expect(
      await screen.findByRole('heading', {
        name: 'Saturday, 28 November 2026',
      }),
    ).toBeTruthy();
    expect(
      days()
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Today', 'Next day →']);
  });

  it('explains a day more than 30 days ago', async () => {
    saveToken('token-1');
    const fetchMock = fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
    });
    const router = renderRoute('/my-day?date=2026-11-27');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'This day is too far back: the day plan shows the last 30 days. Show today',
    );
    expect(screen.queryByRole('navigation', { name: 'Days' })).toBeNull();
    expect(callsTo(fetchMock, '/api/doctors/me/appointments')).toBe(0);

    fireEvent.click(within(alert).getByRole('link', { name: 'Show today' }));
    expect(location(router)).toBe('/my-day');
  });

  it('sends a guest to log in and brings them back to the same day', async () => {
    fakeApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
    });
    const router = renderRoute('/my-day?date=2026-12-29');

    fireEvent.click(
      await screen.findByRole('button', { name: 'Doctor Brown' }),
    );
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe(
      '/my-day?date=2026-12-29',
    );

    expect(
      await screen.findByRole('heading', { name: 'Tuesday, 29 December 2026' }),
    ).toBeTruthy();
    expect(location(router)).toBe('/my-day?date=2026-12-29');
  });

  it('never shows the previous doctor’s day to the next one', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': [
        { status: 200, body: user(3, 'doctor') },
        { status: 200, body: user(5, 'doctor') },
      ],
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-2' } },
      [dayUrl('2026-12-28')]: [
        {
          status: 200,
          body: [visit(1, '2026-12-28T09:00:00Z', '2026-12-28T09:30:00Z')],
        },
        {
          status: 200,
          body: [
            visit(2, '2026-12-28T11:00:00Z', '2026-12-28T11:30:00Z', {
              clientName: 'Ben Jones',
            }),
          ],
        },
      ],
    });
    renderRoute('/my-day');

    expect(await screen.findByText(/Anna Smith/)).toBeTruthy();
    fireEvent.click(mainMenu().getByRole('button', { name: 'Log out' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Doctor Wilson' }),
    );

    await screen.findByRole('heading', { name: 'My day' });
    expect(screen.queryByText(/Anna Smith/)).toBeNull();
    expect(await screen.findByText(/Ben Jones/)).toBeTruthy();
  });

  it.each(['client', 'admin'] as const)(
    'tells the %s that the day plan is for doctors',
    async (role) => {
      saveToken('token-1');
      const fetchMock = fakeApi({
        'GET /api/auth/me': { status: 200, body: user(7, role) },
      });
      renderRoute('/my-day');

      expect(
        await screen.findByText(
          'Only doctors have a day plan here. Log out and log in as a doctor to see it.',
        ),
      ).toBeTruthy();
      expect(callsTo(fetchMock, '/api/doctors/me/appointments')).toBe(0);
    },
  );

  it('explains when the day cannot be loaded', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(3, 'doctor') },
      [dayUrl('2026-12-28')]: {
        status: 404,
        body: { message: 'Doctor profile not found' },
      },
    });
    renderRoute('/my-day');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not load your day: Doctor profile not found',
    );
  });

  it('offers the page in the menu to doctors only', async () => {
    saveToken('token-1');
    fakeApi({ 'GET /api/auth/me': { status: 200, body: user(3, 'doctor') } });
    const router = renderRoute('/');

    fireEvent.click(await mainMenu().findByRole('link', { name: 'My day' }));
    expect(location(router)).toBe('/my-day');
  });

  it.each(['client', 'admin'] as const)(
    'hides the menu item from the %s',
    async (role) => {
      saveToken('token-1');
      fakeApi({ 'GET /api/auth/me': { status: 200, body: user(7, role) } });
      renderRoute('/');

      await mainMenu().findByRole('button', { name: 'Log out' });
      expect(mainMenu().queryByRole('link', { name: 'My day' })).toBeNull();
    },
  );
});
