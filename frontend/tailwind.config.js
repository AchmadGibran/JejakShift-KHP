/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Jost', 'Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Identitas dari logo KHP: hitam dan putih. Nilai diambil dari variabel CSS (index.css) supaya mode gelap
        // cukup mengganti variabel. Warna selain netral hanya untuk status dan jenis tindakan.
        ink: 'rgb(var(--ink) / <alpha-value>)',
        paper: 'rgb(var(--paper) / <alpha-value>)',
        wash: 'rgb(var(--wash) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        mute: 'rgb(var(--mute) / <alpha-value>)',
        chrome: 'rgb(var(--chrome) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          soft: 'rgb(var(--brand-soft) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          dark: 'rgb(var(--accent-dark) / <alpha-value>)',
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
        },
        info: {
          DEFAULT: 'rgb(var(--info) / <alpha-value>)',
          soft: 'rgb(var(--info-soft) / <alpha-value>)',
        },
        warn: {
          DEFAULT: 'rgb(var(--warn) / <alpha-value>)',
          soft: 'rgb(var(--warn-soft) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
          soft: 'rgb(var(--danger-soft) / <alpha-value>)',
        },
        'on-accent': 'rgb(var(--on-accent) / <alpha-value>)',
        'on-info': 'rgb(var(--on-info) / <alpha-value>)',
        'on-warn': 'rgb(var(--on-warn) / <alpha-value>)',
        'on-danger': 'rgb(var(--on-danger) / <alpha-value>)',
      },
      // Radius bertingkat: kontrol kecil, panel sedang, lembar dialog lebih besar.
      borderRadius: { lg: '6px', xl: '8px', '2xl': '12px', '3xl': '18px' },
      // Dua tingkat bayangan: panel diam (garis saja) dan elemen yang bisa ditekan/menonjol.
      boxShadow: {
        card: 'none',
        lift: '0 1px 0 rgb(0 0 0 / .04), 0 6px 18px -10px rgb(0 0 0 / .28)',
        pop: '0 18px 48px -12px rgba(0,0,0,.38)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        pop: {
          from: { opacity: 0, transform: 'translateY(10px)' },
          to: { opacity: 1, transform: 'none' },
        },
        'toast-in': {
          from: { opacity: 0, transform: 'translateY(-8px)' },
          to: { opacity: 1, transform: 'none' },
        },
        'slide-in': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out',
        pop: 'pop .2s ease-out',
        'toast-in': 'toast-in .22s ease-out',
        'slide-in': 'slide-in .22s ease-out',
      },
    },
  },
  plugins: [],
};
