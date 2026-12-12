import { useEffect } from 'react';
import { useLatest } from './useLatest';

/**
 * Adds a `window` event listener for the component's lifetime.
 * The handler can change every render without re-subscribing.
 */
export function useWindowEvent<K extends keyof WindowEventMap>(type: K, handler: (e: WindowEventMap[K]) => void) {
  const latest = useLatest(handler);
  useEffect(() => {
    const listener = (e: WindowEventMap[K]) => latest.current(e);
    window.addEventListener(type, listener);
    return () => window.removeEventListener(type, listener);
  }, [type, latest]);
}
