'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const routes = require('./routes');
const openapi = require('./openapi');
const { createLimiter, sessionOrIp } = require('./lib/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1); // berjalan di balik proxy Vercel/Render: IP klien dari X-Forwarded-For
app.disable('x-powered-by');

if (config.docsEnabled) {
  app.use(
    '/api/docs',
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve,
    swaggerUi.setup(openapi),
  );
}

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) =>
      !origin || config.corsOrigins.includes(origin)
        ? callback(null, true)
        : callback(new Error('CORS_NOT_ALLOWED')),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  }),
);
// Presensi masuk membawa foto selfie (base64, ±40 KB setelah dikecilkan); rute lain tetap dibatasi 50 KB.
app.use('/api/v1/attendance/check-in', express.json({ limit: '400kb' }));
app.use(express.json({ limit: '50kb' }));

// Data gaji/presensi bersifat pribadi: jangan disimpan cache browser atau proxy.
app.use('/api/v1', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(
  '/api/v1',
  createLimiter({
    name: 'global',
    windowMs: 60 * 1000,
    limit: 300,
    keyGenerator: sessionOrIp,
    skip: (req) => req.path === '/health',
    message: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
  }),
);
app.use('/api/v1', routes);

app.get('/', (_req, res) =>
  res.json({ success: true, data: { name: 'khp-api', health: '/api/v1/health' } }),
);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
