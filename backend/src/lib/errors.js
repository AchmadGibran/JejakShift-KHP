'use strict';

class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

module.exports = {
  AppError,
  validation: (message, details) => new AppError(400, 'VALIDATION_ERROR', message, details),
  unauthenticated: (m = 'Silakan masuk terlebih dahulu.') =>
    new AppError(401, 'UNAUTHENTICATED', m),
  forbidden: (m = 'Kamu tidak punya akses ke fitur ini.') => new AppError(403, 'FORBIDDEN', m),
  notFound: (m = 'Data tidak ditemukan.') => new AppError(404, 'NOT_FOUND', m),
  conflict: (code, m) => new AppError(409, code, m),
  unprocessable: (code, m) => new AppError(422, code, m),
};
