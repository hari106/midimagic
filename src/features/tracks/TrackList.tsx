import type { Action } from '../../core/project/project';
import type { Project } from '../../core/project/types';
import { Lane } from './Lane';
import { PreviewTrackRow } from './PreviewTrackRow';
import { Ruler } from './Ruler';
import { TrackRow } from './TrackRow';
import './TrackList.css';

interface Props {
  project: Project;
  restBeat: number;
  dispatch: (a: Action) => void;
  onSeek: (beat: number) => void;
}

/** The multi-track timeline: a bar ruler and one row per track. */
export function TrackList({ project, restBeat, dispatch, onSeek }: Props) {
  const totalBeats = project.lengthBars * project.beatsPerBar;
  const barPct = 100 / project.lengthBars;
  const gridStyle = { backgroundSize: `${barPct}% 100%, ${barPct / project.beatsPerBar}% 100%` };

  return (
    <section className="tracks" aria-label="Tracks">
      <div className="track-row ruler-row">
        <div className="track-head ruler-head">
          <button className="pill small" onClick={() => dispatch({ type: 'addTrack' })}>+ Add track</button>
        </div>
        <Ruler lengthBars={project.lengthBars} beatsPerBar={project.beatsPerBar} restBeat={restBeat} onSeek={onSeek} />
      </div>

      {project.tracks.map((t) => {
        const lane = <Lane track={t} totalBeats={totalBeats} restBeat={restBeat} gridStyle={gridStyle} />;
        if (t.preview) {
          return (
            <PreviewTrackRow key={t.id} track={t}>
              {lane}
            </PreviewTrackRow>
          );
        }
        return (
          <TrackRow
            key={t.id}
            track={t}
            selected={t.id === project.selectedTrackId}
            canDelete={project.tracks.length > 1}
            dispatch={dispatch}
          >
            {lane}
          </TrackRow>
        );
      })}
    </section>
  );
}
