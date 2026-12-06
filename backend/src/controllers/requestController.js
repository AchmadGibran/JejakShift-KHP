'use strict';

const { handler, ok } = require('../lib/http');
const requests = require('../services/requestService');

const create = handler(async (req, res) =>
  ok(res, await requests.create(req.user, req.body), null, 201),
);

/** Batas kasbon karyawan yang sedang masuk (ditampilkan di formulir pengajuan). */
const kasbonLimit = handler(async (req, res) => ok(res, await requests.kasbonLimit(req.user)));

const list = handler(async (req, res) => {
  const items = await requests.list(req.user, req.query);
  ok(res, items, { count: items.length });
});

const decide = handler(async (req, res) =>
  ok(res, await requests.decide(req.user, req.params.id, req.body)),
);

const cancel = handler(async (req, res) => ok(res, await requests.cancel(req.user, req.params.id)));

module.exports = { create, list, kasbonLimit, decide, cancel };
