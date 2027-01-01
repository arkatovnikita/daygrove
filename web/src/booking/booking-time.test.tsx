import { act, fireEvent, screen, within } from '@testing-library/react';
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

const james = {
  id: 2,
  name: 'Dr. James Wilson',
  specialty: 'Orthodontist',
  bio: null,
  serviceIds: [1],
};

const tuesday = {
  date: '2026-12-29',
  timeZone: 'Europe/London',
  slots: [
    {
      startsAt: '2026-12-29T09:00:00Z',
      endsAt: '2026-12-29T09:30:00Z',
      time: '09:00',
    },
    {
      startsAt: '2026-12-29T09:15:00Z',
      endsAt: '2026-12-29T09:45:00Z',
      time: '09:15',
    },
  ],
};

const chosenDoctor = '/book?serviceId=1&doctorId=1';

function clinicApi() {
  return fakeApi({
    'GET /api/services': { status: 200, body: services },
    'GET /api/doctors?serviceId=1': { status: 200, body: [olivia, james] },
    'GET /api/doctors/1/availability?serviceId=1&date=2026-12-29': {
      status: 200,
      body: tuesday,
    },
    'GET /api/doctors/1/availability?serviceId=1&date=2026-12-27': {
      status: 200,
      body: { date: '2026-12-27', timeZone: 'Europe/London', slots: [] },
    },
    'GET /api/doctors/1/availability?serviceId=1&date=2027-01-03': {
      status: 200,
      body: { date: '2027-01-03', timeZone: 'Europe/London', slots: [] },
    },
  });
}

function shownDays() {
  const group = screen.getByRole('group', { name: '3. Choose a day' });
  return within(group)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
}

function checked(name: RegExp | string) {
  return (screen.getByRole('radio', { name }) as HTMLInputElement).checked;
}

describe('booking: day and time', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows a week of days starting today in London', async () => {
    clinicApi();
    renderRoute(chosenDoctor);

    await screen.findByRole('group', { name: '3. Choose a day' });
    expect(shownDays()).toEqual([
      'Mon 28 DecToday',
      'Tue 29 Dec',
      'Wed 30 Dec',
      'Thu 31 Dec',
      'Fri 1 Jan',
      'Sat 2 Jan',
      'Sun 3 Jan',
    ]);
    expect(
      (
        screen.getByRole('button', {
          name: '← Earlier days',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('uses the London date late in the evening', async () => {
    vi.setSystemTime(new Date('2026-07-01T23:30:00Z'));
    clinicApi();
    renderRoute(chosenDoctor);

    await screen.findByRole('group', { name: '3. Choose a day' });
    expect(shownDays()[0]).toBe('Thu 2 JulToday');
  });

  it('pages through weeks up to the last bookable day', async () => {
    clinicApi();
    renderRoute(chosenDoctor);
    await screen.findByRole('group', { name: '3. Choose a day' });

    const later = screen.getByRole('button', {
      name: 'Later days →',
    }) as HTMLButtonElement;
    fireEvent.click(later);
    expect(shownDays()[0]).toBe('Mon 4 Jan');

    for (let week = 1; week < 12; week++) {
      fireEvent.click(later);
    }
    expect(shownDays().at(-1)).toBe('Sun 28 Mar');
    expect(later.disabled).toBe(true);
  });

  it('loads the free time of the chosen day and keeps the day in the address', async () => {
    const fetchMock = clinicApi();
    const router = renderRoute(chosenDoctor);

    fireEvent.click(await screen.findByRole('radio', { name: /Tue 29 Dec/ }));

    expect(router.state.location.search).toBe(
      '?serviceId=1&doctorId=1&date=2026-12-29',
    );
    const group = await screen.findByRole('group', {
      name: '4. Choose a time',
    });
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['09:00', '09:15']);
    expect(
      within(group).getByText('Tuesday, 29 December 2026, London time'),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/doctors/1/availability?serviceId=1&date=2026-12-29',
      expect.anything(),
    );
  });

  it('summarises the visit once a time is chosen', async () => {
    clinicApi();
    const router = renderRoute(`${chosenDoctor}&date=2026-12-29`);

    fireEvent.click(await screen.findByRole('radio', { name: '09:15' }));

    expect(router.state.location.search).toBe(
      '?serviceId=1&doctorId=1&date=2026-12-29&startsAt=2026-12-29T09%3A15%3A00Z',
    );
    expect(
      screen.getByText(
        'Consultation with Dr. Olivia Brown on Tuesday, 29 December 2026 at 09:15 London time.',
      ),
    ).toBeTruthy();
  });

  it('restores the day, its week and the time from the address', async () => {
    clinicApi();
    renderRoute(
      `${chosenDoctor}&date=2026-12-29&startsAt=2026-12-29T09:00:00Z`,
    );

    await screen.findByRole('radio', { name: '09:00' });
    expect(checked('09:00')).toBe(true);
    expect(checked(/Tue 29 Dec/)).toBe(true);
    expect(
      screen.getByRole('heading', { name: '5. Confirm your visit' }),
    ).toBeTruthy();
  });

  it('opens the week of a later day from the address', async () => {
    clinicApi();
    renderRoute(`${chosenDoctor}&date=2027-01-03`);

    await screen.findByRole('group', { name: '3. Choose a day' });
    expect(checked(/Sun 3 Jan/)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Later days →' }));
    fireEvent.click(screen.getByRole('button', { name: '← Earlier days' }));
    expect(checked(/Sun 3 Jan/)).toBe(true);
  });

  it('follows the address back to the week of an earlier day', async () => {
    clinicApi();
    const router = renderRoute(`${chosenDoctor}&date=2026-12-29`);
    await screen.findByRole('radio', { name: '09:00' });

    fireEvent.click(screen.getByRole('button', { name: 'Later days →' }));
    fireEvent.click(screen.getByRole('radio', { name: /Fri 8 Jan/ }));
    await act(() => router.navigate(-1));

    expect(router.state.location.search).toBe(
      '?serviceId=1&doctorId=1&date=2026-12-29',
    );
    expect(shownDays()[0]).toBe('Mon 28 DecToday');
    expect(checked(/Tue 29 Dec/)).toBe(true);
  });

  it('says when a day has no free time', async () => {
    clinicApi();
    renderRoute(`${chosenDoctor}&date=2027-01-03`);

    expect(
      await screen.findByText(
        'No free time on Sunday, 3 January 2027. Please try another day.',
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('group', { name: '4. Choose a time' }),
    ).toBeNull();
  });

  it('forgets a time that is no longer free', async () => {
    clinicApi();
    renderRoute(
      `${chosenDoctor}&date=2026-12-29&startsAt=2026-12-29T10:00:00Z`,
    );

    await screen.findByRole('radio', { name: '09:00' });
    expect(checked('09:00')).toBe(false);
    expect(checked('09:15')).toBe(false);
    expect(
      screen.queryByRole('heading', { name: '5. Confirm your visit' }),
    ).toBeNull();
  });

  it('forgets the day and time when the doctor changes', async () => {
    clinicApi();
    const router = renderRoute(
      `${chosenDoctor}&date=2026-12-29&startsAt=2026-12-29T09:00:00Z`,
    );
    await screen.findByRole('radio', { name: '09:00' });

    fireEvent.click(screen.getByRole('radio', { name: /Dr. James Wilson/ }));

    expect(router.state.location.search).toBe('?serviceId=1&doctorId=2');
    expect(
      screen.queryByRole('group', { name: '4. Choose a time' }),
    ).toBeNull();
    expect(
      screen
        .getAllByRole('radio', { checked: true })
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Consultation30 min£40.00', 'Dr. James WilsonOrthodontist']);
  });

  it.each(['2026-12-27', '2027-03-29', '2026-13-01', 'tomorrow'])(
    'explains date=%s in the address',
    async (value) => {
      const fetchMock = clinicApi();
      renderRoute(`${chosenDoctor}&date=${value}`);

      expect((await screen.findByRole('alert')).textContent).toBe(
        'This day cannot be booked. Please choose a day from Monday, 28 December 2026 to Sunday, 28 March 2027.',
      );
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes('availability'),
        ),
      ).toBe(false);
    },
  );
});
