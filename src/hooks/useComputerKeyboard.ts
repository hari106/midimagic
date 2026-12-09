import { useEffect, useRef } from 'react';
import { COMPUTER_KEY_MAP } from '../lib/notes';

interface Options {
  baseMidi: number;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  onOctave: (delta: number) => void;
  onSustain: (on: boolean) => void;
}

/** Plays notes from the computer keyboard. Z / X shift octave, Space is sustain. */
export function useComputerKeyboard({ baseMidi, onNoteOn, onNoteOff, onOctave, onSustain }: Options) {
  // Remember which note each physical key started, so an octave change
  // mid-hold still releases the right note.
  const down = useRef(new Map<string, number>());

  useEffect(() => {
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };

    const handleDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return;
      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        if (!e.repeat) onSustain(true);
        return;
      }
      if (e.repeat) return;
      if (key === 'z') return onOctave(-1);
      if (key === 'x') return onOctave(1);
      const offset = COMPUTER_KEY_MAP[key];
      if (offset === undefined || down.current.has(key)) return;
      const midi = baseMidi + offset;
      down.current.set(key, midi);
      onNoteOn(midi);
    };

    const handleUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === ' ') return onSustain(false);
      const midi = down.current.get(key);
      if (midi === undefined) return;
      down.current.delete(key);
      onNoteOff(midi);
    };

    const releaseAll = () => {
      for (const midi of down.current.values()) onNoteOff(midi);
      down.current.clear();
      onSustain(false);
    };

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      window.removeEventListener('blur', releaseAll);
    };
  }, [baseMidi, onNoteOn, onNoteOff, onOctave, onSustain]);
}
