import type { CSSProperties } from 'react';
import type { Track } from '@core/project/types';
import { Playhead } from '@features/transport';
import { MiniNotes } from './MiniNotes';
import { percentLeft } from './timeline';

interface Props {
  track: Track;
  totalBeats: number;
  restBeat: number;
  gridStyle: CSSProperties;
}

/** The timeline part of a track row: its notes on the bar grid, with the playhead. */
export function Lane({ track, totalBeats, restBeat, gridStyle }: Props) {
  return (
    <div className="lane" style={gridStyle}>
      <MiniNotes track={track} totalBeats={totalBeats} />
      <Playhead toLeft={(b) => percentLeft(b, totalBeats)} restBeat={restBeat} />
    </div>
  );
}

