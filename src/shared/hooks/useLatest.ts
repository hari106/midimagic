import { useEffect, useRef } from 'react';

/**
 * A ref that always holds the latest value. Lets stable callbacks and
 * long-lived listeners read fresh props or state without re-subscribing.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
