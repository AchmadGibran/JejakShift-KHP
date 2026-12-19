'use strict';

// Penandaan presensi mencurigakan. Heuristik — BUKAN deteksi fake GPS yang pasti.
const config = require('../config');
const { haversineKm } = require('../lib/geo');

/** Stub berbasis aturan; bentuk respons identik dengan kontrak layanan AI (handoff 03-D). */
function analyzeStub(req, opts = {}) {
  const reasons = [];
  if (req.accuracyM != null && req.accuracyM > 100) reasons.push('LOW_ACCURACY');
  const p = req.previous;
  if (p && p.lat != null && p.lng != null && req.lat != null && req.lng != null) {
    const hours = (new Date(req.checkInAt) - new Date(p.checkInAt)) / 3600000;
    const km = haversineKm(p.lat, p.lng, req.lat, req.lng);
    if (hours > 0 && km > 0.5 && km / hours > 120) reasons.push('IMPOSSIBLE_SPEED');
  }
  if (Math.abs(new Date(req.checkInAt) - new Date(req.shiftStart)) > 3 * 3600000)
    reasons.push('UNUSUAL_TIME');
  const g = opts.geofence;
  if (
    g?.enabled &&
    req.lat != null &&
    haversineKm(g.lat, g.lng, req.lat, req.lng) * 1000 > g.radiusM
  ) {
    reasons.push('OUTSIDE_GEOFENCE');
  }
  return {
    attendanceId: req.attendanceId,
    isSuspicious: reasons.length > 0,
    score: Math.min(0.99, Math.round(reasons.length * 45) / 100),
    reasons,
    modelVersion: 'stub-v1',
  };
}

async function post(url, body, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function analyzeRemote(req, opts = {}) {
  const url = `${config.ai.serviceUrl}/v1/attendance/anomaly`;
  // Pengaturan geofence ikut dikirim agar layanan AI memakai titik & radius kedai yang sama.
  const body = opts.geofence ? { ...req, geofence: opts.geofence } : req;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await post(url, body, config.ai.timeoutMs);
      if (res.status === 422) throw new Error('INVALID_INPUT');
      if (res.ok) return await res.json();
      // 5xx: coba sekali lagi
    } catch (e) {
      if (e.name === 'AbortError' || e.message === 'INVALID_INPUT') throw e; // timeout/input salah: jangan ulang
    }
  }
  throw new Error('AI_DOWN');
}

/** Selalu mengembalikan {status, result?, message?}; tidak pernah melempar (presensi tidak boleh gagal). */
async function analyze(req, opts) {
  try {
    const result =
      config.ai.mode === 'remote' ? await analyzeRemote(req, opts) : analyzeStub(req, opts);
    return { status: 'ok', result };
  } catch {
    return {
      status: 'unavailable',
      message:
        'Presensi tersimpan, tetapi belum dianalisis (layanan analisis sedang tidak tersedia).',
    };
  }
}

async function health() {
  if (config.ai.mode !== 'remote') return 'stub';
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2000);
    const res = await fetch(`${config.ai.serviceUrl}/health`, { signal: ctl.signal });
    clearTimeout(t);
    return res.ok ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

// Kode alasan layanan wajah -> kode alasan aplikasi (ditampilkan ke owner lewat label di frontend).
const FACE_REASON = {
  NO_FACE_DETECTED: 'FACE_NOT_DETECTED',
  UNKNOWN_FACE: 'FACE_UNKNOWN',
  LOW_CONFIDENCE: 'FACE_LOW_CONFIDENCE',
  EMPLOYEE_MISMATCH: 'FACE_MISMATCH',
};
const FACE_UNAVAILABLE_MESSAGE =
  'Presensi tersimpan, tetapi wajah belum diverifikasi (layanan verifikasi sedang tidak tersedia).';

/** Kode alasan aplikasi untuk hasil verifikasi yang tidak cocok; null bila cocok. */
const faceReasonOf = (result) =>
  result.isMatch ? null : FACE_REASON[result.reason] || 'FACE_MISMATCH';

/**
 * Mencocokkan foto selfie dengan akun yang presensi. Tidak pernah melempar dan tidak mengulang (panggilan berat).
 * Foto hanya diteruskan ke layanan AI, tidak disimpan dan tidak dicatat di log.
 * Mengembalikan {status:'ok', result} | {status:'invalid'|'unavailable', message}.
 */
async function verifyFace({ attendanceId, expectedEmployeeId, imageBase64 }) {
  if (config.ai.mode !== 'remote')
    return { status: 'unavailable', message: FACE_UNAVAILABLE_MESSAGE };
  try {
    const res = await post(
      `${config.ai.serviceUrl}/v1/attendance/face-verify`,
      { attendanceId, expectedEmployeeId, imageBase64 },
      config.ai.faceTimeoutMs,
    );
    if (res.status === 422) return { status: 'invalid', message: 'Foto tidak dapat dibaca.' };
    if (!res.ok) return { status: 'unavailable', message: FACE_UNAVAILABLE_MESSAGE };
    const body = await res.json();
    return {
      status: 'ok',
      result: {
        isMatch: body.isMatch === true,
        confidence: Math.max(0, Math.min(1, Number(body.confidence) || 0)),
        reason: String(body.reason || ''),
        modelVersion: String(body.modelVersion || ''),
      },
    };
  } catch {
    return { status: 'unavailable', message: FACE_UNAVAILABLE_MESSAGE };
  }
}

module.exports = { analyze, analyzeStub, health, verifyFace, faceReasonOf };
