import { fireEvent, screen, within } from '@testing-library/react';
import type { Appointment } from '../api/client.ts';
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
  serviceName: string,
  startsAt: string,
  changes: Partial<Appointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName,
    startsAt,
    endsAt: startsAt,
    date: startsAt.slice(0, 10),
    time: startsAt.slice(11, 16),
    status: 'booked',
    attendance: null,
    ...changes,
  } satisfies Appointment;
}

const myVisits = [
  visit(1, 'Filling', '2026-12-14T09:00:00Z', { attendance: 'no_show' }),
  visit(2, 'Teeth whitening', '2027-01-05T10:00:00Z'),
  visit(3, 'Teeth cleaning', '2027-01-02T11:00:00Z', { status: 'cancelled' }),
  visit(4, 'Consultation', '2026-12-29T09:00:00Z'),
  visit(5, 'Check-up', '2026-12-21T14:30:00Z', { attendance: 'attended' }),
];

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

function itemsIn(name: string) {
  return section(name)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

function mainMenu() {
  return within(screen.getByRole('navigation', { name: 'Main' }));
}

describe('my appointments', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows upcoming visits soonest first and the rest latest first', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(7, 'client') },
      'GET /api/appointments/me': { status: 200, body: myVisits },
    });
    renderRoute('/appointments');

    await screen.findByRole('region', { name: 'Upcoming' });
    expect(itemsIn('Upcoming')).toEqual([
      'ConsultationDr. Olivia BrownTuesday, 29 December 2026 at 09:00 London timeCancel visit',
      'Teeth whiteningDr. Olivia BrownTuesday, 5 January 2027 at 10:00 London timeCancel visit',
    ]);
    expect(itemsIn('Past and cancelled')).toEqual([
      'Teeth cleaningCancelledDr. Olivia BrownSaturday, 2 January 2027 at 11:00 London time',
      'Check-upAttendedDr. Olivia BrownMonday, 21 December 2026 at 14:30 London time',
      'FillingMissedDr. Olivia BrownMonday, 14 December 2026 at 09:00 London time',
    ]);
  });

  it('says so when there is nothing to show', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(7, 'client') },
      'GET /api/appointments/me': { status: 200, body: [] },
    });
    const router = renderRoute('/appointments');

    await screen.findByRole('region', { name: 'Upcoming' });
    expect(
      section('Upcoming').getByText(/You have no upcoming visits/),
    ).toBeTruthy();
    expect(
      section('Past and cancelled').getByText(
        'No past or cancelled visits yet.',
      ),
    ).toBeTruthy();

    fireEvent.click(
      section('Upcoming').getByRole('link', { name: 'Book a visit' }),
    );
    expect(router.state.location.pathname).toBe('/book');
  });

  it('sends a guest to log in and brings them back', async () => {
    fakeApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
      'GET /api/auth/me': { status: 200, body: user(7, 'client') },
      'GET /api/appointments/me': { status: 200, body: myVisits },
    });
    const router = renderRoute('/appointments');

    fireEvent.click(await screen.findByRole('button', { name: 'Client' }));
    expect(router.state.location.pathname).toBe('/login');
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe(
      '/appointments',
    );

    expect(
      await screen.findByRole('region', { name: 'Upcoming' }),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe('/appointments');
  });

  it('never shows the previous client’s visits to the next one', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': [
        { status: 200, body: user(7, 'client') },
        { status: 200, body: user(8, 'client') },
      ],
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-2' } },
      'GET /api/appointments/me': [
        { status: 200, body: [visit(1, 'Filling', '2027-01-05T10:00:00Z')] },
        {
          status: 200,
          body: [visit(2, 'Consultation', '2027-01-06T10:00:00Z')],
        },
      ],
    });
    renderRoute('/appointments');

    expect(await screen.findByText('Filling')).toBeTruthy();
    fireEvent.click(mainMenu().getByRole('button', { name: 'Log out' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Client' }));

    await screen.findByRole('heading', { name: 'My appointments' });
    expect(screen.queryByText('Filling')).toBeNull();
    expect(await screen.findByText('Consultation')).toBeTruthy();
    expect(screen.queryByText('Filling')).toBeNull();
  });

  it.each(['doctor', 'admin'] as const)(
    'tells the %s that only clients have appointments here',
    async (role) => {
      saveToken('token-1');
      const fetchMock = fakeApi({
        'GET /api/auth/me': { status: 200, body: user(7, role) },
      });
      renderRoute('/appointments');

      expect(
        await screen.findByText(
          'Only clients have appointments here. Log out and log in as a client to see them.',
        ),
      ).toBeTruthy();
      expect(
        fetchMock.mock.calls.some(([url]) => url === '/api/appointments/me'),
      ).toBe(false);
    },
  );

  it('explains when the list cannot be loaded', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(7, 'client') },
      'GET /api/appointments/me': {
        status: 500,
        body: { message: 'Internal server error' },
      },
    });
    renderRoute('/appointments');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not load your appointments: Internal server error',
    );
  });

  it('offers the page in the menu to clients only', async () => {
    saveToken('token-1');
    fakeApi({
      'GET /api/auth/me': { status: 200, body: user(7, 'client') },
      'GET /api/appointments/me': { status: 200, body: [] },
    });
    const router = renderRoute('/');

    fireEvent.click(
      await mainMenu().findByRole('link', { name: 'My appointments' }),
    );
    expect(router.state.location.pathname).toBe('/appointments');

    fireEvent.click(mainMenu().getByRole('button', { name: 'Log out' }));
    await vi.waitFor(() => {
      expect(
        mainMenu().queryByRole('link', { name: 'My appointments' }),
      ).toBeNull();
    });
  });

  it.each(['doctor', 'admin'] as const)(
    'hides the menu item from the %s',
    async (role) => {
      saveToken('token-1');
      fakeApi({ 'GET /api/auth/me': { status: 200, body: user(7, role) } });
      renderRoute('/');

      await mainMenu().findByRole('button', { name: 'Log out' });
      expect(
        mainMenu().queryByRole('link', { name: 'My appointments' }),
      ).toBeNull();
    },
  );
});
