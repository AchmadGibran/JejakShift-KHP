/** Pratinjau denda keterlambatan di halaman Pengaturan (rumus sama dengan backend). */
export function lateFine(lateMinutes, r) {
  if (lateMinutes <= r.late_tolerance_min) return 0;
  const base = r.late_calc_mode === 'from_zero' ? lateMinutes : lateMinutes - r.late_tolerance_min;
  return Math.ceil(base / r.late_step_min) * r.late_step_fine;
}
