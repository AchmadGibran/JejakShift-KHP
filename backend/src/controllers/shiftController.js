'use strict';

const { handler, ok } = require('../lib/http');
const shifts = require('../services/shiftService');

const list = handler(async (_req, res) => ok(res, await shifts.list()));

const create = handler(async (req, res) =>
  ok(res, await shifts.create(req.user, req.body), null, 201),
);

const update = handler(async (req, res) =>
  ok(res, await shifts.update(req.user, req.params.id, req.body)),
);

const remove = handler(async (req, res) => ok(res, await shifts.remove(req.user, req.params.id)));

const setActive = handler(async (req, res) =>
  ok(res, await shifts.setActive(req.user, req.params.id, req.body)),
);

module.exports = { list, create, update, remove, setActive };
