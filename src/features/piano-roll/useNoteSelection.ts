import { useState } from 'react';
import type { Action } from '../../core/project/project';
import type { Track } from '../../core/project/types';
import { isFromElement } from '../../shared/dom';
import { useWindowEvent } from '../../shared/hooks/useWindowEvent';

/**
 * Which notes are selected in the piano roll. Cleared on track switch.
 * Delete / Backspace removes the selection, Ctrl/Cmd+A selects all, Escape deselects.
 */
export function useNoteSelection(track: Track, dispatch: (a: Action) => void) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Switching tracks clears the selection (adjusting state during render, not in an effect).
  const [trackId, setTrackId] = useState(track.id);
  if (trackId !== track.id) {
    setTrackId(track.id);
    setSelected(new Set());
  }

  useWindowEvent('keydown', (e) => {
    if (isFromElement(e, ['INPUT', 'SELECT', 'TEXTAREA'])) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected.size) {
      e.preventDefault();
      dispatch({ type: 'removeNotes', trackId: track.id, noteIds: [...selected] });
      setSelected(new Set());
    } else if (e.key.toLowerCase() === 'a' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setSelected(new Set(track.notes.map((n) => n.id)));
    } else if (e.key === 'Escape') {
      setSelected(new Set());
    }
  });

  const clear = () => setSelected(new Set());

  return { selected, setSelected, clear };
}
