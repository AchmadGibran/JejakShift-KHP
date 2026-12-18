import { buildDashboardUrl } from './dashboardEmbed';

describe('buildDashboardUrl', () => {
  test('menambahkan token, tema, dan mode sematan', () => {
    const url = new URL(
      buildDashboardUrl('https://dasbor-khp.streamlit.app/', { token: 'abc.def', theme: 'dark' }),
    );
    expect(url.searchParams.get('token')).toBe('abc.def');
    expect(url.searchParams.get('theme')).toBe('dark');
    expect(url.searchParams.get('embed')).toBe('true');
  });
  test('tab baru tidak memakai mode sematan', () => {
    const url = new URL(
      buildDashboardUrl('https://dasbor-khp.streamlit.app', {
        token: 't',
        theme: 'light',
        embed: false,
      }),
    );
    expect(url.searchParams.has('embed')).toBe(false);
  });
  test('URL kosong atau tidak valid -> null', () => {
    expect(buildDashboardUrl('', { token: 't' })).toBeNull();
    expect(buildDashboardUrl('bukan url', { token: 't' })).toBeNull();
  });
  test('HTTP biasa ditolak agar token tidak bocor (kecuali localhost)', () => {
    expect(buildDashboardUrl('http://dasbor.example.com', { token: 't' })).toBeNull();
    expect(buildDashboardUrl('http://localhost:8501', { token: 't' })).toContain('localhost:8501');
  });
  test('tema tak dikenal diabaikan', () => {
    const url = new URL(buildDashboardUrl('https://a.streamlit.app', { theme: 'neon' }));
    expect(url.searchParams.has('theme')).toBe(false);
  });
});
