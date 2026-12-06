import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from './theme';
import ThemeToggle from '../components/ThemeToggle';

describe('mode gelap', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    localStorage.clear();
  });
  test('tombol mengganti kelas dark dan menyimpan pilihan', () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('khp-theme')).toBe('dark');
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
