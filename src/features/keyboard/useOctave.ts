import { useCallback, useState } from 'react';

const MIN_BASE = 24;
const MAX_BASE = 96;

/** The lowest note of the computer-keyboard shortcuts, moved in octaves. */
export function useOctave(initial = 60) {
  const [baseMidi, setBaseMidi] = useState(initial);
  const shiftOctave = useCallback(
    (delta: number) => setBaseMidi((b) => Math.min(MAX_BASE, Math.max(MIN_BASE, b + delta * 12))),
    [],
  );
  return { baseMidi, shiftOctave };
}
