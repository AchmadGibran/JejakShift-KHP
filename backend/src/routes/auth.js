'use strict';

const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/authController');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Membatasi tebakan kata sandi; percobaan yang berhasil tidak dihitung.
const loginLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  // Per IP + username: satu akun tidak bisa ditebak dari banyak IP, dan satu jaringan kedai tidak terkunci bersama.
  keyGenerator: (req) => `${req.ip}|${String(req.body?.username || '').toLowerCase().slice(0, 60)}`,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan masuk. Coba lagi dalam beberapa menit.',
      },
    }),
});

router.post('/login', loginLimiter, validate(schemas.login), controller.login);
router.get('/me', authenticate, controller.me);
router.post(
  '/change-password',
  authenticate,
  validate(schemas.changePassword),
  controller.changePassword,
);

module.exports = router;
