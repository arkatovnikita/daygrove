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

function clinicApi() {
  return fakeApi({
    'GET /api/services': { status: 200, body: services },
    'GET /api/doctors?serviceId=1': { status: 200, body: [olivia, james] },
    'GET /api/doctors?serviceId=3': { status: 200, body: [olivia] },
  });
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
        'This service is not available. Please choose one from the list.',
      );
      expect(
        screen.queryByRole('group', { name: '2. Choose a doctor' }),
      ).toBeNull();
    },
  );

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
