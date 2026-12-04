// Nilai awal aturan. late_tolerance_min, late_step_min, late_step_fine, rejected_leave_penalty
// sudah disetujui owner; sisanya ASUMSI tim (lihat docs/ASUMSI.md) dan dapat diubah di Pengaturan.
module.exports = {
  late_tolerance_min: 20,
  late_step_min: 10,
  late_step_fine: 5000,
  late_calc_mode: 'after_tolerance', // after_tolerance | from_zero
  rejected_leave_penalty: 25000, // berlaku untuk alpa DAN izin ditolak
  absence_deduction_mode: 'daily_wage', // daily_wage | fixed
  absence_fixed_amount: 100000,
  approved_leave_deduct: false,
  approved_sick_deduct: false,
  checkin_window_before_min: 60,
  geofence_enabled: false,
  geofence_lat: 0.1337,
  geofence_lng: 117.4753,
  geofence_radius_m: 150,
};
