/**
 * Alamat dasbor Streamlit yang disematkan di menu Dasbor.
 * Token dasbor (berumur 1 jam, hanya untuk membaca data dasbor) dikirim lewat query `token`; dasbor segera
 * memindahkannya ke memori sesi dan menghapusnya dari URL. `theme` menyamakan terang/gelap dengan aplikasi ini.
 */
export function buildDashboardUrl(base, { token, theme, embed = true } = {}) {
  if (!base) return null;
  let url;
  try {
    url = new URL(base);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null; // token tidak boleh lewat HTTP biasa
  if (token) url.searchParams.set('token', token);
  if (theme === 'dark' || theme === 'light') url.searchParams.set('theme', theme);
  if (embed) url.searchParams.set('embed', 'true');
  return url.toString();
}
