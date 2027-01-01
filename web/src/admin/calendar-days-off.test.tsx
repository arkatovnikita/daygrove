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

const workdayHours = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  startTime: '09:00',
  endTime: '17:00',
}));

const thursdayVisit = {
  id: 7,
  doctorId: 1,
  doctorName: 'Dr. Olivia Brown',
  serviceId: 1,
  serviceName: 'Consultation',
  startsAt: '2026-12-31T10:00:00Z',
  endsAt: '2026-12-31T10:30:00Z',
  date: '2026-12-31',
  time: '10:00',
  status: 'booked',
  attendance: null,
  clientId: 4,
  clientName: 'Anna Smith',
  clientEmail: 'anna@example.com',
} satisfies DoctorAppointment;

const weekUrl = 'GET /api/doctors/1/appointments?from=2026-12-28&to=2027-01-03';
const daysOffUrl = 'GET /api/doctors/1/days-off';
const addDayOff = 'POST /api/doctors/1/days-off';
const removeFriday = 'DELETE /api/doctors/1/days-off/2027-01-01';

function daysOff(dates: string[]) {
  return { status: 200, body: dates.map((date) => ({ date })) };
}

function calendarApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: admin },
    'GET /api/doctors': { status: 200, body: [olivia] },
    [weekUrl]: { status: 200, body: [thursdayVisit] },
    'GET /api/doctors/1/working-hours': { status: 200, body: workdayHours },
    [daysOffUrl]: daysOff(['2027-01-01']),
    ...extra,
  });
}

function day(name: string) {
  return within(screen.getByRole('region', { name }));
}

function callsTo(fetchMock: ReturnType<typeof fakeApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${init.method} ${url}` === key,
  ).length;
}

async function openCalendar() {
  renderRoute('/calendar?doctorId=1');
  await screen.findByRole('region', { name: 'Thu 31 Dec' });
}

describe('admin: days off in the calendar', () => {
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

  it('offers a change only for working days and days off from today on', async () => {
    calendarApi();
    await openCalendar();

    const dayButtons = screen
      .getAllByRole('button', { name: /day off:/ })
      .map((button) => button.getAttribute('aria-label'));
    expect(dayButtons).toEqual([
      'Make a day off: Wed 30 Dec',
      'Make a day off: Thu 31 Dec',
      'Remove day off: Fri 1 Jan',
    ]);
  });

  it('makes a day off and keeps the focus on the button', async () => {
    const fetchMock = calendarApi({
      [addDayOff]: daysOff(['2026-12-30', '2027-01-01']),
      [daysOffUrl]: [
        daysOff(['2027-01-01']),
        daysOff(['2026-12-30', '2027-01-01']),
      ],
    });
    await openCalendar();

    const button = day('Wed 30 Dec · Today').getByRole('button', {
      name: 'Make a day off: Wed 30 Dec',
    });
    button.focus();
    fireEvent.click(button);

    expect(
      await day('Wed 30 Dec · Today').findByRole('button', {
        name: 'Remove day off: Wed 30 Dec',
      }),
    ).toBe(button);
    expect(document.activeElement).toBe(button);
    expect(day('Wed 30 Dec · Today').getByText('Day off')).toBeTruthy();
    const post = fetchMock.mock.calls.find(
      ([url, init]) => `${init.method} ${url}` === addDayOff,
    );
    expect(JSON.parse(String(post?.[1].body))).toEqual({ from: '2026-12-30' });
  });

  it('removes a day off and shows the working hours again', async () => {
    const fetchMock = calendarApi({
      [removeFriday]: { status: 204, body: null },
      [daysOffUrl]: [daysOff(['2027-01-01']), daysOff([])],
    });
    await openCalendar();

    fireEvent.click(
      day('Fri 1 Jan').getByRole('button', {
        name: 'Remove day off: Fri 1 Jan',
      }),
    );

    expect(
      await day('Fri 1 Jan').findByRole('button', {
        name: 'Make a day off: Fri 1 Jan',
      }),
    ).toBeTruthy();
    expect(day('Fri 1 Jan').getByText('09:00–17:00')).toBeTruthy();
    expect(callsTo(fetchMock, removeFriday)).toBe(1);
  });

  it('explains why a day with visits cannot be a day off', async () => {
    const fetchMock = calendarApi({
      [addDayOff]: {
        status: 409,
        body: { message: 'The doctor has 1 appointment on these days' },
      },
    });
    await openCalendar();

    fireEvent.click(
      day('Thu 31 Dec').getByRole('button', {
        name: 'Make a day off: Thu 31 Dec',
      }),
    );

    expect((await day('Thu 31 Dec').findByRole('alert')).textContent).toBe(
      'The doctor has 1 appointment on these days',
    );
    await vi.waitFor(() => {
      expect(callsTo(fetchMock, daysOffUrl)).toBe(2);
      expect(callsTo(fetchMock, weekUrl)).toBe(2);
    });
    expect(day('Thu 31 Dec').queryByText('Day off')).toBeNull();
  });

  it('shows the day as it is when the day off was already removed', async () => {
    const fetchMock = calendarApi({
      [removeFriday]: {
        status: 404,
        body: { message: 'This day off does not exist' },
      },
      [daysOffUrl]: [daysOff(['2027-01-01']), daysOff([])],
    });
    await openCalendar();

    fireEvent.click(
      day('Fri 1 Jan').getByRole('button', {
        name: 'Remove day off: Fri 1 Jan',
      }),
    );

    expect((await day('Fri 1 Jan').findByRole('alert')).textContent).toBe(
      'This day off does not exist',
    );
    expect(
      await day('Fri 1 Jan').findByRole('button', {
        name: 'Make a day off: Fri 1 Jan',
      }),
    ).toBeTruthy();
    expect(callsTo(fetchMock, daysOffUrl)).toBe(2);
  });

  it('keeps the week as it is when the server fails', async () => {
    const fetchMock = calendarApi({
      [addDayOff]: { status: 500, body: { message: 'Internal server error' } },
    });
    await openCalendar();

    fireEvent.click(
      day('Wed 30 Dec · Today').getByRole('button', {
        name: 'Make a day off: Wed 30 Dec',
      }),
    );

    expect(
      (await day('Wed 30 Dec · Today').findByRole('alert')).textContent,
    ).toBe('Internal server error');
    expect(callsTo(fetchMock, daysOffUrl)).toBe(1);
  });

  it('ignores more clicks until the fresh week has arrived', async () => {
    let finish: () => void = () => {};
    let daysOffCalls = 0;
    const answered = calendarApi({
      [addDayOff]: daysOff(['2026-12-30', '2027-01-01']),
      [daysOffUrl]: [
        daysOff(['2027-01-01']),
        daysOff(['2026-12-30', '2027-01-01']),
      ],
    });
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (`${init.method} ${url}` === daysOffUrl && ++daysOffCalls === 2) {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
      return answered(url, init);
    });
    vi.stubGlobal('fetch', fetchMock);
    await openCalendar();

    const button = day('Wed 30 Dec · Today').getByRole('button', {
      name: 'Make a day off: Wed 30 Dec',
    });
    fireEvent.click(button);
    await vi.waitFor(() => {
      expect(daysOffCalls).toBe(2);
    });

    expect(button.textContent).toBe('Saving…');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);

    finish();
    expect(
      await day('Wed 30 Dec · Today').findByRole('button', {
        name: 'Remove day off: Wed 30 Dec',
      }),
    ).toBeTruthy();
    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) => `${init.method} ${url}` === addDayOff,
      ),
    ).toHaveLength(1);
  });
});
