import { render, screen } from '@testing-library/react';
import { App } from './App.tsx';

describe('App', () => {
  it('shows the clinic name', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Daygrove' }),
    ).toBeTruthy();
  });
});
