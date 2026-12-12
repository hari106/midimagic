import { useCallback, useState } from 'react';
import { Transport } from '../../core/audio/transport';
import type { Project } from '../../core/project/types';
import { isFromElement } from '../../shared/dom';
import { useLatest } from '../../shared/hooks/useLatest';
import { useWindowEvent } from '../../shared/hooks/useWindowEvent';
import type { Recorder } from './useRecorder';

interface Options {
  audioReady: boolean;
  /** The song as it plays, including any preview tracks. */
  view: Project;
  /** Whether to count in before recording. */
  countIn: boolean;
  recorder: Recorder;
}

/**
 * Play, stop, record and seek, with the state the transport bar shows.
 * Enter toggles playback.
 */
export function useTransport({ audioReady, view, countIn, recorder }: Options) {
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [restBeat, setRestBeat] = useState(0);
  const viewRef = useLatest(view);
  const countInRef = useLatest(countIn);
  const { arm, disarm, reset } = recorder;

  const stop = useCallback(() => {
    disarm();
    Transport.stop();
    setRecording(false);
    setCountingIn(false);
    setPlaying(false);
  }, [disarm]);

  const playFrom = useCallback(
    (from: number) => {
      if (!audioReady) return;
      const v = viewRef.current;
      const end = v.lengthBars * v.beatsPerBar;
      Transport.onAutoStop = () => stop();
      Transport.play(from >= end ? 0 : from, end);
      setPlaying(true);
    },
    [audioReady, stop, viewRef],
  );

  const play = useCallback(() => playFrom(restBeat), [playFrom, restBeat]);

  const record = useCallback(async () => {
    if (!audioReady) return;
    Transport.stop();
    Transport.onAutoStop = null;
    reset();
    if (countInRef.current) {
      setCountingIn(true);
      await Transport.countIn(1);
      setCountingIn(false);
    } else {
      Transport.play(0);
    }
    arm();
    setRecording(true);
    setPlaying(true);
  }, [audioReady, reset, arm, countInRef]);

  const togglePlay = useCallback(() => {
    if (playing || recording || countingIn) stop();
    else play();
  }, [playing, recording, countingIn, play, stop]);

  /** Moves the start position, jumping playback there if it's running. */
  const seek = (beat: number) => {
    setRestBeat(beat);
    if (playing && !recording) Transport.play(beat, view.lengthBars * view.beatsPerBar);
  };

  // Enter starts and stops playback.
  useWindowEvent('keydown', (e) => {
    if (e.key !== 'Enter' || isFromElement(e, ['INPUT', 'SELECT', 'BUTTON'])) return;
    e.preventDefault();
    togglePlay();
  });

  return { playing, recording, countingIn, restBeat, setRestBeat, play, playFrom, stop, record, seek };
}
