'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createLimiter } = require('../lib/rateLimit');
const schemas = require('../validators/schemas');
const controller = require('../controllers/authController');

// Membatasi tebakan kata sandi; percobaan yang berhasil tidak dihitung.
// Kunci per IP + username: satu akun tidak bisa ditebak dari banyak IP, dan satu jaringan kedai tidak terkunci bersama.
const loginLimiter = createLimiter({
  name: 'login',
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) =>
    `${req.ip}|${String(req.body?.username || '')
      .toLowerCase()
      .slice(0, 60)}`,
  message: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.',
});

router.post('/login', loginLimiter, validate(schemas.login), controller.login);
router.post('/logout', controller.logout);
router.get('/me', authenticate, controller.me);
router.post('/dashboard-token', authenticate, requireRole('owner'), controller.dashboardToken);
router.post(
  '/change-password',
  authenticate,
  validate(schemas.changePassword),
  controller.changePassword,
);

module.exports = router;
