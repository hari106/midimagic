import { useCallback, useState } from 'react';
import { engine } from '../../core/audio/engine';
import { useLatest } from '../../shared/hooks/useLatest';

interface Options {
  /** Called after a live note starts sounding, e.g. to record it. */
  onNoteStart?: (midi: number, velocity: number) => void;
  /** Called after a live note stops. */
  onNoteEnd?: (midi: number) => void;
}

/**
 * Plays notes on the live track and tracks which keys are held and whether
 * sustain is down. The returned handlers are stable.
 */
export function useLiveNotes(options: Options = {}) {
  const [active, setActive] = useState<Set<number>>(new Set());
  const [sustain, setSustainState] = useState(false);
  const callbacks = useLatest(options);

  const noteOn = useCallback(
    (midi: number, velocity = 0.8) => {
      engine.noteOn(midi, velocity);
      setActive((s) => new Set(s).add(midi));
      callbacks.current.onNoteStart?.(midi, velocity);
    },
    [callbacks],
  );

  const noteOff = useCallback(
    (midi: number) => {
      engine.noteOff(midi);
      setActive((s) => {
        const next = new Set(s);
        next.delete(midi);
        return next;
      });
      callbacks.current.onNoteEnd?.(midi);
    },
    [callbacks],
  );

  const setSustain = useCallback((on: boolean) => {
    engine.setSustain(on);
    setSustainState(on);
  }, []);

  return { active, sustain, noteOn, noteOff, setSustain };
}

export type LiveNotes = ReturnType<typeof useLiveNotes>;
