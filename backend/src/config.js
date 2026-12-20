'use strict';

require('dotenv').config();
const crypto = require('crypto');

const int = (value, fallback) => {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const list = (value, fallback) =>
  (value || fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
// Sertifikat PEM dari variabel lingkungan sering ditulis dengan "\n" literal (satu baris).
const pem = (value) => (value ? value.replace(/\\n/g, '\n').trim() : undefined);

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';
const isTest = env === 'test';
const isServerless = Boolean(process.env.VERCEL);

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET wajib diisi di produksi.');
  jwtSecret = crypto.randomBytes(48).toString('hex'); // sementara: sesi hilang setiap server dinyalakan ulang
  console.warn(
    '[config] JWT_SECRET kosong, memakai rahasia acak sementara (hanya untuk pengembangan).',
  );
}
if (isProd && jwtSecret.length < 32) throw new Error('JWT_SECRET produksi minimal 32 karakter.');

module.exports = {
  env,
  isProd,
  isTest,
  isServerless,
  port: int(process.env.PORT, 4000),
  docsEnabled: !isProd || process.env.ENABLE_DOCS === 'true', // Swagger disembunyikan di produksi

  db: {
    url: process.env.DATABASE_URL,
    // Supabase memakai CA sendiri. Isi DATABASE_CA_CERT (isi berkas .crt dari dasbor Supabase) agar sertifikat
    // diverifikasi penuh. DATABASE_SSL=no-verify hanya untuk darurat: koneksi tetap terenkripsi, tanpa verifikasi.
    caCert: pem(process.env.DATABASE_CA_CERT),
    sslMode: process.env.DATABASE_SSL || 'auto', // auto | no-verify | disable
    // Fungsi serverless membuka banyak instans; jumlah koneksi per instans dibuat kecil.
    poolMax: int(process.env.DB_POOL_MAX, isServerless ? 3 : 10),
    idleTimeoutMs: isServerless ? 5000 : 30000,
  },

  auth: {
    jwtSecret,
    jwtExpiresIn: '8h',
    sessionMaxAgeMs: 8 * 3600 * 1000,
    cookieName: 'khp_session',
    // Strict: cookie hanya dikirim bila halaman dan API satu situs (rewrite /api di Vercel atau proxy Vite).
    cookieSameSite: process.env.COOKIE_SAMESITE || 'strict',
    cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd,
  },

  corsOrigins: list(process.env.CORS_ORIGINS, 'http://localhost:5173'),
  // Penyimpanan hitungan rate limit: memori (satu proses) atau database (dibagi antar-instans serverless).
  rateLimitStore: process.env.RATE_LIMIT_STORE || (isProd ? 'db' : 'memory'),

  demoMode: String(process.env.DEMO_MODE ?? (isProd ? 'false' : 'true')) === 'true',
  demoPassword: process.env.DEMO_PASSWORD,

  ai: {
    mode: process.env.AI_MODE === 'remote' ? 'remote' : 'stub',
    serviceUrl: (process.env.AI_SERVICE_URL || '').replace(/\/$/, ''),
    timeoutMs: 3000,
    // Verifikasi wajah: model hanya mengenal akun berikut (username = label wajah). Akun lain dilewati.
    faceLabels: (process.env.FACE_LABELS || 'apridho,gibran,taroqi')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    faceTimeoutMs: int(process.env.FACE_TIMEOUT_MS, 8000),
  },

  chatbot: {
    // Gateway AI kompatibel OpenAI (penyedia pertama bila ketiganya diisi). Kunci hanya di server.
    gatewayBaseUrl: process.env.AI_GATEWAY_BASE_URL,
    gatewayKey: process.env.AI_GATEWAY_API_KEY,
    gatewayModel: process.env.AI_GATEWAY_MODEL,
    geminiKey: process.env.GEMINI_API_KEY,
    // gemini-2.0-flash sudah dimatikan Google (1 Juni 2026). Ganti lewat GEMINI_MODEL bila perlu.
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
    timeoutMs: int(process.env.CHATBOT_TIMEOUT_MS, 15000),
    rateLimit: int(process.env.CHATBOT_RATE_LIMIT, 10),
  },
};
