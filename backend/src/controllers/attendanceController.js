'use strict';

const { handler, ok } = require('../lib/http');
const attendance = require('../services/attendanceService');
const { ensureDeviceId } = require('../middleware/auth');

const checkIn = handler(async (req, res) => {
  const device = { userAgent: req.headers['user-agent'], id: ensureDeviceId(req, res) };
  ok(res, await attendance.checkIn(req.user, req.body, device), null, 201);
});

const checkOut = handler(async (req, res) =>
  ok(res, await attendance.checkOut(req.user, req.body)),
);

const today = handler(async (req, res) =>
  ok(res, {
    ...(await attendance.today(req.user.id)),
    faceCheck: await attendance.faceCheckFor(req.user),
  }),
);

const list = handler(async (req, res) => {
  const { month, items } = await attendance.list(req.user, req.query);
  ok(res, items, { month, count: items.length });
});

const manual = handler(async (req, res) => {
  ok(res, await attendance.manualCorrection(req.user, req.body), null, 201);
});

const review = handler(async (req, res) => {
  ok(res, await attendance.review(req.user, req.params.id, req.body));
});

const analyze = handler(async (req, res) => ok(res, await attendance.reanalyze(req.params.id)));

module.exports = { checkIn, checkOut, today, list, manual, review, analyze };
