'use strict';

const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/chatbotController');

// Batas per pengguna (bukan per IP) agar satu kedai berbagi satu jaringan tidak saling menghambat.
const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.chatbotRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Pertanyaanmu terlalu cepat. Tunggu sebentar lalu coba lagi.',
      },
    }),
});

router.use(authenticate);

router.post('/ask', askLimiter, validate(schemas.chatAsk), controller.ask);
router.get('/history', validate(schemas.chatHistory, 'query'), controller.history);

module.exports = router;
