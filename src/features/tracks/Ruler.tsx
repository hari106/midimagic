import { Playhead } from '@features/transport';
import { percentLeft } from './timeline';

interface Props {
  lengthBars: number;
  beatsPerBar: number;
  restBeat: number;
  onSeek: (beat: number) => void;
}

/** Bar numbers across the top of the tracks. Clicking moves the start position to that bar. */
export function Ruler({ lengthBars, beatsPerBar, restBeat, onSeek }: Props) {
  const totalBeats = lengthBars * beatsPerBar;
  const barPct = 100 / lengthBars;

  const seekFrom = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const beat = ((e.clientX - rect.left) / rect.width) * totalBeats;
    onSeek(Math.max(0, Math.floor(beat / beatsPerBar) * beatsPerBar));
  };

  return (
    <div className="ruler" onClick={seekFrom} title="Click to move the start position">
      {Array.from({ length: lengthBars }, (_, i) => (
        <span key={i} style={{ left: `${i * barPct}%` }}>{i + 1}</span>
      ))}
      <Playhead toLeft={(b) => percentLeft(b, totalBeats)} restBeat={restBeat} />
    </div>
  );
}
