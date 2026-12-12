import { useRef } from 'react';
import { isFromElement } from '../../shared/dom';
import { useWindowEvent } from '../../shared/hooks/useWindowEvent';
import { COMPUTER_KEY_MAP } from '../../shared/music/notes';

interface Options {
  baseMidi: number;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  onOctave: (delta: number) => void;
  onSustain: (on: boolean) => void;
}

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

/** Plays notes from the computer keyboard. Z / X shift octave, Space is sustain. */
export function useComputerKeyboard({ baseMidi, onNoteOn, onNoteOff, onOctave, onSustain }: Options) {
  // Remember which note each physical key started, so an octave change
  // mid-hold still releases the right note.
  const down = useRef(new Map<string, number>());

  useWindowEvent('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isFromElement(e, TYPING_TAGS, true)) return;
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
  });

  useWindowEvent('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key === ' ') return onSustain(false);
    const midi = down.current.get(key);
    if (midi === undefined) return;
    down.current.delete(key);
    onNoteOff(midi);
  });

  useWindowEvent('blur', () => {
    for (const midi of down.current.values()) onNoteOff(midi);
    down.current.clear();
    onSustain(false);
  });
}
