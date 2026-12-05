require('dotenv').config();
const crypto = require('crypto');

const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);
const isProd = process.env.NODE_ENV === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET wajib diisi di produksi.');
  jwtSecret = crypto.randomBytes(48).toString('hex'); // sementara, token tidak bertahan setelah restart
  console.warn('[config] JWT_SECRET kosong — memakai rahasia acak sementara (hanya untuk pengembangan).');
}

if (isProd && jwtSecret.length < 32) throw new Error('JWT_SECRET produksi minimal 32 karakter.');

module.exports = {
  isProd,
  docsEnabled: !isProd || process.env.ENABLE_DOCS === 'true', // Swagger disembunyikan di produksi
  port: int(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret,
  jwtExpiresIn: '8h',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  demoMode: String(process.env.DEMO_MODE ?? (isProd ? 'false' : 'true')) === 'true',
  demoPassword: process.env.DEMO_PASSWORD,
  aiMode: process.env.AI_MODE === 'remote' ? 'remote' : 'stub',
  aiServiceUrl: (process.env.AI_SERVICE_URL || '').replace(/\/$/, ''),
  aiTimeoutMs: 3000,
  geminiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  chatbotTimeoutMs: int(process.env.CHATBOT_TIMEOUT_MS, 15000),
  chatbotRateLimit: int(process.env.CHATBOT_RATE_LIMIT, 10),
};
