const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const routes = require('./routes');
const openapi = require('./openapi');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // di belakang proxy Render
app.disable('x-powered-by');
if (config.docsEnabled) app.use('/api/docs', helmet({ contentSecurityPolicy: false }), swaggerUi.serve, swaggerUi.setup(openapi));
app.use(helmet());
app.use(cors({
  origin: (origin, cb) => (!origin || config.corsOrigins.includes(origin) ? cb(null, true) : cb(new Error('CORS_NOT_ALLOWED'))),
  exposedHeaders: ['Content-Disposition'],
}));
app.use(express.json({ limit: '50kb' }));
// Data gaji/presensi bersifat pribadi: jangan disimpan cache browser atau proxy.
app.use('/api/v1', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api/v1', rateLimit({
  windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, skip: (req) => req.path === '/health',
  handler: (_req, res) => res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.' } }),
}));
app.use('/api/v1', routes);
app.get('/', (_req, res) => res.json({ success: true, data: { name: 'khp-api', docs: '/api/docs', health: '/api/v1/health' } }));
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
