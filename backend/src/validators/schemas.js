'use strict';

const { Joi } = require('../middleware/validate');
const T = require('../lib/time');

const date = (label) =>
  Joi.string()
    .label(label)
    .custom((v, h) =>
      T.isValidDate(v) ? v : h.message('{{#label}} bukan tanggal yang valid (YYYY-MM-DD).'),
    );
const month = Joi.string()
  .label('Bulan')
  .custom((v, h) => (T.isMonth(v) ? v : h.message('{{#label}} harus berformat YYYY-MM.')));
const uuid = (l) =>
  Joi.string()
    .guid({ version: 'uuidv4' })
    .label(l)
    .messages({ 'string.guid': '{{#label}} tidak valid.' });
const coord = {
  lat: Joi.number().min(-90).max(90).label('Lintang'),
  lng: Joi.number().min(-180).max(180).label('Bujur'),
  accuracy: Joi.number().min(0).max(100000).label('Akurasi'),
};

exports.login = Joi.object({
  username: Joi.string().trim().max(60).required().label('Username'),
  password: Joi.string().max(200).required().label('Kata sandi'),
});
exports.changePassword = Joi.object({
  currentPassword: Joi.string().required().label('Kata sandi lama'),
  newPassword: Joi.string().min(8).max(100).required().label('Kata sandi baru'),
});
exports.monthQuery = Joi.object({
  month: month.optional(),
  employeeId: uuid('Karyawan').optional(),
});
exports.dashboardQuery = Joi.object({
  months: Joi.number().integer().min(1).max(12).default(4).label('Jumlah bulan'),
});
exports.monthRequired = Joi.object({ month: month.required() });
exports.idParam = Joi.object({ id: uuid('ID').required() });
exports.employeeIdParam = Joi.object({ employeeId: uuid('Karyawan').required() });

const person = {
  name: Joi.string().trim().min(2).max(80).label('Nama'),
  dailyWage: Joi.number().integer().min(0).max(10000000).label('Gaji harian'),
  phone: Joi.string().trim().allow('', null).max(30).label('Telepon'),
};
exports.employeeCreate = Joi.object({
  ...person,
  name: person.name.required(),
  dailyWage: person.dailyWage.required(),
  username: Joi.string()
    .trim()
    .lowercase()
    .pattern(/^[a-z0-9._-]{3,30}$/)
    .required()
    .label('Username'),
  password: Joi.string().min(8).max(100).required().label('Kata sandi'),
});
exports.employeeUpdate = Joi.object({
  ...person,
  password: Joi.string().min(8).max(100).label('Kata sandi'),
}).min(1);
exports.activePatch = Joi.object({ isActive: Joi.boolean().required().label('Status aktif') });

const time = Joi.string()
  .pattern(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/)
  .messages({ 'string.pattern.base': '{{#label}} harus berformat HH:MM.' });
exports.shift = Joi.object({
  name: Joi.string().trim().min(2).max(40).required().label('Nama shift'),
  startTime: time.required().label('Jam mulai'),
  endTime: time.required().label('Jam selesai'),
  // Diabaikan: server menentukannya dari jam mulai & selesai. Tetap diterima demi klien lama.
  crossesMidnight: Joi.boolean().optional(),
});
exports.scheduleQuery = Joi.object({
  month: month.required(),
  employeeId: uuid('Karyawan').optional(),
});
exports.scheduleBulk = Joi.array()
  .items(
    Joi.object({
      userId: uuid('Karyawan').required(),
      date: date('Tanggal').required(),
      shiftId: uuid('Shift').allow(null).required(),
    }),
  )
  .min(1)
  .max(1000)
  .label('Jadwal');

// Foto selfie opsional untuk verifikasi wajah: JPEG base64 yang sudah dikecilkan di ponsel (±40 KB).
// Tidak pernah disimpan; hanya diteruskan ke layanan AI untuk dicocokkan.
const SELFIE_MAX_CHARS = 300000;
exports.SELFIE_MAX_CHARS = SELFIE_MAX_CHARS;
exports.checkin = Joi.object({
  ...coord,
  selfie: Joi.string()
    .max(SELFIE_MAX_CHARS)
    .pattern(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/)
    .label('Foto'),
}).default({});
exports.checkout = Joi.object(coord).default({});
const hm = Joi.string()
  .pattern(/^([01]\d|2[0-3]):[0-5]\d$/)
  .messages({ 'string.pattern.base': '{{#label}} harus berformat HH:MM.' });
exports.manualAttendance = Joi.object({
  userId: uuid('Karyawan').required(),
  workDate: date('Tanggal').required(),
  checkInTime: hm.required().label('Jam masuk'),
  checkOutTime: hm.allow('', null).label('Jam keluar'),
  note: Joi.string().trim().min(3).max(300).required().label('Alasan koreksi'),
});
exports.finalize = Joi.object({ month: month.required() });
exports.review = Joi.object({
  review: Joi.string().valid('valid', 'invalid').required().label('Hasil tinjauan'),
  note: Joi.string().trim().allow('', null).max(300).label('Catatan'),
});

exports.requestCreate = Joi.object({
  type: Joi.string().valid('izin', 'sakit', 'kasbon').required().label('Jenis pengajuan'),
  startDate: date('Tanggal mulai'),
  endDate: date('Tanggal selesai'),
  reason: Joi.string().trim().min(3).max(300).required().label('Alasan'),
  amount: Joi.number().integer().positive().max(100000000).label('Nominal kasbon'),
});
exports.requestQuery = Joi.object({
  status: Joi.string().valid('pending', 'approved', 'rejected', 'cancelled'),
  type: Joi.string().valid('izin', 'sakit', 'kasbon'),
  month: month.optional(),
});
exports.decision = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required().label('Keputusan'),
  note: Joi.string().trim().allow('', null).max(300).label('Catatan'),
  deductMonth: month.optional(),
});

exports.rules = Joi.object({
  late_tolerance_min: Joi.number().integer().min(0).max(240),
  late_step_min: Joi.number().integer().min(1).max(240),
  late_step_fine: Joi.number().integer().min(0).max(10000000),
  late_absent_min: Joi.number().integer().min(1).max(1440),
  rejected_leave_penalty: Joi.number().integer().min(0).max(10000000),
  checkin_window_before_min: Joi.number().integer().min(0).max(480),
  geofence_enabled: Joi.boolean(),
  geofence_lat: Joi.number().min(-90).max(90),
  geofence_lng: Joi.number().min(-180).max(180),
  geofence_radius_m: Joi.number().integer().min(10).max(100000),
  face_check_enabled: Joi.boolean(),
}).min(1);

exports.chatAsk = Joi.object({
  sessionId: uuid('Sesi').optional(),
  message: Joi.string().trim().min(1).max(500).required().label('Pesan'),
});
exports.chatHistory = Joi.object({ sessionId: uuid('Sesi').optional() });

exports.dayParams = Joi.object({
  id: uuid('Karyawan').required(),
  date: date('Tanggal').required(),
});
exports.daySet = Joi.object({
  status: Joi.string().valid('hadir', 'izin', 'sakit', 'alpa', 'libur').required().label('Status'),
  shiftId: uuid('Shift').optional(),
  checkInTime: hm
    .when('status', { is: 'hadir', then: hm.required(), otherwise: Joi.any().strip() })
    .label('Jam masuk'),
  checkOutTime: hm.allow('', null).label('Jam keluar'),
  note: Joi.string().trim().min(3).max(300).required().label('Alasan'),
});
exports.scheduleApply = Joi.object({
  userIds: Joi.alternatives()
    .try(Joi.string().valid('all'), Joi.array().items(uuid('Karyawan')).min(1).max(50))
    .required()
    .label('Karyawan'),
  from: date('Dari tanggal').required(),
  to: date('Sampai tanggal').required(),
  weekdays: Joi.array()
    .items(Joi.number().integer().min(0).max(6))
    .unique()
    .min(1)
    .default([0, 1, 2, 3, 4, 5, 6])
    .label('Hari'),
  shiftId: uuid('Shift').allow(null).required(),
  overwrite: Joi.boolean().default(true),
});
exports.shiftActive = Joi.object({
  isActive: Joi.boolean().required(),
  clearFuture: Joi.boolean().default(false),
});
