/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Identitas "Hitam Putih": espresso gelap + krem hangat; hijau untuk aksi utama, biru untuk ubah/rincian,
        // kuning untuk perhatian, merah untuk hapus/tolak/bahaya.
        ink: '#17120f',
        paper: '#ffffff',
        line: '#e8dfd2',
        mute: '#75695e',
        wash: '#f7f2ea',
        brand: { DEFAULT: '#8b5e3c', soft: '#f1e6d9' },
        accent: { DEFAULT: '#1f7a5a', dark: '#165a43', soft: '#dff1e8' },
        info: { DEFAULT: '#2457c5', soft: '#e4ecfc' },
        warn: { DEFAULT: '#9a5b00', soft: '#fdf0d8' },
        danger: { DEFAULT: '#c0281f', soft: '#fde8e6' },
      },
      boxShadow: {
        card: '0 1px 2px rgba(23,18,15,.05), 0 8px 24px -12px rgba(23,18,15,.14)',
        pop: '0 20px 50px -12px rgba(23,18,15,.35)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        pop: { from: { opacity: 0, transform: 'translateY(12px) scale(.97)' }, to: { opacity: 1, transform: 'none' } },
        'toast-in': { from: { opacity: 0, transform: 'translateY(-10px)' }, to: { opacity: 1, transform: 'none' } },
        ring: { '0%': { boxShadow: '0 0 0 0 rgba(31,122,90,.45)' }, '100%': { boxShadow: '0 0 0 22px rgba(31,122,90,0)' } },
      },
      animation: { 'fade-in': 'fade-in .2s ease-out', pop: 'pop .22s ease-out', 'toast-in': 'toast-in .25s ease-out', ring: 'ring 1.8s ease-out infinite' },
    },
  },
  plugins: [],
};
