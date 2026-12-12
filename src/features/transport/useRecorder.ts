import { useCallback, useRef } from 'react';
import { Transport } from '../../core/audio/transport';
import { quantizeNotes, type Action } from '../../core/project/project';
import { uid, type Note, type Project } from '../../core/project/types';
import { useLatest } from '../../shared/hooks/useLatest';

/**
 * Turns live notes into recorded notes on the selected track while recording.
 * Notes are timed from the transport and quantized to the project grid.
 * The returned handlers are stable.
 */
export function useRecorder(project: Project, dispatch: (a: Action) => void) {
  const recordingRef = useRef(false);
  const pending = useRef(new Map<number, { start: number; velocity: number }>());
  const projectRef = useLatest(project);

  const finishNote = useCallback(
    (midi: number, endBeat: number) => {
      const p = pending.current.get(midi);
      if (!p) return;
      pending.current.delete(midi);
      const proj = projectRef.current;
      const loopEnd = proj.lengthBars * proj.beatsPerBar;
      // A note held across the loop point wraps around; end it at the loop.
      const duration = endBeat > p.start ? endBeat - p.start : Math.max(0.05, loopEnd - p.start);
      const note: Note = { id: uid(), midi, start: p.start, duration, velocity: p.velocity };
      dispatch({ type: 'addNotes', trackId: proj.selectedTrackId, notes: quantizeNotes([note], proj.quantize) });
    },
    [projectRef, dispatch],
  );

  /** Call when a live note starts. */
  const noteStarted = useCallback((midi: number, velocity: number) => {
    if (recordingRef.current) pending.current.set(midi, { start: Transport.position(), velocity });
  }, []);

  /** Call when a live note ends. */
  const noteEnded = useCallback(
    (midi: number) => {
      if (recordingRef.current) finishNote(midi, Transport.position());
    },
    [finishNote],
  );

  /** Drops any half-captured notes before a new take. */
  const reset = useCallback(() => pending.current.clear(), []);

  /** Starts capturing notes. */
  const arm = useCallback(() => {
    recordingRef.current = true;
  }, []);

  /** Stops capturing, ending any held notes at the current position. */
  const disarm = useCallback(() => {
    if (recordingRef.current) {
      const end = Transport.position();
      for (const midi of [...pending.current.keys()]) finishNote(midi, end);
    }
    recordingRef.current = false;
  }, [finishNote]);

  return { noteStarted, noteEnded, reset, arm, disarm };
}

export type Recorder = ReturnType<typeof useRecorder>;
