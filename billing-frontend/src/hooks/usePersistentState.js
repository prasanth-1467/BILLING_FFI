import { useState, useEffect } from 'react';

/**
 * usePersistentState
 * Like useState, but keeps the value in localStorage so it survives
 * page navigation and reloads. Pass `enabled = false` (e.g. in edit mode)
 * to behave like standard useState without reading or writing localStorage.
 */
export default function usePersistentState(key, defaultValue, enabled = true) {
  const [state, setState] = useState(() => {
    if (!enabled) return defaultValue;
    try {
      const stored = window.localStorage.getItem(key);
      if (stored === null) return defaultValue;
      return JSON.parse(stored);
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    if (!enabled) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore write errors (e.g., storage full or disabled)
    }
  }, [key, state, enabled]);

  return [state, setState];
}

