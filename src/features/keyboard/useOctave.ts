import { useCallback, useState } from 'react';
import { MIDDLE_C, SEMITONES_PER_OCTAVE } from '@shared/music/notes';

const MIN_BASE = 24; // C1
const MAX_BASE = 96; // C7

/** The lowest note of the computer-keyboard shortcuts, moved in octaves. */
export function useOctave(initial = MIDDLE_C) {
  const [baseMidi, setBaseMidi] = useState(initial);
  const shiftOctave = useCallback(
    (delta: number) => setBaseMidi((b) => Math.min(MAX_BASE, Math.max(MIN_BASE, b + delta * SEMITONES_PER_OCTAVE))),
    [],
  );
  return { baseMidi, shiftOctave };
}
