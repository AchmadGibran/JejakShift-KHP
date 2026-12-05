/** Pratinjau denda keterlambatan di halaman Pengaturan (rumus sama dengan backend). */
export function lateFine(lateMinutes, r) {
  if (lateMinutes >= r.late_absent_min) return null; // dicatat alpa, bukan denda telat
  if (lateMinutes <= r.late_tolerance_min) return 0;
  return Math.ceil((lateMinutes - r.late_tolerance_min) / r.late_step_min) * r.late_step_fine;
}
