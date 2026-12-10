'use strict';

const { AppError } = require('../lib/errors');

const send = (res, status, code, message, details) =>
  res
    .status(status)
    .json({ success: false, error: { code, message, ...(details ? { details } : {}) } });

const notFoundHandler = (_req, res) => send(res, 404, 'NOT_FOUND', 'Alamat tidak ditemukan.');

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) return send(res, err.status, err.code, err.message, err.details);
  if (err.type === 'entity.parse.failed')
    return send(res, 400, 'VALIDATION_ERROR', 'Format JSON tidak valid.');
  if (err.type === 'entity.too.large')
    return send(res, 413, 'PAYLOAD_TOO_LARGE', 'Data yang dikirim terlalu besar.');
  if (err.message === 'CORS_NOT_ALLOWED')
    return send(res, 403, 'FORBIDDEN', 'Origin tidak diizinkan.');
  console.error('[error]', err); // stack hanya di log server
  return send(res, 500, 'INTERNAL', 'Terjadi kesalahan pada server. Coba lagi sebentar.');
}

module.exports = { notFoundHandler, errorHandler };
