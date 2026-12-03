import { addMonths, dateLabel, monthLabel, rupiah, todayWita } from './format';
import { lateFine } from './payroll';

const rules = {
  late_tolerance_min: 20,
  late_step_min: 10,
  late_step_fine: 5000,
  late_calc_mode: 'after_tolerance',
};

describe('format', () => {
  test('rupiah', () => expect(rupiah(2635000).replace(/\s/g, ' ')).toMatch(/Rp\s?2\.635\.000/));
  test('rupiah null -> strip', () => expect(rupiah(null)).toBe('—'));
  test('monthLabel', () => expect(monthLabel('2026-12')).toBe('Desember 2026'));
  test('dateLabel tanpa pergeseran zona waktu', () =>
    expect(dateLabel('2026-12-01')).toBe('Selasa, 1 Des 2026'));
  test('addMonths lintas tahun', () => expect(addMonths('2026-12', 1)).toBe('2027-01'));
  test('todayWita memakai WITA (UTC+8)', () =>
    expect(todayWita(new Date('2026-12-01T17:00:00Z'))).toBe('2026-12-02'));
});

describe('lateFine (pratinjau aturan)', () => {
  test.each([
    [20, 0],
    [21, 5000],
    [30, 5000],
    [31, 10000],
    [60, 20000],
  ])('%i menit', (m, e) => expect(lateFine(m, rules)).toBe(e));
  test('from_zero', () =>
    expect(lateFine(21, { ...rules, late_calc_mode: 'from_zero' })).toBe(15000));
});
