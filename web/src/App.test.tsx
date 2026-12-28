import { screen } from '@testing-library/react';
import { App } from './App.tsx';
import { renderWithQueryClient, stubApiResponse } from './test/render.tsx';

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the clinic name', () => {
    stubApiResponse(200, []);

    renderWithQueryClient(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Daygrove' }),
    ).toBeTruthy();
  });
});
