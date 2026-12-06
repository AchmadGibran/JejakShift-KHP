'use strict';

const { handler, ok } = require('../lib/http');
const rules = require('../services/rulesService');

const get = handler(async (_req, res) => ok(res, await rules.getRules()));

const update = handler(async (req, res) => ok(res, await rules.updateRules(req.user, req.body)));

module.exports = { get, update };
