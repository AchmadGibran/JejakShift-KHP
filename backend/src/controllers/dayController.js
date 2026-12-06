'use strict';

const { handler, ok } = require('../lib/http');
const dayService = require('../services/dayService');

/** Rincian satu bulan untuk satu karyawan (jadwal, presensi, penetapan owner, gaji harian). */
const monthDetail = handler(async (req, res) => {
  ok(res, await dayService.monthDetail(req.params.id, req.query.month));
});

const setDay = handler(async (req, res) => {
  ok(res, await dayService.setDay(req.user, req.params.id, req.params.date, req.body));
});

module.exports = { monthDetail, setDay };
