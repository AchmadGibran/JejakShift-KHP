import { render, screen } from '@testing-library/react';
import { Badge, Button, EmptyState } from './ui';

describe('komponen UI', () => {
  test('Button loading: nonaktif dan menampilkan "Memproses…"', () => {
    render(<Button loading>Simpan</Button>);
    const b = screen.getByRole('button');
    expect(b.disabled).toBe(true);
    expect(b.textContent).toContain('Memproses');
  });
  test('Button biasa menampilkan label', () => {
    render(<Button>Simpan</Button>);
    expect(screen.getByRole('button').textContent).toBe('Simpan');
  });
  test('EmptyState menampilkan judul & teks', () => {
    render(<EmptyState title="Belum ada data" text="Coba bulan lain" />);
    expect(screen.getByText('Belum ada data')).toBeTruthy();
    expect(screen.getByText('Coba bulan lain')).toBeTruthy();
  });
  test('Badge', () => {
    render(<Badge tone="success">Disetujui</Badge>);
    expect(screen.getByText('Disetujui')).toBeTruthy();
  });
});
