'use strict';

const { handler, ok } = require('../lib/http');
const employees = require('../services/employeeService');

const list = handler(async (_req, res) => ok(res, await employees.list()));

const get = handler(async (req, res) => ok(res, await employees.get(req.params.id)));

const create = handler(async (req, res) =>
  ok(res, await employees.create(req.user, req.body), null, 201),
);

const update = handler(async (req, res) =>
  ok(res, await employees.update(req.user, req.params.id, req.body)),
);

const setActive = handler(async (req, res) => {
  ok(res, await employees.setActive(req.user, req.params.id, req.body.isActive));
});

module.exports = { list, get, create, update, setActive };
