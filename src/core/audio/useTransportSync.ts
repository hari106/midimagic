import { useEffect } from 'react';
import type { Project } from '@core/project/types';
import { Transport } from './transport';

/**
 * Mirrors the song's settings onto the transport and schedules its notes.
 * Each setting has its own effect so changing one doesn't re-apply the others.
 *
 * @param view The song as it plays, including any preview tracks.
 */
export function useTransportSync(audioReady: boolean, view: Project) {
  const { bpm, metronome, lengthBars, beatsPerBar, loop, tracks } = view;

  // Settings: safe to apply before audio starts.
  useEffect(() => Transport.setBpm(bpm), [bpm]);
  useEffect(() => Transport.setMetronome(metronome), [metronome]);
  useEffect(() => Transport.setLength(lengthBars, beatsPerBar, loop), [lengthBars, beatsPerBar, loop]);

  // Notes: rescheduled whenever they or the tempo change, once audio is running.
  useEffect(() => {
    if (audioReady) Transport.schedule(tracks);
  }, [audioReady, tracks, bpm]);
}
