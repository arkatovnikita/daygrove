import { fireEvent, screen, within } from '@testing-library/react';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

const services = [
  {
    id: 1,
    name: 'Consultation',
    durationMinutes: 30,
    pricePence: 4000,
    available: true,
  },
];

const olivia = {
  id: 1,
  name: 'Dr. Olivia Brown',
  specialty: 'General dentist',
  bio: null,
  serviceIds: [1],
};

const slot0900 = {
  startsAt: '2026-12-29T09:00:00Z',
  endsAt: '2026-12-29T09:30:00Z',
  time: '09:00',
};

const slot0915 = {
  startsAt: '2026-12-29T09:15:00Z',
  endsAt: '2026-12-29T09:45:00Z',
  time: '09:15',
};

function day(slots: (typeof slot0900)[]) {
  return {
    status: 200,
    body: { date: '2026-12-29', timeZone: 'Europe/London', slots },
  };
}

function user(role: 'client' | 'doctor' | 'admin') {
  return {
    id: 7,
    email: `${role}@daygrove.test`,
    name: `Demo ${role}`,
    role,
    createdAt: '2026-12-24T10:00:00.000Z',
  };
}

const booked = {
  id: 31,
  doctorId: 1,
  doctorName: 'Dr. Olivia Brown',
  serviceId: 1,
  serviceName: 'Consultation',
  startsAt: slot0900.startsAt,
  endsAt: slot0900.endsAt,
  date: '2026-12-29',
  time: '09:00',
  status: 'booked',
  attendance: null,
};

const availabilityUrl =
  'GET /api/doctors/1/availability?serviceId=1&date=2026-12-29';
const chosenTime =
  '/book?serviceId=1&doctorId=1&date=2026-12-29&startsAt=2026-12-29T09%3A00%3A00Z';

function clinicApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/services': { status: 200, body: services },
    'GET /api/doctors?serviceId=1': { status: 200, body: [olivia] },
    [availabilityUrl]: day([slot0900, slot0915]),
    ...extra,
  });
}

function confirmStep() {
  return within(screen.getByRole('region', { name: '5. Confirm your visit' }));
}

describe('booking: confirm', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('asks a guest to log in and brings them back to the same choice', async () => {
    clinicApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
      'GET /api/auth/me': { status: 200, body: user('client') },
    });
    const router = renderRoute(chosenTime);

    await screen.findByRole('region', { name: '5. Confirm your visit' });
    expect(confirmStep().queryByRole('button')).toBeNull();
    fireEvent.click(confirmStep().getByRole('link', { name: 'Log in' }));

    expect(router.state.location.pathname).toBe('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Client' }));

    expect(
      await screen.findByRole('button', { name: 'Confirm booking' }),
    ).toBeTruthy();
    expect(router.state.location.pathname + router.state.location.search).toBe(
      chosenTime,
    );
  });

  it('keeps the way back when a guest switches to sign up', async () => {
    clinicApi();
    const router = renderRoute(chosenTime);

    fireEvent.click(await screen.findByRole('link', { name: 'sign up' }));
    expect(router.state.location.pathname).toBe('/register');

    fireEvent.click(
      within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }),
    );
    expect(router.state.location.pathname).toBe('/login');
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe(
      chosenTime,
    );
  });

  it.each(['doctor', 'admin'] as const)(
    'tells a %s that only clients can book',
    async (role) => {
      saveToken('token-1');
      clinicApi({ 'GET /api/auth/me': { status: 200, body: user(role) } });
      renderRoute(chosenTime);

      expect(
        await screen.findByText(
          'Only clients can book visits. Log out and log in as a client to try it.',
        ),
      ).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: 'Confirm booking' }),
      ).toBeNull();
    },
  );

  it('books the visit and shows what was booked', async () => {
    saveToken('token-1');
    const fetchMock = clinicApi({
      'GET /api/auth/me': { status: 200, body: user('client') },
      'POST /api/appointments': { status: 201, body: booked },
      'GET /api/appointments/me': { status: 200, body: [booked] },
    });
    const router = renderRoute(chosenTime);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm booking' }),
    );

    expect(
      await screen.findByRole('heading', { name: "You're booked" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Consultation with Dr. Olivia Brown on Tuesday, 29 December 2026 at 09:00 London time.',
      ),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe('/booked');
    const post = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/appointments' && init.method === 'POST',
    );
    expect(JSON.parse(String(post?.[1].body))).toEqual({
      serviceId: 1,
      doctorId: 1,
      startsAt: '2026-12-29T09:00:00Z',
    });

    fireEvent.click(screen.getByRole('link', { name: 'See my appointments' }));
    expect(router.state.location.pathname).toBe('/appointments');
    expect(
      await within(
        await screen.findByRole('region', { name: 'Upcoming' }),
      ).findByText('Consultation'),
    ).toBeTruthy();
  });

  it('shows a taken time as gone and explains why', async () => {
    saveToken('token-1');
    const fetchMock = clinicApi({
      'GET /api/auth/me': { status: 200, body: user('client') },
      'POST /api/appointments': {
        status: 409,
        body: { message: 'This time has just been taken' },
      },
      [availabilityUrl]: [day([slot0900, slot0915]), day([slot0915])],
    });
    renderRoute(chosenTime);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm booking' }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This time has just been taken',
    );
    await vi.waitFor(() => {
      expect(screen.queryByRole('radio', { name: '09:00' })).toBeNull();
    });
    expect(screen.getByRole('radio', { name: '09:15' })).toBeTruthy();
    expect(
      screen.queryByRole('region', { name: '5. Confirm your visit' }),
    ).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe(
      'This time has just been taken',
    );
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes('availability'),
      ),
    ).toHaveLength(2);
  });

  it('hides the error once another time is chosen', async () => {
    saveToken('token-1');
    clinicApi({
      'GET /api/auth/me': { status: 200, body: user('client') },
      'POST /api/appointments': {
        status: 409,
        body: { message: 'You can have at most 3 upcoming appointments' },
      },
    });
    renderRoute(chosenTime);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm booking' }),
    );
    await screen.findByRole('alert');

    fireEvent.click(screen.getByRole('radio', { name: '09:15' }));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the message of a time that is no longer offered', async () => {
    saveToken('token-1');
    clinicApi({
      'GET /api/auth/me': { status: 200, body: user('client') },
      'POST /api/appointments': {
        status: 400,
        body: { message: 'This time is not offered for booking' },
      },
    });
    renderRoute(chosenTime);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm booking' }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This time is not offered for booking',
    );
  });

  it('sends an opened booked page without a booking to the booking page', async () => {
    clinicApi();
    const router = renderRoute('/booked');

    await screen.findByRole('heading', { name: 'Book a visit' });
    expect(router.state.location.pathname).toBe('/book');
  });
});

describe('coming back after logging in', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it.each([
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/book?serviceId=1', '/book'],
  ])('after login with next=%s goes to %s', async (next, pathname) => {
    fakeApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
      'GET /api/auth/me': { status: 200, body: user('client') },
    });
    const router = renderRoute(`/login?${new URLSearchParams({ next })}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Client' }));

    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe(pathname);
    });
  });
});
