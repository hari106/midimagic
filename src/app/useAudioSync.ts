import { useEffect, useState } from 'react';
import { engine } from '../core/audio/engine';
import { INSTRUMENTS } from '../core/audio/instruments';
import { Transport } from '../core/audio/transport';
import type { Action } from '../core/project/project';
import type { Project } from '../core/project/types';
import { useLatest } from '../shared/hooks/useLatest';

interface Options {
  audioReady: boolean;
  /** The saved song. */
  project: Project;
  /** The song as it plays, including any preview tracks. */
  view: Project;
  /** The track live notes go to. */
  liveTrackId: string;
  dispatch: (a: Action) => void;
}

/**
 * Keeps the audio engine and transport in step with the song: one channel per
 * track with its instrument and mix, plus tempo, length, metronome and the
 * scheduled notes. Reports samples loading and instruments that fell back.
 */
export function useAudioSync({ audioReady, project, view, liveTrackId, dispatch }: Options) {
  const [loading, setLoading] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const projectRef = useLatest(project);

  useEffect(() => {
    if (!audioReady) return;
    const ids = new Set(view.tracks.map((t) => t.id));
    for (const id of engine.trackIds()) if (!ids.has(id)) engine.removeTrack(id);
    for (const t of view.tracks) {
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
  }, [audioReady, view.tracks, projectRef, dispatch]);

  useEffect(() => engine.setLiveTrack(liveTrackId), [liveTrackId]);
  useEffect(() => Transport.setMetronome(project.metronome), [project.metronome]);
  useEffect(() => Transport.setBpm(project.bpm), [project.bpm]);
  useEffect(
    () => Transport.setLength(view.lengthBars, view.beatsPerBar, view.loop),
    [view.lengthBars, view.beatsPerBar, view.loop],
  );
  useEffect(() => {
    if (audioReady) Transport.schedule(view.tracks);
  }, [audioReady, view.tracks, project.bpm]);

  return { loading: loading > 0, notice, dismissNotice: () => setNotice(null) };
}
