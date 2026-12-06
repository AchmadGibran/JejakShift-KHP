'use strict';

const router = require('express').Router();
const config = require('../config');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createLimiter } = require('../lib/rateLimit');
const schemas = require('../validators/schemas');
const controller = require('../controllers/chatbotController');

// Batas per pengguna (bukan per IP) agar karyawan yang berbagi satu jaringan kedai tidak saling menghambat.
const askLimiter = createLimiter({
  name: 'chatbot',
  windowMs: 60 * 1000,
  limit: config.chatbot.rateLimit,
  keyGenerator: (req) => req.user.id,
  message: 'Pertanyaanmu terlalu cepat. Tunggu sebentar lalu coba lagi.',
});

router.use(authenticate);

router.post('/ask', askLimiter, validate(schemas.chatAsk), controller.ask);
router.get('/history', validate(schemas.chatHistory, 'query'), controller.history);

module.exports = router;
