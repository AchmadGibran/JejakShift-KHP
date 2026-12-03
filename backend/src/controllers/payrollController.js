'use strict';

const { handler, ok } = require('../lib/http');
const errors = require('../lib/errors');
const time = require('../lib/time');
const payroll = require('../services/payrollService');

const monthOf = (req) => req.query.month || time.witaMonth();

/** Ringkasan seluruh karyawan pada satu bulan (tanpa rincian harian). */
const list = handler(async (req, res) => {
  const month = monthOf(req);
  const rows = await payroll.getMonth(month);
  ok(
    res,
    rows.map(({ days: _days, ...summary }) => summary),
    { month, count: rows.length },
  );
});

const detail = handler(async (req, res) => {
  const [row] = await payroll.getMonth(monthOf(req), req.params.employeeId);
  if (!row) throw errors.notFound('Karyawan tidak ditemukan.');
  ok(res, row);
});

const mine = handler(async (req, res) => {
  const [row] = await payroll.getMonth(monthOf(req), req.user.id);
  ok(res, row);
});

const assertMonthEnded = (month) => {
  if (month > time.witaMonth()) {
    const message = 'Bulan yang belum berjalan tidak bisa dikunci.';
    throw errors.validation(message, [{ field: 'month', message }]);
  }
};

const finalize = handler(async (req, res) => {
  const { month } = req.body;
  assertMonthEnded(month);
  const count = await payroll.finalizeMonth(month, req.user.id);
  ok(res, { month, finalized: true, count });
});

const reopen = handler(async (req, res) => {
  const { month } = req.body;
  assertMonthEnded(month);
  const removed = await payroll.reopenMonth(month, req.user.id);
  ok(res, { month, finalized: false, removed });
});

module.exports = { list, detail, mine, finalize, reopen };
