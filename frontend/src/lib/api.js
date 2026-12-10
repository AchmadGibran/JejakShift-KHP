import axios from 'axios';

/**
 * Klien API. Sesi disimpan di cookie httpOnly yang dipasang server (tidak bisa dibaca JavaScript),
 * jadi tidak ada token di localStorage. Halaman dan API harus satu situs: di Vercel lewat rewrite `/api`,
 * di lokal lewat proxy Vite. Header X-Requested-With wajib untuk permintaan yang mengubah data (CSRF).
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 30000,
  withCredentials: true,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

export const SESSION_EXPIRED_EVENT = 'khp:session-expired';

api.interceptors.response.use(
  (response) => response,
  (err) => {
    const url = err.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/me');
    if (err.response?.status === 401 && !isAuthCall) {
      // Pesan server (mis. akun dipakai masuk di perangkat lain) ditampilkan lagi di halaman Masuk.
      const detail = err.response.data?.error?.message || null;
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail }));
    }
    return Promise.reject(err);
  },
);

/** Pesan galat ramah pengguna dari respons API / jaringan. */
export function errorMessage(e) {
  const message = e?.response?.data?.error?.message;
  if (message) return message;
  if (e?.code === 'ECONNABORTED') return 'Server terlalu lama merespons. Coba lagi sebentar.';
  if (e?.request && !e?.response)
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.';
  return 'Terjadi kesalahan. Coba lagi.';
}

/** Galat per kolom formulir: { namaKolom: pesan }. */
export const fieldErrors = (e) =>
  Object.fromEntries((e?.response?.data?.error?.details || []).map((d) => [d.field, d.message]));

export const get = async (url, params) => (await api.get(url, { params })).data;
export const send = async (method, url, data) => (await api({ method, url, data })).data;

export async function downloadFile(url, params, filename) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const link = Object.assign(document.createElement('a'), { href, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}
