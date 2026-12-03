import axios from 'axios';

const TOKEN_KEY = 'khp_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1',
  timeout: 30000,
});

api.interceptors.request.use((cfg) => {
  const t = tokenStore.get();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      tokenStore.clear();
      window.dispatchEvent(new Event('khp:logout'));
    }
    return Promise.reject(err);
  },
);

/** Pesan galat ramah pengguna dari respons API / jaringan. */
export function errorMessage(e) {
  const m = e?.response?.data?.error?.message;
  if (m) return m;
  if (e?.code === 'ECONNABORTED') return 'Server terlalu lama merespons. Coba lagi sebentar.';
  if (e?.request && !e?.response)
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.';
  return 'Terjadi kesalahan. Coba lagi.';
}

export const fieldErrors = (e) =>
  Object.fromEntries((e?.response?.data?.error?.details || []).map((d) => [d.field, d.message]));

export const get = async (url, params) => (await api.get(url, { params })).data;
export const send = async (method, url, data) => (await api({ method, url, data })).data;

export async function downloadFile(url, params, filename) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
