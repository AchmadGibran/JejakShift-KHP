import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from './api';

/** Memuat data async dengan status loading/error + reload. `fn` harus stabil (dibungkus useCallback) agar tidak memuat ulang terus-menerus. */
export function useAsync(fn) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const run = useCallback(() => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    return fn().then(
      (data) => id === seq.current && setState({ data, error: null, loading: false }),
      (e) => id === seq.current && setState({ data: null, error: errorMessage(e), loading: false }),
    );
  }, [fn]);
  useEffect(() => {
    run();
  }, [run]);
  return { ...state, reload: run };
}
