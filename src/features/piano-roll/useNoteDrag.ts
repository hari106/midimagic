import { useRef } from 'react';
import { engine } from '@core/audio/engine';
import { snap, type Action } from '@core/project/project';
import { uid, type Note, type Track } from '@core/project/types';
import { useWindowEvent } from '@shared/hooks/useWindowEvent';
import { DEFAULT_NOTE_LENGTH, EDGE, ROW } from './geometry';

interface Drag {
  mode: 'move' | 'resize';
  x: number;
  y: number;
  originals: Map<string, Note>;
  lastPitch: number;
  /** Set when pressing an already-selected note: deletes it if released without moving. */
  deleteOnClick?: string;
  moved?: boolean;
}

interface Options {
  track: Track;
  dispatch: (a: Action) => void;
  /** Px per beat. */
  zoom: number;
  /** Snap grid in beats. */
  grid: number;
  low: number;
  high: number;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
}

/**
 * Mouse editing for the piano roll: click empty grid to add a note (drag to
 * lengthen it), drag notes to move them, drag a note's right edge to resize,
 * and click a selected note again to delete it. Drags are tracked on the
 * window so they keep working outside the grid.
 */
export function useNoteDrag({ track, dispatch, zoom, grid, low, high, selected, setSelected }: Options) {
  const drag = useRef<Drag | null>(null);
  const lastLength = useRef(DEFAULT_NOTE_LENGTH);

  useWindowEvent('pointermove', (e) => {
    const d = drag.current;
    if (!d) return;
    const dBeats = snap((e.clientX - d.x) / zoom, grid);
    const dPitch = -Math.round((e.clientY - d.y) / ROW);
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    d.moved = true;
    for (const [id, o] of d.originals) {
      if (d.mode === 'move') {
        const start = Math.max(0, o.start + dBeats);
        const midi = Math.min(high, Math.max(low, o.midi + dPitch));
        dispatch({ type: 'updateNote', trackId: track.id, noteId: id, patch: { start, midi } });
        if (d.originals.size === 1 && midi !== d.lastPitch) {
          d.lastPitch = midi;
          engine.preview(track.id, midi, o.velocity);
        }
      } else {
        const duration = Math.max(grid, o.duration + dBeats);
        lastLength.current = duration;
        dispatch({ type: 'updateNote', trackId: track.id, noteId: id, patch: { duration } });
      }
    }
  });

  useWindowEvent('pointerup', () => {
    const d = drag.current;
    drag.current = null;
    if (d?.deleteOnClick && !d.moved) {
      dispatch({ type: 'removeNotes', trackId: track.id, noteIds: [d.deleteOnClick] });
      setSelected(new Set());
    }
  });

  const onGridDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const midi = high - Math.floor(y / ROW);
    const start = Math.max(0, Math.floor(x / zoom / grid) * grid);
    const note: Note = { id: uid(), midi, start, duration: Math.max(grid, lastLength.current), velocity: 0.8 };
    dispatch({ type: 'addNotes', trackId: track.id, notes: [note] });
    setSelected(new Set([note.id]));
    engine.preview(track.id, midi);
    // Keep dragging right to draw a longer note.
    drag.current = { mode: 'resize', x: e.clientX, y: e.clientY, originals: new Map([[note.id, note]]), lastPitch: midi };
  };

  const onNoteDown = (e: React.PointerEvent<HTMLDivElement>, note: Note) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const resize = rect.right - e.clientX <= EDGE;
    const clickedAgain = !e.shiftKey && !resize && selected.size === 1 && selected.has(note.id);
    let sel = selected;
    if (e.shiftKey) {
      sel = new Set(selected);
      if (sel.has(note.id)) sel.delete(note.id);
      else sel.add(note.id);
    } else if (!selected.has(note.id)) {
      sel = new Set([note.id]);
    }
    setSelected(sel);
    const ids = sel.has(note.id) ? sel : new Set([note.id]);
    const originals = new Map(track.notes.filter((n) => ids.has(n.id)).map((n) => [n.id, n]));
    drag.current = {
      mode: resize ? 'resize' : 'move',
      x: e.clientX,
      y: e.clientY,
      originals,
      lastPitch: note.midi,
      deleteOnClick: clickedAgain ? note.id : undefined,
    };
    if (!resize && !clickedAgain) engine.preview(track.id, note.midi, note.velocity);
    lastLength.current = note.duration;
  };

  return { onGridDown, onNoteDown };
}
