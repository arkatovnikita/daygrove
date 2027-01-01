import { fireEvent, screen, within } from '@testing-library/react';
import type { DoctorAppointment } from '../api/client.ts';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

const admin = {
  id: 1,
  email: 'admin@daygrove.test',
  name: 'Clinic Admin',
  role: 'admin',
  createdAt: '2026-12-24T10:00:00.000Z',
};

const olivia = {
  id: 1,
  name: 'Dr. Olivia Brown',
  specialty: 'General dentist',
  bio: null,
  serviceIds: [1],
};

function visit(
  id: number,
  startsAt: string,
  clientName: string,
  changes: Partial<DoctorAppointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName: 'Consultation',
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 30 * 60 * 1000)
      .toISOString()
      .replace('.000Z', 'Z'),
    date: startsAt.slice(0, 10),
    time: startsAt.slice(11, 16),
    status: 'booked',
    attendance: null,
    clientId: id + 10,
    clientName,
    clientEmail: `${clientName.split(' ')[0].toLowerCase()}@example.com`,
    ...changes,
  } satisfies DoctorAppointment;
}

const anna = visit(1, '2026-12-28T09:00:00Z', 'Anna Smith');
const ben = visit(2, '2026-12-28T10:00:00Z', 'Ben Jones', {
  status: 'cancelled',
});
const eve = visit(5, '2026-12-31T09:30:00Z', 'Eve Hart');
const finn = visit(6, '2026-12-31T14:00:00Z', 'Finn Ward');
const eveCancelled = {
  ...eve,
  status: 'cancelled',
} satisfies DoctorAppointment;

const weekUrl = 'GET /api/doctors/1/appointments?from=2026-12-28&to=2027-01-03';
const cancelEve = 'POST /api/appointments/5/cancel';

function week(visits: DoctorAppointment[]) {
  return { status: 200, body: visits };
}

function calendarApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: admin },
    'GET /api/doctors': { status: 200, body: [olivia] },
    [weekUrl]: week([anna, ben, eve, finn]),
    'GET /api/doctors/1/working-hours': { status: 200, body: [] },
    'GET /api/doctors/1/days-off': { status: 200, body: [] },
    ...extra,
  });
}

function visitButton(clientName: string) {
  return screen.getByRole('button', { name: new RegExp(clientName) });
}

function details() {
  return within(
    screen.getByRole('region', { name: 'Consultation with Dr. Olivia Brown' }),
  );
}

const cancelEveLabel =
  'Cancel visit: Consultation on Thursday, 31 December 2026 at 09:30';

function callsTo(fetchMock: ReturnType<typeof fakeApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${init.method} ${url}` === key,
  ).length;
}

async function openCalendar() {
  renderRoute('/calendar?doctorId=1');
  await screen.findByRole('region', { name: 'Thu 31 Dec' });
}

describe('admin: cancel from the calendar', () => {
  beforeEach(() => {
    saveToken('token-1');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows the details of a chosen visit and closes them', async () => {
    calendarApi();
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));

    expect(visitButton('Eve Hart').getAttribute('aria-pressed')).toBe('true');
    const title = screen.getByRole('heading', {
      name: 'Consultation with Dr. Olivia Brown',
    });
    expect(document.activeElement).toBe(title);
    expect(
      details().getByText(
        'Thursday, 31 December 2026, 09:30–10:00 London time',
      ),
    ).toBeTruthy();
    expect(
      details()
        .getByRole('link', { name: 'eve@example.com' })
        .getAttribute('href'),
    ).toBe('mailto:eve@example.com');

    fireEvent.click(details().getByRole('button', { name: 'Close' }));
    expect(
      screen.queryByRole('region', {
        name: 'Consultation with Dr. Olivia Brown',
      }),
    ).toBeNull();
    expect(document.activeElement).toBe(visitButton('Eve Hart'));
    expect(visitButton('Eve Hart').getAttribute('aria-pressed')).toBe('false');
  });

  it('hides the details when the chosen visit is clicked again', async () => {
    calendarApi();
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));
    fireEvent.click(visitButton('Eve Hart'));

    expect(
      screen.queryByRole('region', {
        name: 'Consultation with Dr. Olivia Brown',
      }),
    ).toBeNull();
  });

  it('cancels a visit after asking and shows it as cancelled', async () => {
    const fetchMock = calendarApi({
      [cancelEve]: { status: 200, body: eveCancelled },
      [weekUrl]: [
        week([anna, ben, eve, finn]),
        week([anna, ben, eveCancelled, finn]),
      ],
    });
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));
    fireEvent.click(details().getByRole('button', { name: cancelEveLabel }));
    expect(document.activeElement).toBe(
      details().getByRole('button', { name: 'Keep it' }),
    );
    fireEvent.click(details().getByRole('button', { name: 'Yes, cancel' }));

    const done = await screen.findByRole('status');
    expect(done.textContent).toBe(
      'Visit cancelled: Consultation with Dr. Olivia Brown on Thursday, 31 December 2026 at 09:30 London time.',
    );
    expect(document.activeElement).toBe(done);
    expect(details().getByText('Cancelled')).toBeTruthy();
    expect(
      details().queryByRole('button', { name: cancelEveLabel }),
    ).toBeNull();
    expect(visitButton('Eve Hart').textContent).toContain('Cancelled');
    expect(callsTo(fetchMock, cancelEve)).toBe(1);
  });

  it.each([
    [409, 'This appointment is already cancelled', eveCancelled],
    [
      400,
      'An appointment that has started cannot be cancelled',
      { ...eve, startsAt: '2026-12-30T11:00:00Z' },
    ],
  ] as const)(
    'explains a %i and shows the visit as it is now',
    async (status, message, nowOnServer) => {
      const fetchMock = calendarApi({
        [cancelEve]: { status, body: { message } },
        [weekUrl]: [
          week([anna, ben, eve, finn]),
          week([anna, ben, nowOnServer, finn]),
        ],
      });
      await openCalendar();

      fireEvent.click(visitButton('Eve Hart'));
      fireEvent.click(details().getByRole('button', { name: cancelEveLabel }));
      fireEvent.click(details().getByRole('button', { name: 'Yes, cancel' }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(message);
      expect(document.activeElement).toBe(alert);
      expect(callsTo(fetchMock, weekUrl)).toBe(2);
      expect(
        details().queryByRole('button', { name: cancelEveLabel }),
      ).toBeNull();
    },
  );

  it('keeps the week as it is when the server fails', async () => {
    const fetchMock = calendarApi({
      [cancelEve]: { status: 500, body: { message: 'Internal server error' } },
    });
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));
    fireEvent.click(details().getByRole('button', { name: cancelEveLabel }));
    fireEvent.click(details().getByRole('button', { name: 'Yes, cancel' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Internal server error',
    );
    expect(callsTo(fetchMock, weekUrl)).toBe(1);
  });

  it('offers no cancel for a visit that has started or was cancelled', async () => {
    calendarApi();
    await openCalendar();

    fireEvent.click(visitButton('Anna Smith'));
    expect(
      details().getByText(
        'This visit has started, so it can no longer be cancelled.',
      ),
    ).toBeTruthy();
    expect(
      details().queryByRole('button', { name: /Cancel visit/ }),
    ).toBeNull();

    fireEvent.click(visitButton('Ben Jones'));
    expect(details().getByText('Cancelled')).toBeTruthy();
    expect(details().queryByText(/has started/)).toBeNull();
    expect(
      details().queryByRole('button', { name: /Cancel visit/ }),
    ).toBeNull();
  });

  it('starts fresh when another visit is chosen', async () => {
    calendarApi();
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));
    fireEvent.click(details().getByRole('button', { name: cancelEveLabel }));
    fireEvent.click(visitButton('Finn Ward'));

    expect(details().queryByRole('group')).toBeNull();
    expect(
      details().getByRole('button', {
        name: 'Cancel visit: Consultation on Thursday, 31 December 2026 at 14:00',
      }),
    ).toBeTruthy();
  });

  it('forgets the chosen visit when the week changes', async () => {
    calendarApi();
    await openCalendar();

    fireEvent.click(visitButton('Eve Hart'));
    fireEvent.click(screen.getByRole('link', { name: 'Next week →' }));
    await screen.findByRole('region', { name: 'Mon 4 Jan' });
    fireEvent.click(screen.getByRole('link', { name: '← Previous week' }));
    await screen.findByRole('region', { name: 'Thu 31 Dec' });

    expect(
      screen.queryByRole('region', {
        name: 'Consultation with Dr. Olivia Brown',
      }),
    ).toBeNull();
  });
});
