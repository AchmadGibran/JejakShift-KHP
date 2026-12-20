'use strict';

const config = require('../config');
const { query } = require('../db/pool');
const { handler } = require('../lib/http');
const ai = require('../services/aiService');

/** Status layanan. Dipakai frontend saat memuat (server gratis bisa "tidur") dan oleh pemantau uptime. */
const check = handler(async (_req, res) => {
  let db = 'down';
  try {
    await query('SELECT 1');
    db = 'up';
  } catch {
    // dilaporkan sebagai "down" pada respons
  }
  const { gatewayBaseUrl, gatewayKey, gatewayModel } = config.chatbot;
  const gatewayOn = Boolean(gatewayBaseUrl && gatewayKey && gatewayModel);
  const healthy = db === 'up';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      status: healthy ? 'ok' : 'degraded',
      db,
      ai: await ai.health(),
      chatbot: gatewayOn ? 'gateway' : config.chatbot.geminiKey ? 'gemini' : 'faq',
      demo: config.demoMode,
      time: new Date().toISOString(),
    },
  });
});

module.exports = { check };
