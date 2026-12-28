import { fireEvent, screen, within } from '@testing-library/react';
import type { DoctorAppointment } from '../api/client.ts';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

const doctor = {
  id: 3,
  email: 'doctor@daygrove.test',
  name: 'Dr. Olivia Brown',
  role: 'doctor',
  createdAt: '2026-12-24T10:00:00.000Z',
};

function visit(
  id: number,
  startsAt: string,
  changes: Partial<DoctorAppointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName: 'Consultation',
    startsAt,
    endsAt: startsAt.replace(/:00:00Z$/, ':30:00Z'),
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

const anna = visit(1, '2026-12-28T09:00:00Z');
const ben = visit(2, '2026-12-28T11:00:00Z', {
  clientName: 'Ben Jones',
  attendance: 'attended',
});
const later = visit(3, '2026-12-28T14:00:00Z', { clientName: 'Cara Lee' });
const cancelled = visit(4, '2026-12-28T10:00:00Z', {
  clientName: 'Dan Fox',
  status: 'cancelled',
});

const dayUrl = 'GET /api/doctors/me/appointments?from=2026-12-28&to=2026-12-28';
const markAnna = 'POST /api/appointments/1/attendance';

function day(visits: DoctorAppointment[]) {
  return { status: 200, body: visits };
}

function doctorApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: doctor },
    [dayUrl]: day([anna, ben, later, cancelled]),
    ...extra,
  });
}

function attendanceOf(name: string, time: string) {
  return within(
    screen.getByRole('group', { name: `Attendance for ${name} at ${time}` }),
  );
}

function pressed(name: string, time: string) {
  return attendanceOf(name, time)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);
}

function callsTo(fetchMock: ReturnType<typeof fakeApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${init.method} ${url}` === key,
  ).length;
}

describe('doctor: attendance', () => {
  beforeEach(() => {
    saveToken('token-1');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('offers a choice only for visits that have started', async () => {
    doctorApi();
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Anna Smith at 09:00',
    });
    expect(pressed('Anna Smith', '09:00')).toEqual([]);
    expect(pressed('Ben Jones', '11:00')).toEqual(['Attended']);
    expect(
      screen.getByText('You can mark attendance from 14:00.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('group')).toHaveLength(2);
  });

  it('marks a visit and keeps the focus on the choice', async () => {
    const fetchMock = doctorApi({
      [markAnna]: { status: 200, body: { ...anna, attendance: 'no_show' } },
      [dayUrl]: [
        day([anna, ben, later, cancelled]),
        day([{ ...anna, attendance: 'no_show' }, ben, later, cancelled]),
      ],
    });
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Anna Smith at 09:00',
    });
    const missed = attendanceOf('Anna Smith', '09:00').getByRole('button', {
      name: 'Missed',
    });
    missed.focus();
    fireEvent.click(missed);

    expect((await screen.findByRole('status')).textContent).toBe(
      'Marked Anna Smith at 09:00 as missed.',
    );
    expect(pressed('Anna Smith', '09:00')).toEqual(['Missed']);
    expect(document.activeElement).toBe(missed);
    const post = fetchMock.mock.calls.find(
      ([url, init]) => `${init.method} ${url}` === markAnna,
    );
    expect(JSON.parse(String(post?.[1].body))).toEqual({
      attendance: 'no_show',
    });
  });

  it('does not send the choice that is already marked', async () => {
    const fetchMock = doctorApi({
      [markAnna]: { status: 200, body: { ...anna, attendance: 'attended' } },
    });
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Ben Jones at 11:00',
    });
    fireEvent.click(
      attendanceOf('Ben Jones', '11:00').getByRole('button', {
        name: 'Attended',
      }),
    );
    fireEvent.click(
      attendanceOf('Anna Smith', '09:00').getByRole('button', {
        name: 'Attended',
      }),
    );
    await screen.findByRole('status');

    expect(
      fetchMock.mock.calls
        .filter(([url]) => url.endsWith('/attendance'))
        .map(([url]) => url),
    ).toEqual(['/api/appointments/1/attendance']);
  });

  it('ignores other choices until the fresh day has arrived', async () => {
    let finish: () => void = () => {};
    let dayCalls = 0;
    const answered = doctorApi({
      [markAnna]: { status: 200, body: { ...anna, attendance: 'attended' } },
      [dayUrl]: [
        day([anna, ben, later, cancelled]),
        day([{ ...anna, attendance: 'attended' }, ben, later, cancelled]),
      ],
    });
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (`${init.method} ${url}` === dayUrl && ++dayCalls === 2) {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
      return answered(url, init);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Anna Smith at 09:00',
    });
    fireEvent.click(
      attendanceOf('Anna Smith', '09:00').getByRole('button', {
        name: 'Attended',
      }),
    );
    await vi.waitFor(() => {
      expect(dayCalls).toBe(2);
    });

    expect(screen.queryByRole('status')).toBeNull();
    const benMissed = attendanceOf('Ben Jones', '11:00').getByRole('button', {
      name: 'Missed',
    });
    expect(benMissed.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(benMissed);
    expect(
      fetchMock.mock.calls.filter(([url]) => url.endsWith('/attendance')),
    ).toHaveLength(1);

    finish();
    expect((await screen.findByRole('status')).textContent).toBe(
      'Marked Anna Smith at 09:00 as attended.',
    );
    expect(pressed('Anna Smith', '09:00')).toEqual(['Attended']);
  });

  it.each([
    [409, 'This appointment is cancelled', { ...anna, status: 'cancelled' }],
    [400, 'Attendance can be marked only after the appointment starts', anna],
  ] as const)(
    'explains a %i and shows the day as it is now',
    async (status, message, nowOnServer) => {
      const fetchMock = doctorApi({
        [markAnna]: { status, body: { message } },
        [dayUrl]: [
          day([anna, ben, later, cancelled]),
          day([nowOnServer, ben, later, cancelled]),
        ],
      });
      renderRoute('/my-day');

      await screen.findByRole('group', {
        name: 'Attendance for Anna Smith at 09:00',
      });
      fireEvent.click(
        attendanceOf('Anna Smith', '09:00').getByRole('button', {
          name: 'Attended',
        }),
      );

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(message);
      expect(document.activeElement).toBe(alert);
      expect(callsTo(fetchMock, dayUrl)).toBe(2);
      expect(
        screen.queryAllByRole('group', {
          name: 'Attendance for Anna Smith at 09:00',
        }),
      ).toHaveLength(nowOnServer.status === 'cancelled' ? 0 : 1);
    },
  );

  it('keeps the day as it is when the server fails', async () => {
    const fetchMock = doctorApi({
      [markAnna]: { status: 500, body: { message: 'Internal server error' } },
    });
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Anna Smith at 09:00',
    });
    fireEvent.click(
      attendanceOf('Anna Smith', '09:00').getByRole('button', {
        name: 'Attended',
      }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Internal server error',
    );
    expect(callsTo(fetchMock, dayUrl)).toBe(1);
  });

  it('shows the message only on the day that was marked', async () => {
    doctorApi({
      [markAnna]: { status: 200, body: { ...anna, attendance: 'attended' } },
    });
    renderRoute('/my-day');

    await screen.findByRole('group', {
      name: 'Attendance for Anna Smith at 09:00',
    });
    fireEvent.click(
      attendanceOf('Anna Smith', '09:00').getByRole('button', {
        name: 'Attended',
      }),
    );
    await screen.findByRole('status');

    fireEvent.click(screen.getByRole('link', { name: 'Next day →' }));
    await screen.findByRole('heading', { name: 'Tuesday, 29 December 2026' });
    expect(screen.queryByText(/^Marked/)).toBeNull();
  });

  it('offers the choice once the visit starts while the page is open', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-28T08:59:00Z'));
    doctorApi({ [dayUrl]: day([anna]) });
    renderRoute('/my-day');

    expect(
      await screen.findByText('You can mark attendance from 09:00.'),
    ).toBeTruthy();

    await vi.advanceTimersByTimeAsync(60_000);

    expect(
      await screen.findByRole('group', {
        name: 'Attendance for Anna Smith at 09:00',
      }),
    ).toBeTruthy();
  });
});
