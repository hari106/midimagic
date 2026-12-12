import { useEffect, useState } from 'react';
import type { Action } from '@core/project/project';
import type { Project, Track } from '@core/project/types';
import { useLatest } from '@shared/hooks/useLatest';
import { engine } from './engine';
import { INSTRUMENTS } from './instruments';

interface Options {
  audioReady: boolean;
  /** Every track that should sound, including any preview tracks. */
  tracks: Track[];
  /** The saved song, used to check whether a fallback is still relevant. */
  project: Project;
  /** The track live notes play into. */
  liveTrackId: string;
  dispatch: (a: Action) => void;
}

/**
 * Keeps one engine channel per track, with its instrument and mix, and routes
 * live notes to the selected track. Reports while samples are loading, and
 * explains when an instrument couldn't load and fell back to another.
 */
export function useTrackChannels({ audioReady, tracks, project, liveTrackId, dispatch }: Options) {
  const [loading, setLoading] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const projectRef = useLatest(project);

  useEffect(() => {
    if (!audioReady) return;
    const ids = new Set(tracks.map((t) => t.id));
    for (const id of engine.trackIds()) if (!ids.has(id)) engine.removeTrack(id);
    for (const t of tracks) {
      engine.setTrackMix(t.id, t);
      if (engine.instrumentOf(t.id) === t.instrument) continue;
      setLoading((n) => n + 1);
      engine.setTrackInstrument(t.id, t.instrument).then((used) => {
        setLoading((n) => n - 1);
        // Only report a fallback if the user hasn't picked something else meanwhile.
        const current = projectRef.current.tracks.find((x) => x.id === t.id);
        if (used !== t.instrument && current?.instrument === t.instrument) {
          dispatch({ type: 'updateTrack', trackId: t.id, patch: { instrument: used } });
          const from = INSTRUMENTS.find((i) => i.id === t.instrument)?.label;
          const to = INSTRUMENTS.find((i) => i.id === used)?.label;
          setNotice(`Couldn't load ${from} samples, so ${t.name} switched to ${to}.`);
        }
      });
    }
  }, [audioReady, tracks, projectRef, dispatch]);

  useEffect(() => engine.setLiveTrack(liveTrackId), [liveTrackId]);

  return { loading: loading > 0, notice, dismissNotice: () => setNotice(null) };
}
