import { fireEvent, screen, within } from '@testing-library/react';
import { fakeApi, renderRoute } from '../test/render.tsx';
import { readToken } from './token-storage.ts';

const newClient = {
  id: 7,
  email: 'ben@example.com',
  name: 'Ben Taylor',
  role: 'client',
  createdAt: '2026-12-28T10:00:00.000Z',
};

async function fillSignUpForm() {
  fireEvent.change(await screen.findByLabelText('Name'), {
    target: { value: 'Ben Taylor' },
  });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'ben@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'long-enough-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
}

describe('signing up', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('creates the account and logs straight in', async () => {
    const fetchMock = fakeApi({
      'POST /api/auth/register': { status: 201, body: newClient },
      'POST /api/auth/login': { status: 200, body: { accessToken: 'token-7' } },
      'GET /api/auth/me': { status: 200, body: newClient },
    });
    const router = renderRoute('/register');

    await fillSignUpForm();

    const menu = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(await menu.findByText('Ben Taylor')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
    expect(readToken()).toBe('token-7');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Ben Taylor',
          email: 'ben@example.com',
          password: 'long-enough-password',
        }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        body: JSON.stringify({
          email: 'ben@example.com',
          password: 'long-enough-password',
        }),
      }),
    );
  });

  it('shows the server message when the email is taken', async () => {
    fakeApi({
      'POST /api/auth/register': {
        status: 409,
        body: { message: 'Email is already registered' },
      },
    });
    const router = renderRoute('/register');

    await fillSignUpForm();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Email is already registered',
    );
    expect(readToken()).toBeNull();
    expect(router.state.location.pathname).toBe('/register');
  });

  it('asks for 8 characters and describes the rule next to the password', async () => {
    fakeApi({});
    renderRoute('/register');

    const password = await screen.findByLabelText('Password');

    expect(password.getAttribute('minlength')).toBe('8');
    const hintId = password.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(hintId)?.textContent).toBe(
      'At least 8 characters',
    );
  });
});
