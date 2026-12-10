import { useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../audio/engine';
import type { Action } from '../model/project';
import { snap } from '../model/project';
import { uid, type Note, type Project, type Track } from '../model/types';
import { isBlackKey, midiToName } from '../lib/notes';
import { Playhead } from './Playhead';
import './PianoRoll.css';

interface Props {
  project: Project;
  track: Track;
  restBeat: number;
  dispatch: (a: Action) => void;
  /** Read-only notes drawn as outlines, e.g. a suggested continuation. */
  ghostNotes?: Note[];
}

const ROW = 14;
const EDGE = 7; // px near a note's right edge that resizes instead of moving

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

const NO_NOTES: Note[] = [];

export function PianoRoll({ project, track, restBeat, dispatch, ghostNotes = NO_NOTES }: Props) {
  const [zoom, setZoom] = useState(56); // px per beat
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const drag = useRef<Drag | null>(null);
  const lastLength = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);

  const grid = project.quantize || 0.25;
  const totalBeats = project.lengthBars * project.beatsPerBar;
  const width = totalBeats * zoom;

  // Show at least C3–B5, widened to fit every note, in whole octaves.
  const [low, high] = useMemo(() => {
    let lo = 48;
    let hi = 83;
    for (const n of [...track.notes, ...ghostNotes]) {
      lo = Math.min(lo, n.midi);
      hi = Math.max(hi, n.midi);
    }
    return [Math.floor(lo / 12) * 12, Math.ceil((hi + 1) / 12) * 12 - 1];
  }, [track.notes, ghostNotes]);
  const rows = high - low + 1;

  // Scroll so the notes (or middle C) are in view when switching tracks.
  const view = useRef({ notes: track.notes, high });
  useEffect(() => {
    view.current = { notes: track.notes, high };
  });
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const { notes, high: top } = view.current;
    const target = notes.length ? notes.reduce((s, n) => s + n.midi, 0) / notes.length : 60;
    el.scrollTop = (top - target) * ROW - el.clientHeight / 2;
    setSelected(new Set());
  }, [track.id]);

  // Start zoomed so the whole song fits the editor's width.
  useEffect(() => {
    const el = scroller.current;
    if (el) setZoom(Math.max(32, Math.min(160, Math.floor((el.clientWidth - 56) / totalBeats))));
  }, [totalBeats]);

  // Delete / Backspace removes the selection; Ctrl/Cmd+A selects all.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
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
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, track, dispatch]);

  // Dragging is tracked on the window so it keeps working outside the grid.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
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
    };
    const onUp = () => {
      const d = drag.current;
      drag.current = null;
      if (d?.deleteOnClick && !d.moved) {
        dispatch({ type: 'removeNotes', trackId: track.id, noteIds: [d.deleteOnClick] });
        setSelected(new Set());
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom, grid, low, high, track.id, dispatch]);

  const pointFrom = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onGridDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const { x, y } = pointFrom(e);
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

  const rowsList = Array.from({ length: rows }, (_, i) => high - i);
  const beatPx = zoom;
  const barPx = zoom * project.beatsPerBar;

  return (
    <section className="piano-roll" style={{ ['--track-color' as string]: track.color }} aria-label="Piano roll">
      <div className="roll-toolbar">
        <div className="roll-title">
          <span className="swatch" />
          <strong>{track.name}</strong>
          <span className="muted">
            {track.notes.length} note{track.notes.length === 1 ? '' : 's'}
            {selected.size > 0 && ` · ${selected.size} selected`}
          </span>
        </div>
        <div className="roll-actions">
          <span className="muted hint-text">Click to add, click a selected note again to delete, drag to move, drag the right edge to resize.</span>
          <button
            className="pill small"
            disabled={!project.quantize || !track.notes.length}
            onClick={() =>
              project.quantize && dispatch({ type: 'quantizeTrack', trackId: track.id, grid: project.quantize })
            }
            title="Snap every note in this track to the quantize grid"
          >
            Quantize track
          </button>
          <button
            className="pill small ghost"
            disabled={!track.notes.length}
            onClick={() => {
              dispatch({ type: 'clearTrack', trackId: track.id });
              setSelected(new Set());
            }}
          >
            Clear
          </button>
          <div className="zoom">
            <button className="icon-btn" onClick={() => setZoom((z) => Math.max(20, z - 12))} aria-label="Zoom out">−</button>
            <button className="icon-btn" onClick={() => setZoom((z) => Math.min(160, z + 12))} aria-label="Zoom in">+</button>
          </div>
        </div>
      </div>

      <div className="roll-scroller" ref={scroller}>
        <div className="roll-keys" style={{ height: rows * ROW }}>
          {rowsList.map((m) => (
            <div
              key={m}
              className={`roll-key${isBlackKey(m) ? ' black' : ''}${m % 12 === 0 ? ' c' : ''}`}
              style={{ height: ROW }}
              onPointerDown={() => engine.preview(track.id, m)}
            >
              {m % 12 === 0 ? midiToName(m) : ''}
            </div>
          ))}
        </div>

        <div
          className="roll-grid"
          style={{
            width,
            height: rows * ROW,
            backgroundSize: `${barPx}px 100%, ${beatPx}px 100%, ${grid * zoom}px 100%`,
          }}
          onPointerDown={onGridDown}
        >
          {rowsList.map((m, i) =>
            isBlackKey(m) || m % 12 === 0 ? (
              <div key={m} className={`roll-row${isBlackKey(m) ? ' black' : ' c'}`} style={{ top: i * ROW, height: ROW }} />
            ) : null,
          )}
          {ghostNotes.map((n) => (
            <div
              key={n.id}
              className="roll-note ghost"
              style={{ left: n.start * zoom, width: Math.max(4, n.duration * zoom - 1), top: (high - n.midi) * ROW + 1, height: ROW - 2 }}
              title={`Suggested ${midiToName(n.midi)}`}
            />
          ))}
          {track.notes.map((n) => (
            <div
              key={n.id}
              className={`roll-note${selected.has(n.id) ? ' selected' : ''}`}
              style={{
                left: n.start * zoom,
                width: Math.max(4, n.duration * zoom - 1),
                top: (high - n.midi) * ROW + 1,
                height: ROW - 2,
                opacity: 0.55 + n.velocity * 0.45,
              }}
              title={`${midiToName(n.midi)}`}
              onPointerDown={(e) => onNoteDown(e, n)}
            />
          ))}
          <Playhead toLeft={(b) => `${Math.min(b, totalBeats) * zoom}px`} restBeat={restBeat} />
        </div>
      </div>
    </section>
  );
}
