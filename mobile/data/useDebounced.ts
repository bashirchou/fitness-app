import { useEffect, useState } from 'react';

// Returns `value` only after it has stopped changing for `ms` milliseconds.
// Used so typing in a search box sends one request when you pause, not one per keystroke.
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
