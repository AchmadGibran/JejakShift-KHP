'use strict';

const { handler, ok } = require('../lib/http');
const schedules = require('../services/scheduleService');

const list = handler(async (req, res) => ok(res, await schedules.list(req.user, req.query)));

const bulkUpdate = handler(async (req, res) =>
  ok(res, await schedules.bulkUpdate(req.user, req.body)),
);

const apply = handler(async (req, res) => ok(res, await schedules.apply(req.user, req.body)));

module.exports = { list, bulkUpdate, apply };
