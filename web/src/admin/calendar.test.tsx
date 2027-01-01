import { fireEvent, screen, within } from '@testing-library/react';
import type { DoctorAppointment } from '../api/client.ts';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

function user(role: 'client' | 'doctor' | 'admin') {
  return {
    id: 1,
    email: `${role}@daygrove.test`,
    name: `Demo ${role}`,
    role,
    createdAt: '2026-12-24T10:00:00.000Z',
  };
}

const olivia = {
  id: 1,
  name: 'Dr. Olivia Brown',
  specialty: 'General dentist',
  bio: null,
  serviceIds: [1, 2, 3],
};

const james = {
  id: 2,
  name: 'Dr. James Wilson',
  specialty: 'Cosmetic dentist',
  bio: null,
  serviceIds: [1, 4],
};

const workdays = [1, 2, 3, 4, 5];
const oliviaHours = [
  ...workdays.map((weekday) => ({
    weekday,
    startTime: '14:00',
    endTime: '18:00',
  })),
  ...workdays.map((weekday) => ({
    weekday,
    startTime: '09:00',
    endTime: '13:00',
  })),
];

function visit(
  id: number,
  startsAt: string,
  endsAt: string,
  serviceName: string,
  clientName: string,
  changes: Partial<DoctorAppointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName,
    startsAt,
    endsAt,
    date: startsAt.slice(0, 10),
    time: startsAt.slice(11, 16),
    status: 'booked',
    attendance: null,
    clientId: 4,
    clientName,
    clientEmail: 'client@example.com',
    ...changes,
  } satisfies DoctorAppointment;
}

const oliviaWeek = [
  visit(
    3,
    '2026-12-28T16:15:00Z',
    '2026-12-28T17:45:00Z',
    'Filling',
    'Cara Lee',
  ),
  visit(
    1,
    '2026-12-28T09:00:00Z',
    '2026-12-28T09:30:00Z',
    'Consultation',
    'Anna Smith',
  ),
  visit(
    2,
    '2026-12-28T10:00:00Z',
    '2026-12-28T10:30:00Z',
    'Consultation',
    'Ben Jones',
    { status: 'cancelled' },
  ),
  visit(
    4,
    '2026-12-29T11:00:00Z',
    '2026-12-29T12:00:00Z',
    'Teeth cleaning',
    'Dan Fox',
  ),
];

function weekUrl(doctorId: number, from: string, to: string) {
  return `GET /api/doctors/${doctorId}/appointments?from=${from}&to=${to}`;
}

function adminApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: user('admin') },
    'GET /api/doctors': { status: 200, body: [olivia, james] },
    [weekUrl(1, '2026-12-28', '2027-01-03')]: { status: 200, body: oliviaWeek },
    'GET /api/doctors/1/working-hours': { status: 200, body: oliviaHours },
    'GET /api/doctors/1/days-off': {
      status: 200,
      body: [{ date: '2027-01-01' }],
    },
    ...extra,
  });
}

function day(name: string) {
  return within(screen.getByRole('region', { name }));
}

function location(router: ReturnType<typeof renderRoute>) {
  return router.state.location.pathname + router.state.location.search;
}

function requestedUrls(fetchMock: ReturnType<typeof fakeApi>) {
  return fetchMock.mock.calls.map(([url]) => url);
}

describe('admin: calendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('asks the admin to choose a doctor first', async () => {
    saveToken('token-1');
    adminApi();
    const router = renderRoute('/calendar');

    fireEvent.click(
      await screen.findByRole('radio', { name: /Dr. Olivia Brown/ }),
    );

    expect(location(router)).toBe('/calendar?doctorId=1');
    expect(
      await screen.findByRole('heading', {
        name: 'Week of Monday, 28 December 2026',
      }),
    ).toBeTruthy();
  });

  it('shows the week day by day with hours, days off and visits', async () => {
    saveToken('token-1');
    adminApi();
    renderRoute('/calendar?doctorId=1');

    await screen.findByRole('region', { name: 'Mon 28 Dec' });
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Mon 28 Dec',
      'Tue 29 Dec',
      'Wed 30 Dec · Today',
      'Thu 31 Dec',
      'Fri 1 Jan',
      'Sat 2 Jan',
      'Sun 3 Jan',
    ]);
    expect(
      day('Mon 28 Dec')
        .getAllByText(/^\d{2}:00–\d{2}:00$/)
        .map((line) => line.textContent),
    ).toEqual(['09:00–13:00', '14:00–18:00']);
    expect(
      day('Mon 28 Dec')
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '09:00–09:30ConsultationAnna Smith',
      '10:00–10:30ConsultationBen JonesCancelled',
      '16:15–17:45FillingCara Lee',
    ]);
    expect(day('Wed 30 Dec · Today').getByText('No visits')).toBeTruthy();
    expect(day('Fri 1 Jan').getByText('Day off')).toBeTruthy();
    expect(day('Sat 2 Jan').getByText('Not working')).toBeTruthy();
    expect(day('Sun 3 Jan').getByText('No visits')).toBeTruthy();
  });

  it('starts the week from the London date late in the evening', async () => {
    vi.setSystemTime(new Date('2027-06-06T23:30:00Z'));
    saveToken('token-1');
    const fetchMock = adminApi();
    renderRoute('/calendar?doctorId=1');

    expect(
      await screen.findByRole('heading', {
        name: 'Week of Monday, 7 June 2027',
      }),
    ).toBeTruthy();
    expect(requestedUrls(fetchMock)).toContain(
      '/api/doctors/1/appointments?from=2027-06-07&to=2027-06-13',
    );
  });

  it('moves between weeks and back to this week', async () => {
    saveToken('token-1');
    adminApi();
    const router = renderRoute('/calendar?doctorId=1');

    const weeks = within(
      await screen.findByRole('navigation', { name: 'Weeks' }),
    );
    expect(
      weeks
        .getByRole('link', { name: 'This week' })
        .getAttribute('aria-current'),
    ).toBe('date');

    fireEvent.click(weeks.getByRole('link', { name: 'Next week →' }));
    expect(location(router)).toBe('/calendar?doctorId=1&week=2027-01-04');
    expect(
      await screen.findByRole('heading', {
        name: 'Week of Monday, 4 January 2027',
      }),
    ).toBeTruthy();
    expect(
      weeks
        .getByRole('link', { name: 'This week' })
        .getAttribute('aria-current'),
    ).toBeNull();

    fireEvent.click(weeks.getByRole('link', { name: '← Previous week' }));
    expect(location(router)).toBe('/calendar?doctorId=1');
  });

  it('goes back no further than the week of 30 days ago', async () => {
    vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
    saveToken('token-1');
    adminApi();
    const router = renderRoute('/calendar?doctorId=1&week=2026-11-30');

    const weeks = within(
      await screen.findByRole('navigation', { name: 'Weeks' }),
    );
    fireEvent.click(weeks.getByRole('link', { name: '← Previous week' }));

    expect(location(router)).toBe('/calendar?doctorId=1&week=2026-11-23');
    expect(
      await screen.findByRole('heading', {
        name: 'Week of Monday, 23 November 2026',
      }),
    ).toBeTruthy();
    expect(weeks.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'This week',
      'Next week →',
    ]);
  });

  it.each(['2026-11-16', '2026-11-22'])(
    'explains a week more than 30 days ago (week=%s)',
    async (week) => {
      vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
      saveToken('token-1');
      const fetchMock = adminApi();
      const router = renderRoute(`/calendar?doctorId=1&week=${week}`);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(
        'This week is too far back: the calendar shows the last 30 days. Show this week',
      );
      expect(screen.queryByRole('navigation', { name: 'Weeks' })).toBeNull();
      expect(
        requestedUrls(fetchMock).filter((url) => url.includes('/appointments')),
      ).toEqual([]);

      fireEvent.click(
        within(alert).getByRole('link', { name: 'Show this week' }),
      );
      expect(location(router)).toBe('/calendar?doctorId=1');
    },
  );

  it('shows the whole week for any day in it', async () => {
    saveToken('token-1');
    const fetchMock = adminApi();
    renderRoute('/calendar?doctorId=1&week=2026-12-31');

    expect(
      await screen.findByRole('heading', {
        name: 'Week of Monday, 28 December 2026',
      }),
    ).toBeTruthy();
    expect(requestedUrls(fetchMock)).toContain(
      '/api/doctors/1/appointments?from=2026-12-28&to=2027-01-03',
    );
  });

  it('keeps the week as its Monday when the admin switches doctor', async () => {
    saveToken('token-1');
    const fetchMock = adminApi();
    const router = renderRoute('/calendar?doctorId=1&week=2027-01-06');

    fireEvent.click(
      await screen.findByRole('radio', { name: /Dr. James Wilson/ }),
    );

    expect(location(router)).toBe('/calendar?doctorId=2&week=2027-01-04');
    await screen.findByRole('region', { name: 'Mon 4 Jan' });
    expect(requestedUrls(fetchMock)).toContain(
      '/api/doctors/2/appointments?from=2027-01-04&to=2027-01-10',
    );
  });

  it('leaves this week out of the address when the admin switches doctor', async () => {
    saveToken('token-1');
    adminApi();
    const router = renderRoute('/calendar?doctorId=1&week=2026-12-31');

    fireEvent.click(
      await screen.findByRole('radio', { name: /Dr. James Wilson/ }),
    );

    expect(location(router)).toBe('/calendar?doctorId=2');
  });

  it.each(['2026-02-30', 'next'])(
    'explains that the week %s does not exist',
    async (week) => {
      saveToken('token-1');
      const fetchMock = adminApi();
      const router = renderRoute(`/calendar?doctorId=1&week=${week}`);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(
        'This date does not exist. Show this week',
      );
      expect(
        requestedUrls(fetchMock).some((url) => url.includes('/appointments')),
      ).toBe(false);

      fireEvent.click(
        within(alert).getByRole('link', { name: 'Show this week' }),
      );
      expect(location(router)).toBe('/calendar?doctorId=1');
    },
  );

  it.each(['99', 'abc'])(
    'explains that doctor %s is not listed',
    async (id) => {
      saveToken('token-1');
      adminApi();
      renderRoute(`/calendar?doctorId=${id}`);

      expect((await screen.findByRole('alert')).textContent).toBe(
        'This doctor is not in the list. Please choose one above.',
      );
    },
  );

  it('sends a guest to log in and brings them back', async () => {
    adminApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
    });
    const router = renderRoute('/calendar?doctorId=1');

    fireEvent.click(await screen.findByRole('button', { name: 'Admin' }));
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe(
      '/calendar?doctorId=1',
    );

    expect(
      await screen.findByRole('region', { name: 'Mon 28 Dec' }),
    ).toBeTruthy();
    expect(location(router)).toBe('/calendar?doctorId=1');
  });

  it.each(['client', 'doctor'] as const)(
    'tells the %s that the calendar is for the admin',
    async (role) => {
      saveToken('token-1');
      const fetchMock = adminApi({
        'GET /api/auth/me': { status: 200, body: user(role) },
      });
      renderRoute('/calendar?doctorId=1');

      expect(
        await screen.findByText(
          'Only the clinic admin can see the calendar. Log out and log in as the admin to see it.',
        ),
      ).toBeTruthy();
      expect(requestedUrls(fetchMock)).toEqual(['/api/auth/me']);
    },
  );

  it('explains when the week cannot be loaded', async () => {
    saveToken('token-1');
    adminApi({
      [weekUrl(1, '2026-12-28', '2027-01-03')]: {
        status: 500,
        body: { message: 'Internal server error' },
      },
    });
    renderRoute('/calendar?doctorId=1');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not load the week: Internal server error',
    );
  });

  it('offers the calendar in the menu to the admin only', async () => {
    saveToken('token-1');
    adminApi();
    const router = renderRoute('/');
    const menu = within(screen.getByRole('navigation', { name: 'Main' }));

    fireEvent.click(await menu.findByRole('link', { name: 'Calendar' }));
    expect(location(router)).toBe('/calendar');
  });

  it.each(['client', 'doctor'] as const)(
    'hides the calendar from the %s menu',
    async (role) => {
      saveToken('token-1');
      adminApi({ 'GET /api/auth/me': { status: 200, body: user(role) } });
      renderRoute('/');
      const menu = within(screen.getByRole('navigation', { name: 'Main' }));

      await menu.findByRole('button', { name: 'Log out' });
      expect(menu.queryByRole('link', { name: 'Calendar' })).toBeNull();
    },
  );
});
