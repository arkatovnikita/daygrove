import { fireEvent, screen, within } from '@testing-library/react';
import { fakeApi, renderRoute } from '../test/render.tsx';

const services = [
  {
    id: 1,
    name: 'Consultation',
    durationMinutes: 30,
    pricePence: 4000,
    available: true,
  },
  {
    id: 3,
    name: 'Filling',
    durationMinutes: 90,
    pricePence: 12000,
    available: true,
  },
];

const olivia = {
  id: 1,
  name: 'Dr. Olivia Brown',
  specialty: 'General dentist',
  bio: null,
  serviceIds: [1, 3],
};

const james = {
  id: 2,
  name: 'Dr. James Wilson',
  specialty: 'Orthodontist',
  bio: null,
  serviceIds: [1],
};

const xray = {
  id: 6,
  name: 'Dental X-ray',
  durationMinutes: 15,
  pricePence: 3500,
  available: false,
};

function clinicApi(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/services': { status: 200, body: services },
    'GET /api/doctors?serviceId=1': { status: 200, body: [olivia, james] },
    'GET /api/doctors?serviceId=3': { status: 200, body: [olivia] },
    ...extra,
  });
}

function withXray() {
  return clinicApi({
    'GET /api/services': { status: 200, body: [...services, xray] },
  });
}

function doctorRequests(fetchMock: ReturnType<typeof fakeApi>) {
  return fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/doctors'));
}

function doctorChoices() {
  const group = screen.getByRole('group', { name: '2. Choose a doctor' });
  return within(group)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
}

describe('booking: service and doctor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows only the doctors who provide the chosen service', async () => {
    clinicApi();
    const router = renderRoute('/book');

    fireEvent.click(await screen.findByRole('radio', { name: /Filling/ }));

    await screen.findByRole('group', { name: '2. Choose a doctor' });
    expect(doctorChoices()).toEqual(['Dr. Olivia BrownGeneral dentist']);
    expect(router.state.location.search).toBe('?serviceId=3');
  });

  it('keeps the chosen doctor in the address and moves to the next step', async () => {
    clinicApi();
    const router = renderRoute('/book?serviceId=1');

    fireEvent.click(
      await screen.findByRole('radio', { name: /Dr. James Wilson/ }),
    );

    expect(router.state.location.search).toBe('?serviceId=1&doctorId=2');
    expect(screen.getByRole('group', { name: '3. Choose a day' })).toBeTruthy();
  });

  it('restores both choices from the address', async () => {
    clinicApi();
    renderRoute('/book?serviceId=1&doctorId=1');

    const doctor = await screen.findByRole('radio', {
      name: /Dr. Olivia Brown/,
    });
    expect((doctor as HTMLInputElement).checked).toBe(true);
    expect(
      (screen.getByRole('radio', { name: /Consultation/ }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it('forgets the doctor when the service changes', async () => {
    clinicApi();
    const router = renderRoute('/book?serviceId=1&doctorId=2');
    await screen.findByRole('radio', { name: /Dr. James Wilson/ });

    fireEvent.click(screen.getByRole('radio', { name: /Filling/ }));

    expect(router.state.location.search).toBe('?serviceId=3');
    await screen.findByRole('group', { name: '2. Choose a doctor' });
    expect(doctorChoices()).toEqual(['Dr. Olivia BrownGeneral dentist']);
    expect(screen.queryByRole('group', { name: '3. Choose a day' })).toBeNull();
  });

  it.each(['99', 'abc'])(
    'explains serviceId=%s in the address',
    async (value) => {
      clinicApi();
      renderRoute(`/book?serviceId=${value}`);

      expect((await screen.findByRole('alert')).textContent).toBe(
        'This service is not in the list. Please choose one above.',
      );
      expect(
        screen.queryByRole('group', { name: '2. Choose a doctor' }),
      ).toBeNull();
    },
  );

  it('shows a service no doctor provides but does not let it be chosen', async () => {
    const fetchMock = withXray();
    const router = renderRoute('/book');

    const radio = await screen.findByRole<HTMLInputElement>('radio', {
      name: /Dental X-ray/,
    });
    expect(radio.disabled).toBe(true);
    expect(radio.closest('label')?.textContent).toBe(
      'Dental X-ray15 min£35.00Not available yet',
    );
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Filling/ }).disabled,
    ).toBe(false);

    fireEvent.click(radio);

    expect(router.state.location.search).toBe('');
    expect(doctorRequests(fetchMock)).toHaveLength(0);
  });

  it('explains a link to a service that is not available yet', async () => {
    const fetchMock = withXray();
    renderRoute('/book?serviceId=6');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Dental X-ray is not available yet. Please choose another service.',
    );
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Dental X-ray/ })
        .checked,
    ).toBe(false);
    expect(
      screen.queryByRole('group', { name: '2. Choose a doctor' }),
    ).toBeNull();
    expect(doctorRequests(fetchMock)).toHaveLength(0);
  });

  it('says so when no doctor turns out to provide the service', async () => {
    clinicApi({ 'GET /api/doctors?serviceId=3': { status: 200, body: [] } });
    renderRoute('/book?serviceId=3');

    expect(
      await screen.findByText('No doctor provides this service yet.'),
    ).toBeTruthy();
    expect(
      screen.queryByRole('group', { name: '2. Choose a doctor' }),
    ).toBeNull();
  });

  it('opens from the Book link on the home page', async () => {
    clinicApi();
    const router = renderRoute('/');

    fireEvent.click(await screen.findByRole('link', { name: 'Book Filling' }));

    expect(router.state.location.pathname).toBe('/book');
    expect(
      (
        (await screen.findByRole('radio', {
          name: /Filling/,
        })) as HTMLInputElement
      ).checked,
    ).toBe(true);
  });
});
