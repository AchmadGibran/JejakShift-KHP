'use strict';

// Dokumen OpenAPI ringkas dibangun dari tabel endpoint (selaras dengan docs/API.md).
const R = (method, path, roles, summary, tag, extra = {}) => ({
  method,
  path,
  roles,
  summary,
  tag,
  ...extra,
});
const endpoints = [
  R('get', '/health', 'publik', 'Status server, DB, dan layanan AI', 'Sistem'),
  R(
    'post',
    '/auth/login',
    'publik',
    'Masuk (username + kata sandi) -> cookie sesi httpOnly + JWT',
    'Auth',
    { body: { username: 'owner', password: '***' } },
  ),
  R('post', '/auth/logout', 'publik', 'Keluar (menghapus cookie sesi)', 'Auth'),
  R('get', '/auth/me', 'semua', 'Profil pengguna', 'Auth'),
  R('post', '/auth/change-password', 'semua', 'Ganti kata sandi', 'Auth'),
  R('get', '/employees', 'owner', 'Daftar karyawan', 'Karyawan'),
  R('post', '/employees', 'owner', 'Tambah karyawan', 'Karyawan'),
  R('get', '/employees/{id}', 'owner', 'Detail karyawan', 'Karyawan'),
  R('put', '/employees/{id}', 'owner', 'Ubah karyawan', 'Karyawan'),
  R('patch', '/employees/{id}/active', 'owner', 'Aktif/nonaktifkan karyawan', 'Karyawan'),
  R('get', '/shifts', 'semua', 'Daftar shift', 'Shift & Jadwal'),
  R('post', '/shifts', 'owner', 'Tambah shift', 'Shift & Jadwal'),
  R('put', '/shifts/{id}', 'owner', 'Ubah shift', 'Shift & Jadwal'),
  R(
    'patch',
    '/shifts/{id}/active',
    'owner',
    'Aktifkan/nonaktifkan shift (opsi kosongkan jadwal mendatang)',
    'Shift & Jadwal',
  ),
  R(
    'post',
    '/schedules/apply',
    'owner',
    'Atur jadwal massal (karyawan × rentang tanggal × hari)',
    'Shift & Jadwal',
  ),
  R(
    'get',
    '/employees/{id}/month-detail',
    'owner',
    'Rincian bulanan karyawan (jadwal, presensi, status, potongan)',
    'Karyawan',
  ),
  R(
    'put',
    '/employees/{id}/days/{date}',
    'owner',
    'Tetapkan status satu hari (hadir/izin/sakit/alpa/libur)',
    'Karyawan',
  ),
  R('get', '/requests/kasbon-limit', 'karyawan', 'Batas kasbon karyawan saat ini', 'Pengajuan'),
  R('delete', '/shifts/{id}', 'owner', 'Hapus shift', 'Shift & Jadwal'),
  R('get', '/schedules', 'semua', 'Jadwal bulanan (?month=YYYY-MM&employeeId=)', 'Shift & Jadwal'),
  R(
    'put',
    '/schedules',
    'owner',
    'Ubah jadwal massal [{userId,date,shiftId|null}]',
    'Shift & Jadwal',
  ),
  R('post', '/attendance/check-in', 'karyawan', 'Presensi masuk', 'Presensi'),
  R('post', '/attendance/check-out', 'karyawan', 'Presensi keluar', 'Presensi'),
  R('get', '/attendance/today', 'karyawan', 'Status presensi hari ini', 'Presensi'),
  R('get', '/attendance', 'semua', 'Riwayat presensi (?month=&employeeId=)', 'Presensi'),
  R(
    'post',
    '/attendance/manual',
    'owner',
    'Koreksi/isi presensi manual (alasan wajib)',
    'Presensi',
    {
      body: {
        userId: '<uuid>',
        workDate: '2026-12-01',
        checkInTime: '08:00',
        checkOutTime: '16:00',
        note: 'Ponsel karyawan mati',
      },
    },
  ),
  R('patch', '/attendance/{id}/review', 'owner', 'Tinjau penandaan: valid/invalid', 'Presensi'),
  R('post', '/attendance/{id}/analyze', 'owner', 'Analisis ulang via layanan AI', 'Presensi'),
  R('post', '/requests', 'karyawan', 'Ajukan izin/sakit/kasbon', 'Pengajuan', {
    body: { type: 'kasbon', amount: 200000, reason: 'Kebutuhan mendesak' },
  }),
  R('get', '/requests', 'semua', 'Daftar pengajuan (?status=&type=&month=)', 'Pengajuan'),
  R('patch', '/requests/{id}/decision', 'owner', 'Setujui/tolak pengajuan', 'Pengajuan', {
    body: { decision: 'approved', note: 'OK', deductMonth: '2026-12' },
  }),
  R('patch', '/requests/{id}/cancel', 'karyawan', 'Batalkan pengajuan menunggu', 'Pengajuan'),
  R('get', '/settings/rules', 'semua', 'Baca aturan potongan', 'Aturan & Gaji'),
  R('put', '/settings/rules', 'owner', 'Ubah aturan potongan', 'Aturan & Gaji'),
  R('get', '/payroll', 'owner', 'Ringkasan gaji semua karyawan (?month=)', 'Aturan & Gaji'),
  R('get', '/payroll/{employeeId}', 'owner', 'Rincian gaji + daftar hari', 'Aturan & Gaji'),
  R(
    'post',
    '/payroll/finalize',
    'owner',
    'Kunci gaji bulan yang sudah berakhir (snapshot)',
    'Aturan & Gaji',
    { body: { month: '2026-11' } },
  ),
  R('post', '/payroll/reopen', 'owner', 'Buka kunci gaji bulan', 'Aturan & Gaji', {
    body: { month: '2026-11' },
  }),
  R('get', '/me/payroll', 'karyawan', 'Slip gaji milik sendiri', 'Aturan & Gaji'),
  R('get', '/reports/attendance.csv', 'owner', 'Ekspor presensi (CSV)', 'Laporan'),
  R('get', '/reports/requests.csv', 'owner', 'Ekspor pengajuan (CSV)', 'Laporan'),
  R('get', '/reports/payroll.csv', 'owner', 'Ekspor gaji (CSV)', 'Laporan'),
  R('post', '/chatbot/ask', 'semua', 'Tanya chatbot panduan', 'Chatbot', {
    body: { message: 'Bagaimana cara ajukan kasbon?' },
  }),
  R('get', '/chatbot/history', 'semua', 'Riwayat percakapan', 'Chatbot'),
];

const paths = {};
for (const e of endpoints) {
  const params = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  (paths[e.path] ||= {})[e.method] = {
    tags: [e.tag],
    summary: `${e.summary} — peran: ${e.roles}`,
    parameters: params,
    security: e.roles === 'publik' ? [] : [{ bearerAuth: [] }, { cookieAuth: [] }],
    ...(e.body ? { requestBody: { content: { 'application/json': { example: e.body } } } } : {}),
    responses: {
      200: { description: 'Sukses: { success: true, data, meta? }' },
      ...Object.fromEntries(
        [400, 401, 403, 404, 409, 422, 429].map((c) => [
          c,
          {
            description: 'Galat',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
          },
        ]),
      ),
    },
  };
}

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'API Presensi & Potongan Gaji — Kedai Hitam Putih',
    version: '1.0.0',
    description:
      'Capstone Asah 2026 (A26-CS275). Seluruh respons: { success, data | error }. Sesi browser memakai cookie httpOnly; permintaan yang mengubah data via cookie wajib membawa header X-Requested-With: XMLHttpRequest.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { field: { type: 'string' }, message: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'khp_session' },
    },
  },
  paths,
};
