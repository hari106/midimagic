import { INSTRUMENTS, type InstrumentId } from '../audio/instruments';
import type { Action } from '../model/project';
import type { Project, Track } from '../model/types';
import { Playhead } from './Playhead';
import './TrackList.css';

interface Props {
  project: Project;
  restBeat: number;
  dispatch: (a: Action) => void;
  onSeek: (beat: number) => void;
}

function MiniNotes({ track, totalBeats }: { track: Track; totalBeats: number }) {
  if (!track.notes.length) return <span className="lane-empty">Empty. Select this track and press ● to record.</span>;
  let lo = 127;
  let hi = 0;
  for (const n of track.notes) {
    lo = Math.min(lo, n.midi);
    hi = Math.max(hi, n.midi);
  }
  const span = Math.max(12, hi - lo + 1);
  const pad = (span - (hi - lo + 1)) / 2;
  return (
    <>
      {track.notes.map((n) => (
        <div
          key={n.id}
          className="mini-note"
          style={{
            left: `${(n.start / totalBeats) * 100}%`,
            width: `${Math.max(0.3, (n.duration / totalBeats) * 100)}%`,
            bottom: `${((n.midi - lo + pad) / span) * 88 + 4}%`,
            background: track.color,
          }}
        />
      ))}
    </>
  );
}

export function TrackList({ project, restBeat, dispatch, onSeek }: Props) {
  const totalBeats = project.lengthBars * project.beatsPerBar;
  const barPct = 100 / project.lengthBars;
  const gridStyle = { backgroundSize: `${barPct}% 100%, ${barPct / project.beatsPerBar}% 100%` };

  const seekFrom = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const beat = ((e.clientX - rect.left) / rect.width) * totalBeats;
    onSeek(Math.max(0, Math.floor(beat / project.beatsPerBar) * project.beatsPerBar));
  };

  return (
    <section className="tracks" aria-label="Tracks">
      <div className="track-row ruler-row">
        <div className="track-head ruler-head">
          <button className="pill small" onClick={() => dispatch({ type: 'addTrack' })}>+ Add track</button>
        </div>
        <div className="ruler" onClick={seekFrom} title="Click to move the start position">
          {Array.from({ length: project.lengthBars }, (_, i) => (
            <span key={i} style={{ left: `${i * barPct}%` }}>{i + 1}</span>
          ))}
          <Playhead toLeft={(b) => `${(Math.min(b, totalBeats) / totalBeats) * 100}%`} restBeat={restBeat} />
        </div>
      </div>

      {project.tracks.map((t) => {
        const selected = t.id === project.selectedTrackId;
        if (t.preview) {
          return (
            <div key={t.id} className="track-row preview" style={{ ['--track-color' as string]: t.color }}>
              <div className="track-head">
                <div className="track-title">
                  <span className="swatch" />
                  <span className="track-name static">{t.name}</span>
                </div>
                <span className="muted small">Suggestion preview · {INSTRUMENTS.find((i) => i.id === t.instrument)?.label}</span>
              </div>
              <div className="lane" style={gridStyle}>
                <MiniNotes track={t} totalBeats={totalBeats} />
                <Playhead toLeft={(b) => `${(Math.min(b, totalBeats) / totalBeats) * 100}%`} restBeat={restBeat} />
              </div>
            </div>
          );
        }
        return (
          <div
            key={t.id}
            className={`track-row${selected ? ' selected' : ''}`}
            style={{ ['--track-color' as string]: t.color }}
            onPointerDown={() => !selected && dispatch({ type: 'selectTrack', trackId: t.id })}
          >
            <div className="track-head">
              <div className="track-title">
                <span className="swatch" />
                <input
                  className="track-name"
                  value={t.name}
                  aria-label="Track name"
                  onChange={(e) => dispatch({ type: 'updateTrack', trackId: t.id, patch: { name: e.target.value } })}
                />
                <button
                  className="icon-btn"
                  title="Delete track"
                  aria-label={`Delete ${t.name}`}
                  disabled={project.tracks.length <= 1}
                  onClick={() => dispatch({ type: 'removeTrack', trackId: t.id })}
                >
                  ✕
                </button>
              </div>
              <div className="track-controls">
                <select
                  value={t.instrument}
                  aria-label="Instrument"
                  onChange={(e) =>
                    dispatch({ type: 'updateTrack', trackId: t.id, patch: { instrument: e.target.value as InstrumentId } })
                  }
                >
                  {INSTRUMENTS.map((i) => (
                    <option key={i.id} value={i.id}>{i.label}</option>
                  ))}
                </select>
                <button
                  className={`ms${t.muted ? ' on mute' : ''}`}
                  title="Mute"
                  onClick={() => dispatch({ type: 'updateTrack', trackId: t.id, patch: { muted: !t.muted } })}
                >
                  M
                </button>
                <button
                  className={`ms${t.solo ? ' on solo' : ''}`}
                  title="Solo"
                  onClick={() => dispatch({ type: 'updateTrack', trackId: t.id, patch: { solo: !t.solo } })}
                >
                  S
                </button>
                <input
                  type="range"
                  min={-30}
                  max={6}
                  value={t.volume}
                  aria-label="Track volume"
                  title={`${t.volume} dB`}
                  onChange={(e) => dispatch({ type: 'updateTrack', trackId: t.id, patch: { volume: Number(e.target.value) } })}
                />
              </div>
            </div>
            <div className="lane" style={gridStyle}>
              <MiniNotes track={t} totalBeats={totalBeats} />
              <Playhead toLeft={(b) => `${(Math.min(b, totalBeats) / totalBeats) * 100}%`} restBeat={restBeat} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
