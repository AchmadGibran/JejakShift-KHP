'use strict';

const { handler, ok } = require('../lib/http');
const {
  setSessionCookie,
  clearSessionCookie,
  readToken,
  ensureDeviceId,
} = require('../middleware/auth');
const authService = require('../services/authService');

const login = handler(async (req, res) => {
  const { token, user } = await authService.login(req.body.username, req.body.password);
  setSessionCookie(res, token);
  ensureDeviceId(req, res);
  // Token tetap dikirim untuk klien API (Swagger/Postman). Frontend memakai cookie httpOnly.
  ok(res, { token, user });
});

const logout = handler(async (req, res) => {
  await authService.logout(readToken(req).token);
  clearSessionCookie(res);
  ok(res, { loggedOut: true });
});

const me = handler(async (req, res) => ok(res, await authService.profile(req.user.id)));

const changePassword = handler(async (req, res) => {
  const token = await authService.changePassword(req.user, req.body);
  setSessionCookie(res, token); // sesi perangkat ini diperbarui, sesi di perangkat lain berakhir
  ok(res, { changed: true });
});

module.exports = { login, logout, me, changePassword };
