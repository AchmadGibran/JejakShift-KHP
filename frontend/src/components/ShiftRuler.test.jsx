import { render, screen } from '@testing-library/react';
import ShiftRuler, { clockToMin } from './ShiftRuler';

describe('ShiftRuler', () => {
  test('clockToMin mengubah jam menjadi menit dan menolak nilai kosong', () => {
    expect(clockToMin('08:30')).toBe(510);
    expect(clockToMin('11:20:08')).toBe(680);
    expect(clockToMin(null)).toBeNull();
    expect(clockToMin('—')).toBeNull();
  });
  test('label aksesibel memuat jam shift, masuk, dan status terlambat', () => {
    render(<ShiftRuler start="08:00" end="16:00" checkIn={514} late />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Shift 08:00 sampai 16:00, masuk 08:34 (terlambat)',
    );
  });
  test('shift melewati tengah malam tidak error', () => {
    render(<ShiftRuler start="16:00" end="01:00" now={30} checkIn={965} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'Shift 16:00 sampai 01:00',
    );
  });
});
