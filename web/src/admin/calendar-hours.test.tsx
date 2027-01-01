import { fireEvent, screen, within } from '@testing-library/react';
import type { WorkingInterval } from '../api/client.ts';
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

const james = {
  id: 2,
  name: 'Dr. James Wilson',
  specialty: 'Orthodontist',
  bio: null,
  serviceIds: [1],
};

const weekdayHours: WorkingInterval[] = [1, 2, 3, 4, 5].flatMap((weekday) => [
  { weekday, startTime: '09:00', endTime: '13:00' },
  { weekday, startTime: '14:00', endTime: '18:00' },
]);

const newHours: WorkingInterval[] = [
  ...weekdayHours.filter(
    (interval) => !(interval.weekday === 5 && interval.startTime === '14:00'),
  ),
  { weekday: 6, startTime: '10:00', endTime: '13:00' },
];

const weekUrl = 'GET /api/doctors/1/appointments?from=2026-12-28&to=2027-01-03';
const hoursUrl = 'GET /api/doctors/1/working-hours';
const saveHours = 'PUT /api/doctors/1/working-hours';

function calendarApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': { status: 200, body: admin },
    'GET /api/doctors': { status: 200, body: [olivia, james] },
    [weekUrl]: { status: 200, body: [] },
    [hoursUrl]: { status: 200, body: weekdayHours },
    'GET /api/doctors/1/days-off': { status: 200, body: [] },
    'GET /api/doctors/2/appointments?from=2026-12-28&to=2027-01-03': {
      status: 200,
      body: [],
    },
    'GET /api/doctors/2/working-hours': { status: 200, body: [] },
    'GET /api/doctors/2/days-off': { status: 200, body: [] },
    ...extra,
  });
}

function callsTo(fetchMock: ReturnType<typeof fakeApi>, key: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${init.method} ${url}` === key,
  );
}

function hoursPanel(name: string) {
  return within(screen.getByRole('region', { name }));
}

function summary() {
  return hoursPanel('Working hours')
    .getAllByRole('term')
    .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);
}

function form() {
  return hoursPanel('Edit working hours');
}

function setTime(label: string, value: string) {
  fireEvent.change(form().getByLabelText(label), { target: { value } });
}

function press(name: string) {
  fireEvent.click(form().getByRole('button', { name }));
}

async function openForm() {
  renderRoute('/calendar?doctorId=1');
  fireEvent.click(await screen.findByRole('button', { name: 'Edit hours' }));
}

function changeFridayAndSaturday() {
  press('Remove Friday hours 2');
  press('Add hours on Saturday');
  setTime('Saturday hours 1, from', '10:00');
  setTime('Saturday hours 1, to', '13:00');
}

describe('admin: working hours', () => {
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

  it('shows the hours in short and opens them for editing', async () => {
    calendarApi();
    renderRoute('/calendar?doctorId=1');

    await screen.findByRole('button', { name: 'Edit hours' });
    expect(summary()).toEqual([
      'Mon–Fri 09:00–13:00, 14:00–18:00',
      'Sat, Sun Not working',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Edit hours' }));

    const mondayFrom = form().getByLabelText<HTMLInputElement>(
      'Monday hours 1, from',
    );
    expect(document.activeElement).toBe(mondayFrom);
    expect(mondayFrom.value).toBe('09:00');
    expect(
      form().getByLabelText<HTMLInputElement>('Monday hours 2, to').value,
    ).toBe('18:00');
    expect(
      within(form().getByRole('group', { name: 'Saturday' })).getByText(
        'Not working',
      ),
    ).toBeTruthy();
  });

  it('moves the focus to the new and the next place when hours change', async () => {
    calendarApi();
    await openForm();

    press('Add hours on Saturday');
    expect(document.activeElement).toBe(
      form().getByLabelText('Saturday hours 1, from'),
    );

    press('Remove Friday hours 2');
    expect(document.activeElement).toBe(
      form().getByRole('button', { name: 'Add hours on Friday' }),
    );
    expect(form().queryByLabelText('Friday hours 2, from')).toBeNull();
  });

  it('forgets the changes on cancel', async () => {
    const fetchMock = calendarApi();
    await openForm();

    changeFridayAndSaturday();
    press('Cancel');

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Edit hours' }),
    );
    expect(summary()).toEqual([
      'Mon–Fri 09:00–13:00, 14:00–18:00',
      'Sat, Sun Not working',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit hours' }));
    expect(form().getByLabelText('Friday hours 2, from')).toBeTruthy();
    expect(callsTo(fetchMock, saveHours)).toHaveLength(0);
  });

  it('saves the new hours and shows them in the week', async () => {
    const fetchMock = calendarApi({
      [saveHours]: { status: 200, body: newHours },
      [hoursUrl]: [
        { status: 200, body: weekdayHours },
        { status: 200, body: newHours },
      ],
    });
    await openForm();

    changeFridayAndSaturday();
    press('Save hours');

    const saved = await screen.findByRole('status');
    expect(saved.textContent).toBe('Working hours saved.');
    expect(document.activeElement).toBe(saved);
    expect(summary()).toEqual([
      'Mon–Thu 09:00–13:00, 14:00–18:00',
      'Fri 09:00–13:00',
      'Sat 10:00–13:00',
      'Sun Not working',
    ]);
    expect(
      within(screen.getByRole('region', { name: 'Sat 2 Jan' })).getByText(
        '10:00–13:00',
      ),
    ).toBeTruthy();
    const [put] = callsTo(fetchMock, saveHours);
    expect(JSON.parse(String(put[1].body))).toEqual({ intervals: newHours });
  });

  it.each([
    ['overlapping hours', '12:00', 'Monday: 09:00–13:00 overlaps 12:00–18:00.'],
    ['an empty time', '', 'Monday: enter a start and an end time.'],
  ])('does not send %s', async (_, value, message) => {
    const fetchMock = calendarApi();
    await openForm();

    setTime('Monday hours 2, from', value);
    press('Save hours');

    const alert = form().getByRole('alert');
    expect(alert.textContent).toBe(message);
    expect(document.activeElement).toBe(alert);
    expect(callsTo(fetchMock, saveHours)).toHaveLength(0);
  });

  it('explains why hours that leave visits out cannot be saved', async () => {
    const fetchMock = calendarApi({
      [saveHours]: {
        status: 409,
        body: {
          message: '1 appointment would fall outside the new working hours',
        },
      },
    });
    await openForm();

    changeFridayAndSaturday();
    press('Save hours');

    const alert = await form().findByRole('alert');
    expect(alert.textContent).toBe(
      '1 appointment would fall outside the new working hours',
    );
    expect(document.activeElement).toBe(alert);
    expect(
      form().getByLabelText<HTMLInputElement>('Saturday hours 1, from').value,
    ).toBe('10:00');
    await vi.waitFor(() => {
      expect(callsTo(fetchMock, weekUrl)).toHaveLength(2);
    });
    expect(callsTo(fetchMock, hoursUrl)).toHaveLength(1);
  });

  it('keeps the week as it is when the server fails', async () => {
    const fetchMock = calendarApi({
      [saveHours]: { status: 500, body: { message: 'Internal server error' } },
    });
    await openForm();

    press('Save hours');

    expect((await form().findByRole('alert')).textContent).toBe(
      'Internal server error',
    );
    expect(callsTo(fetchMock, weekUrl)).toHaveLength(1);
    expect(callsTo(fetchMock, hoursUrl)).toHaveLength(1);
  });

  it('sends the hours once while they are being saved', async () => {
    let finish: () => void = () => {};
    let saving = false;
    const answered = calendarApi({
      [saveHours]: { status: 200, body: weekdayHours },
    });
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (`${init.method} ${url}` === saveHours) {
        saving = true;
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
      return answered(url, init);
    });
    vi.stubGlobal('fetch', fetchMock);
    await openForm();

    press('Save hours');
    await vi.waitFor(() => {
      expect(saving).toBe(true);
    });
    const saveButton = form().getByRole('button', { name: 'Saving…' });
    expect(saveButton.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(saveButton);
    press('Cancel');

    finish();
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) => `${init.method} ${url}` === saveHours,
      ),
    ).toHaveLength(1);
  });

  it('waits for the fresh hours before saying they are saved', async () => {
    let finish: () => void = () => {};
    let hoursCalls = 0;
    const answered = calendarApi({
      [saveHours]: { status: 200, body: newHours },
      [hoursUrl]: [
        { status: 200, body: weekdayHours },
        { status: 200, body: newHours },
      ],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        if (`${init.method} ${url}` === hoursUrl && ++hoursCalls === 2) {
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
        }
        return answered(url, init);
      }),
    );
    await openForm();

    changeFridayAndSaturday();
    press('Save hours');
    await vi.waitFor(() => {
      expect(hoursCalls).toBe(2);
    });

    expect(form().getByRole('button', { name: 'Saving…' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();

    finish();
    expect((await screen.findByRole('status')).textContent).toBe(
      'Working hours saved.',
    );
    expect(summary()[0]).toBe('Mon–Thu 09:00–13:00, 14:00–18:00');
  });

  it('closes the form when another doctor is chosen', async () => {
    calendarApi();
    renderRoute('/calendar?doctorId=2');
    await screen.findByRole('button', { name: 'Edit hours' });
    fireEvent.click(screen.getByRole('radio', { name: /Dr. Olivia Brown/ }));
    await screen.findByRole('region', { name: 'Thu 31 Dec' });
    await vi.waitFor(() => {
      expect(summary()[0]).toBe('Mon–Fri 09:00–13:00, 14:00–18:00');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit hours' }));

    fireEvent.click(screen.getByRole('radio', { name: /Dr. James Wilson/ }));

    expect(
      screen.queryByRole('region', { name: 'Edit working hours' }),
    ).toBeNull();
    expect(summary()).toEqual(['Mon–Sun Not working']);
  });
});
