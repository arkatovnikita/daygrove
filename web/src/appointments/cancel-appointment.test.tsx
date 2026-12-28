import { fireEvent, screen, within } from '@testing-library/react';
import type { Appointment } from '../api/client.ts';
import { saveToken } from '../auth/token-storage.ts';
import { fakeApi, renderRoute } from '../test/render.tsx';

const client = {
  id: 7,
  email: 'client@daygrove.test',
  name: 'Demo client',
  role: 'client',
  createdAt: '2026-12-24T10:00:00.000Z',
};

const consultation = {
  id: 2,
  doctorId: 1,
  doctorName: 'Dr. Olivia Brown',
  serviceId: 1,
  serviceName: 'Consultation',
  startsAt: '2026-12-29T09:00:00Z',
  endsAt: '2026-12-29T09:30:00Z',
  date: '2026-12-29',
  time: '09:00',
  status: 'booked',
  attendance: null,
} satisfies Appointment;

const filling = {
  ...consultation,
  id: 3,
  serviceName: 'Filling',
  startsAt: '2027-01-05T10:00:00Z',
  endsAt: '2027-01-05T10:30:00Z',
  date: '2027-01-05',
  time: '10:00',
} satisfies Appointment;

const cancelled = {
  ...consultation,
  status: 'cancelled',
} satisfies Appointment;

const cancelUrl = 'POST /api/appointments/2/cancel';
const listUrl = 'GET /api/appointments/me';

function myVisitsApi(extra: Parameters<typeof fakeApi>[0]) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: client },
    [listUrl]: { status: 200, body: [consultation, filling] },
    ...extra,
  });
}

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

const cancelConsultation =
  'Cancel visit: Consultation on Tuesday, 29 December 2026 at 09:00';

function callsTo(fetchMock: ReturnType<typeof fakeApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${init.method} ${url}` === key,
  ).length;
}

describe('my appointments: cancel', () => {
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

  it('asks first and keeps the visit when the client changes their mind', async () => {
    const fetchMock = myVisitsApi({});
    renderRoute('/appointments');

    fireEvent.click(
      await screen.findByRole('button', { name: cancelConsultation }),
    );
    const question = screen.getByRole('group', {
      name: 'Cancel Consultation on Tuesday, 29 December 2026 at 09:00?',
    });
    const keep = within(question).getByRole('button', { name: 'Keep it' });
    expect(document.activeElement).toBe(keep);

    fireEvent.click(keep);
    expect(screen.queryByRole('group')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: cancelConsultation }),
    );
    expect(callsTo(fetchMock, cancelUrl)).toBe(0);
  });

  it('cancels the visit and moves it to past and cancelled', async () => {
    const fetchMock = myVisitsApi({
      [cancelUrl]: { status: 200, body: cancelled },
      [listUrl]: [
        { status: 200, body: [consultation, filling] },
        { status: 200, body: [cancelled, filling] },
      ],
    });
    renderRoute('/appointments');

    fireEvent.click(
      await screen.findByRole('button', { name: cancelConsultation }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    const done = await screen.findByRole('status');
    expect(done.textContent).toBe(
      'Visit cancelled: Consultation with Dr. Olivia Brown on Tuesday, 29 December 2026 at 09:00 London time.',
    );
    expect(document.activeElement).toBe(done);
    expect(section('Upcoming').queryByText('Consultation')).toBeNull();
    expect(section('Upcoming').getByText('Filling')).toBeTruthy();
    expect(
      section('Past and cancelled').getByText('Consultation'),
    ).toBeTruthy();
    expect(callsTo(fetchMock, cancelUrl)).toBe(1);
  });

  it('locks every cancel button while one visit is being cancelled', async () => {
    let finish: () => void = () => {};
    const answered = myVisitsApi({
      [cancelUrl]: { status: 200, body: cancelled },
    });
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (`${init.method} ${url}` === cancelUrl) {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
      return answered(url, init);
    });
    renderRoute('/appointments');

    fireEvent.click(
      await screen.findByRole('button', { name: cancelConsultation }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    const cancelling = await screen.findByRole('button', {
      name: 'Cancelling…',
    });
    expect(cancelling).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(
      screen.getByRole('button', {
        name: 'Cancel visit: Filling on Tuesday, 5 January 2027 at 10:00',
      }),
    ).toHaveProperty('disabled', true);

    finish();
    expect(await screen.findByRole('status')).toBeTruthy();
  });

  it('waits for the fresh list before saying the visit is cancelled', async () => {
    let finish: () => void = () => {};
    let listCalls = 0;
    const answered = myVisitsApi({
      [cancelUrl]: { status: 200, body: cancelled },
      [listUrl]: [
        { status: 200, body: [consultation, filling] },
        { status: 200, body: [cancelled, filling] },
      ],
    });
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (`${init.method} ${url}` === listUrl && ++listCalls === 2) {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
      return answered(url, init);
    });
    renderRoute('/appointments');

    fireEvent.click(
      await screen.findByRole('button', { name: cancelConsultation }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await vi.waitFor(() => {
      expect(listCalls).toBe(2);
    });
    expect(screen.getByRole('button', { name: 'Cancelling…' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.queryByRole('status')).toBeNull();

    finish();
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(section('Upcoming').queryByText('Consultation')).toBeNull();
  });

  it.each([
    [409, 'This appointment is already cancelled', cancelled],
    [
      400,
      'An appointment that has started cannot be cancelled',
      { ...consultation, startsAt: '2026-12-28T11:00:00Z' },
    ],
  ])(
    'explains a %i and shows the visit as it is now',
    async (status, message, nowOnServer) => {
      const fetchMock = myVisitsApi({
        [cancelUrl]: { status, body: { message } },
        [listUrl]: [
          { status: 200, body: [consultation, filling] },
          { status: 200, body: [nowOnServer, filling] },
        ],
      });
      renderRoute('/appointments');

      fireEvent.click(
        await screen.findByRole('button', { name: cancelConsultation }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(message);
      expect(document.activeElement).toBe(alert);
      expect(section('Upcoming').queryByText('Consultation')).toBeNull();
      expect(
        section('Past and cancelled').getByText('Consultation'),
      ).toBeTruthy();
      expect(callsTo(fetchMock, listUrl)).toBe(2);
    },
  );

  it('keeps the list as it is when the server fails', async () => {
    const fetchMock = myVisitsApi({
      [cancelUrl]: { status: 500, body: { message: 'Internal server error' } },
    });
    renderRoute('/appointments');

    fireEvent.click(
      await screen.findByRole('button', { name: cancelConsultation }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Internal server error',
    );
    expect(callsTo(fetchMock, listUrl)).toBe(1);
    expect(screen.getByRole('button', { name: 'Yes, cancel' })).toBeTruthy();
  });

  it('offers no cancel button for past and cancelled visits', async () => {
    myVisitsApi({ [listUrl]: { status: 200, body: [cancelled] } });
    renderRoute('/appointments');

    await screen.findByText('Consultation');
    expect(section('Past and cancelled').queryByRole('button')).toBeNull();
  });
});
