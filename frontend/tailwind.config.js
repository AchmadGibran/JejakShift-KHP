/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        // Identitas "Hitam Putih": netral murni + satu aksen hijau kopi untuk aksi utama & status.
        ink: '#000000',
        paper: '#ffffff',
        line: '#d4d4d4',
        mute: '#6b6b6b',
        wash: '#f4f4f4',
        accent: { DEFAULT: '#2d6a4f', dark: '#1f4d38', soft: '#e3efe8' },
        warn: { DEFAULT: '#9a5b00', soft: '#fdf0d8' },
        danger: { DEFAULT: '#b3261e', soft: '#fbe7e5' },
      },
    },
  },
  plugins: [],
};
