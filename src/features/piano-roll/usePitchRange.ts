import { useMemo } from 'react';
import type { Note } from '../../core/project/types';

/** Shows at least C3–B5, widened to fit every note, in whole octaves. Returns [low, high] MIDI. */
export function usePitchRange(notes: Note[], ghostNotes: Note[]) {
  return useMemo(() => {
    let lo = 48;
    let hi = 83;
    for (const n of [...notes, ...ghostNotes]) {
      lo = Math.min(lo, n.midi);
      hi = Math.max(hi, n.midi);
    }
    return [Math.floor(lo / 12) * 12, Math.ceil((hi + 1) / 12) * 12 - 1] as const;
  }, [notes, ghostNotes]);
}
