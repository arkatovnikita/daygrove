import { fireEvent, screen, within } from '@testing-library/react';
import { fakeApi, renderRoute } from '../test/render.tsx';
import { readToken, saveToken } from './token-storage.ts';

const anna = {
  id: 2,
  email: 'anna@example.com',
  name: 'Anna Smith',
  role: 'client',
  createdAt: '2026-12-24T10:00:00.000Z',
};

function header() {
  return within(screen.getByRole('navigation', { name: 'Main' }));
}

async function fillLoginForm(email: string, password: string) {
  fireEvent.change(await screen.findByLabelText('Email'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('logging in', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('logs in, saves the token and shows the name in the header', async () => {
    const fetchMock = fakeApi({
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-1' } },
      'GET /api/auth/me': { status: 200, body: anna },
    });
    const router = renderRoute('/login');

    await fillLoginForm('anna@example.com', 'correct-horse-battery');

    expect(await header().findByText('Anna Smith')).toBeTruthy();
    expect(header().queryByRole('link', { name: 'Log in' })).toBeNull();
    expect(readToken()).toBe('token-1');
    expect(router.state.location.pathname).toBe('/');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token-1' }),
      }),
    );
  });

  it('shows the server message when the password is wrong', async () => {
    fakeApi({
      'POST /api/auth/login': {
        status: 401,
        body: { message: 'Invalid email or password' },
      },
    });
    const router = renderRoute('/login');

    await fillLoginForm('anna@example.com', 'wrong-password');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Invalid email or password',
    );
    expect(readToken()).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('remembers the user after the page is opened again', async () => {
    saveToken('token-1');
    fakeApi({ 'GET /api/auth/me': { status: 200, body: anna } });

    renderRoute('/');

    expect(await header().findByText('Anna Smith')).toBeTruthy();
  });

  it('forgets an expired token', async () => {
    saveToken('old-token');
    fakeApi({
      'GET /api/auth/me': {
        status: 401,
        body: { message: 'Invalid or expired access token' },
      },
    });

    renderRoute('/');

    expect(await header().findByRole('link', { name: 'Log in' })).toBeTruthy();
    expect(readToken()).toBeNull();
  });

  it('logs out', async () => {
    saveToken('token-1');
    fakeApi({ 'GET /api/auth/me': { status: 200, body: anna } });
    renderRoute('/');

    fireEvent.click(await header().findByRole('button', { name: 'Log out' }));

    expect(await header().findByRole('link', { name: 'Log in' })).toBeTruthy();
    expect(header().queryByText('Anna Smith')).toBeNull();
    expect(readToken()).toBeNull();
  });

  it('sends a logged-in user away from the login page', async () => {
    saveToken('token-1');
    fakeApi({ 'GET /api/auth/me': { status: 200, body: anna } });

    const router = renderRoute('/login');

    expect(await header().findByText('Anna Smith')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
  });

  it.each([
    ['Client', 'client@daygrove.test', 'demo-client-password'],
    ['Admin', 'admin@daygrove.test', 'demo-admin-password'],
    ['Doctor Brown', 'doctor@daygrove.test', 'demo-doctor-password'],
    ['Doctor Wilson', 'james.wilson@daygrove.test', 'demo-doctor-password'],
  ])('logs in with one click as %s', async (role, email, password) => {
    const fetchMock = fakeApi({
      'POST /api/auth/login': {
        status: 200,
        body: { accessToken: 'demo-token' },
      },
      'GET /api/auth/me': {
        status: 200,
        body: { ...anna, email, name: `Demo ${role}` },
      },
    });
    renderRoute('/login');

    fireEvent.click(await screen.findByRole('button', { name: role }));

    expect(await header().findByText(`Demo ${role}`)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        body: JSON.stringify({ email, password }),
      }),
    );
  });
});
