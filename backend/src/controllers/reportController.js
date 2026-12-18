'use strict';

const { handler, ok } = require('../lib/http');
const { toCsv } = require('../lib/csv');
const reports = require('../services/reportService');

const sendCsv = (res, { filename, rows, columns }) => {
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
  });
  res.send(toCsv(rows, columns));
};

const attendanceCsv = handler(async (req, res) =>
  sendCsv(res, await reports.attendance(req.query.month)),
);
const requestsCsv = handler(async (req, res) =>
  sendCsv(res, await reports.requests(req.query.month)),
);
const payrollCsv = handler(async (req, res) =>
  sendCsv(res, await reports.payroll(req.query.month)),
);

const dashboard = handler(async (req, res) => ok(res, await reports.dashboard(req.query.months)));

module.exports = { attendanceCsv, requestsCsv, payrollCsv, dashboard };
