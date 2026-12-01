import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

// Loads data when the screen is focused (so lists refresh after saving or editing elsewhere).
// Pass every value the loader reads in `deps`. Stale responses are ignored.
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string }>({ loading: true });
  const latest = useRef(0);

  const load = useCallback(() => {
    const run = ++latest.current;
    setState((s) => ({ data: s.data, loading: true }));
    loader().then(
      (data) => run === latest.current && setState({ data, loading: false }),
      (err: Error) => run === latest.current && setState((s) => ({ data: s.data, loading: false, error: err.message })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { ...state, reload: load };
}
