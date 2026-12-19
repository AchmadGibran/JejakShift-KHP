import {
  AI_REASON,
  addMonths,
  dateLabel,
  duration,
  lateStatus,
  monthLabel,
  rupiah,
  todayWita,
} from './format';
import { lateFine } from './payroll';

const rules = {
  late_tolerance_min: 20,
  late_step_min: 10,
  late_step_fine: 5000,
  late_absent_min: 60,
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
    [59, 20000],
    [60, null],
  ])('%i menit', (m, e) => expect(lateFine(m, rules)).toBe(e));
});

describe('durasi & status telat', () => {
  test('duration', () => {
    expect(duration(45)).toBe('45 menit');
    expect(duration(60)).toBe('1 jam');
    expect(duration(170)).toBe('2 jam 50 menit');
  });
  test('telat >= batas alpa ditulis Alpa, bukan terlambat', () => {
    expect(lateStatus(170, rules).label).toBe('Alpa');
    expect(lateStatus(170, rules).detail).toBe('Masuk 2 jam 50 menit setelah shift dimulai');
  });
  test('telat di atas toleransi memakai format jam-menit', () =>
    expect(lateStatus(45, { ...rules, late_absent_min: 120 }).label).toBe('Telat 45 menit'));
  test('dalam toleransi & tepat waktu', () => {
    expect(lateStatus(10, rules).label).toBe('Dalam toleransi');
    expect(lateStatus(0, rules).label).toBe('Tepat waktu');
  });
});

describe('label alasan verifikasi wajah', () => {
  test.each([
    'FACE_MISMATCH',
    'FACE_UNKNOWN',
    'FACE_LOW_CONFIDENCE',
    'FACE_NOT_DETECTED',
    'FACE_NOT_PROVIDED',
    'FACE_UNAVAILABLE',
  ])('%s punya label bahasa Indonesia', (code) => {
    expect(AI_REASON[code]).toBeTruthy();
    expect(AI_REASON[code]).not.toBe(code);
  });
});
