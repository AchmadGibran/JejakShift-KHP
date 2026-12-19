'use strict';

// Nilai awal aturan, seluruhnya sudah disetujui owner (docs/ATURAN.md). Owner dapat mengubahnya di menu
// Pengaturan Aturan tanpa mengubah kode. Koordinat kedai diisi owner lewat peta di menu yang sama.
// Rumus tetap (bukan opsi): denda telat = ceil((telat - toleransi) / kelipatan) x denda;
// alpa = potong 1 hari gaji + denda alpa; izin/sakit disetujui = potong 1 hari gaji tanpa denda.
module.exports = {
  late_tolerance_min: 20,
  late_step_min: 10,
  late_step_fine: 5000,
  late_absent_min: 60, // telat >= nilai ini (sudah termasuk toleransi) dicatat alpa
  rejected_leave_penalty: 25000, // denda alpa (juga izin ditolak, dan presensi tidak valid)
  checkin_window_before_min: 60,
  geofence_enabled: false,
  geofence_lat: 0.1337,
  geofence_lng: 117.4753,
  geofence_radius_m: 150,
  // Verifikasi wajah saat presensi masuk (opsional, mati bawaan). Hanya MENANDAI untuk ditinjau owner, tidak menolak.
  face_check_enabled: false,
};
