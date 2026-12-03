'use strict';

const { handler, ok } = require('../lib/http');
const chatbot = require('../services/chatbotService');

const ask = handler(async (req, res) => ok(res, await chatbot.ask(req.user, req.body)));

const history = handler(async (req, res) =>
  ok(res, await chatbot.history(req.user, req.query.sessionId)),
);

module.exports = { ask, history };
