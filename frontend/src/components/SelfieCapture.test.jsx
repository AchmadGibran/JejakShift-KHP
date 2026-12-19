import { afterEach, describe, expect, test, vi } from 'vitest';
import { cameraErrorMessage } from './SelfieCapture';

afterEach(() => vi.unstubAllGlobals());

describe('cameraErrorMessage', () => {
  test('izin ditolak -> petunjuk membuka izin kamera', () => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => {} } });
    expect(cameraErrorMessage({ name: 'NotAllowedError' })).toMatch(/Izin kamera ditolak/);
  });
  test('kamera dipakai aplikasi lain / tidak ada kamera', () => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => {} } });
    expect(cameraErrorMessage({ name: 'NotReadableError' })).toMatch(/dipakai aplikasi lain/);
    expect(cameraErrorMessage({ name: 'NotFoundError' })).toMatch(/tidak ditemukan/);
  });
  test('browser tanpa getUserMedia -> pesan tidak didukung', () => {
    vi.stubGlobal('navigator', {});
    expect(cameraErrorMessage(new Error('unsupported'))).toMatch(/tidak bisa membuka kamera/);
  });
});
