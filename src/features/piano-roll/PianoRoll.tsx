import { engine } from '../../core/audio/engine';
import type { Action } from '../../core/project/project';
import type { Note, Project, Track } from '../../core/project/types';
import { isBlackKey, midiToName } from '../../shared/music/notes';
import { Playhead } from '../transport';
import { ROW } from './geometry';
import { useNoteDrag } from './useNoteDrag';
import { useNoteSelection } from './useNoteSelection';
import { usePitchRange } from './usePitchRange';
import { useRollViewport } from './useRollViewport';
import './PianoRoll.css';

interface Props {
  project: Project;
  track: Track;
  restBeat: number;
  dispatch: (a: Action) => void;
  /** Read-only notes drawn as outlines, e.g. a suggested continuation. */
  ghostNotes?: Note[];
}

const NO_NOTES: Note[] = [];

/** Note editor for the selected track. */
export function PianoRoll({ project, track, restBeat, dispatch, ghostNotes = NO_NOTES }: Props) {
  const grid = project.quantize || 0.25;
  const totalBeats = project.lengthBars * project.beatsPerBar;
  const [low, high] = usePitchRange(track.notes, ghostNotes);
  const rows = high - low + 1;
  const { zoom, scroller, zoomIn, zoomOut } = useRollViewport(track, high, totalBeats);
  const { selected, setSelected, clear } = useNoteSelection(track, dispatch);
  const { onGridDown, onNoteDown } = useNoteDrag({ track, dispatch, zoom, grid, low, high, selected, setSelected });
  const width = totalBeats * zoom;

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
              clear();
            }}
          >
            Clear
          </button>
          <div className="zoom">
            <button className="icon-btn" onClick={zoomOut} aria-label="Zoom out">−</button>
            <button className="icon-btn" onClick={zoomIn} aria-label="Zoom in">+</button>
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
