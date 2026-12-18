'use strict';

const Joi = require('joi');
const { validation } = require('../lib/errors');

const messages = {
  'any.required': '{{#label}} wajib diisi.',
  'string.empty': '{{#label}} tidak boleh kosong.',
  'string.base': '{{#label}} harus berupa teks.',
  'string.min': '{{#label}} minimal {{#limit}} karakter.',
  'string.max': '{{#label}} maksimal {{#limit}} karakter.',
  'string.pattern.base': '{{#label}} formatnya tidak sesuai.',
  'number.base': '{{#label}} harus berupa angka.',
  'number.integer': '{{#label}} harus bilangan bulat.',
  'number.min': '{{#label}} minimal {{#limit}}.',
  'number.max': '{{#label}} maksimal {{#limit}}.',
  'number.positive': '{{#label}} harus lebih dari 0.',
  'any.only': '{{#label}} berisi nilai yang tidak diizinkan.',
  'object.unknown': '{{#label}} tidak dikenal.',
  'array.base': '{{#label}} harus berupa daftar.',
  'array.min': '{{#label}} minimal {{#limit}} data.',
  'array.max': '{{#label}} terlalu banyak (maksimal {{#limit}}).',
};

const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const { value, error } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
      messages,
      errors: { wrap: { label: false } },
    });
    if (error) {
      const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
      return next(validation(details[0]?.message || 'Data tidak valid.', details));
    }
    req[source] = value;
    return next();
  };

module.exports = { validate, Joi };
