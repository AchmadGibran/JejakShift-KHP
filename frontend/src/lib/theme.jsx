import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeCtx = createContext({ theme: 'light', toggle() {} });
const read = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

/** Mode terang/gelap: awal mengikuti pilihan tersimpan atau pengaturan sistem (skrip di index.html mencegah kedip). */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  const toggle = useCallback(
    () =>
      setTheme((t) => {
        const next = t === 'dark' ? 'light' : 'dark';
        try {
          localStorage.setItem('khp-theme', next);
        } catch {
          /* penyimpanan tidak tersedia */
        }
        return next;
      }),
    [],
  );
  return <ThemeCtx.Provider value={{ theme, toggle }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
