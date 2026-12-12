import type { ReactNode } from 'react';
import { INSTRUMENTS, type InstrumentId } from '../../core/audio/instruments';
import type { Action } from '../../core/project/project';
import type { Track } from '../../core/project/types';

interface Props {
  track: Track;
  selected: boolean;
  canDelete: boolean;
  dispatch: (a: Action) => void;
  /** The track's lane, drawn beside its controls. */
  children: ReactNode;
}

/** An editable track: name, instrument, mute, solo and volume. Pressing it selects it. */
export function TrackRow({ track: t, selected, canDelete, dispatch, children }: Props) {
  const update = (patch: Partial<Omit<Track, 'id' | 'notes'>>) => dispatch({ type: 'updateTrack', trackId: t.id, patch });
  return (
    <div
      className={`track-row${selected ? ' selected' : ''}`}
      style={{ ['--track-color' as string]: t.color }}
      onPointerDown={() => !selected && dispatch({ type: 'selectTrack', trackId: t.id })}
    >
      <div className="track-head">
        <div className="track-title">
          <span className="swatch" />
          <input className="track-name" value={t.name} aria-label="Track name" onChange={(e) => update({ name: e.target.value })} />
          <button
            className="icon-btn"
            title="Delete track"
            aria-label={`Delete ${t.name}`}
            disabled={!canDelete}
            onClick={() => dispatch({ type: 'removeTrack', trackId: t.id })}
          >
            ✕
          </button>
        </div>
        <div className="track-controls">
          <select value={t.instrument} aria-label="Instrument" onChange={(e) => update({ instrument: e.target.value as InstrumentId })}>
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>
          <button className={`ms${t.muted ? ' on mute' : ''}`} title="Mute" onClick={() => update({ muted: !t.muted })}>
            M
          </button>
          <button className={`ms${t.solo ? ' on solo' : ''}`} title="Solo" onClick={() => update({ solo: !t.solo })}>
            S
          </button>
          <input
            type="range"
            min={-30}
            max={6}
            value={t.volume}
            aria-label="Track volume"
            title={`${t.volume} dB`}
            onChange={(e) => update({ volume: Number(e.target.value) })}
          />
        </div>
      </div>
      {children}
    </div>
  );
}
