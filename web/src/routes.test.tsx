import { fireEvent, screen, within } from '@testing-library/react';
import { renderRoute, stubApiResponse } from './test/render.tsx';

function pageHeading() {
  return screen.getByRole('heading', { level: 1 }).textContent;
}

function menuLink(name: string) {
  const menu = screen.getByRole('navigation', { name: 'Main' });
  return within(menu).findByRole('link', { name });
}

describe('pages', () => {
  beforeEach(() => {
    stubApiResponse(200, []);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['/', 'Welcome to Daygrove'],
    ['/login', 'Log in'],
    ['/register', 'Sign up'],
    ['/no-such-page', 'Page not found'],
  ])('shows the demo notice on %s', (path, heading) => {
    renderRoute(path);

    expect(pageHeading()).toBe(heading);
    expect(screen.getByRole('note').textContent).toBe(
      'Demo — Daygrove is a fictional clinic. No real appointments are made. Data is reset every night.',
    );
  });

  it('opens a page from the menu without reloading', async () => {
    const router = renderRoute('/');

    fireEvent.click(await menuLink('Log in'));

    expect(pageHeading()).toBe('Log in');
    expect(router.state.location.pathname).toBe('/login');
  });

  it('marks only the current menu item as active', async () => {
    renderRoute('/register');

    expect((await menuLink('Sign up')).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      (await menuLink('Services')).getAttribute('aria-current'),
    ).toBeNull();
    expect((await menuLink('Log in')).getAttribute('aria-current')).toBeNull();
  });

  it('leads back home from an unknown address', () => {
    renderRoute('/no-such-page');

    fireEvent.click(screen.getByRole('link', { name: 'Go to the home page' }));

    expect(pageHeading()).toBe('Welcome to Daygrove');
  });

  it('takes the brand name back to the home page', () => {
    renderRoute('/login');

    fireEvent.click(screen.getByRole('link', { name: 'Daygrove' }));

    expect(pageHeading()).toBe('Welcome to Daygrove');
  });
});
