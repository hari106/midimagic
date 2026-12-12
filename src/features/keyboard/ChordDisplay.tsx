import { detectChord } from './chords';
import { midiToName } from '../../shared/music/notes';
import './ChordDisplay.css';

interface Props {
  notes: number[];
  color: string;
}

/** Shows the chord name for the notes being held. */
export function ChordDisplay({ notes, color }: Props) {
  const sorted = [...notes].sort((a, b) => a - b);
  const chord = detectChord(sorted);
  return (
    <div className={`chord-display${chord ? ' has-chord' : ''}`} style={{ ['--chord-color' as string]: color }} aria-live="polite">
      {chord ? (
        <>
          <span className="chord-name">{chord.name}</span>
          <span className="chord-desc">{chord.description}</span>
        </>
      ) : (
        <span className="chord-desc">{sorted.length >= 3 ? 'Not a chord I recognise' : 'Hold 3 or more notes to see the chord'}</span>
      )}
      <span className="chord-notes">{sorted.map(midiToName).join(' · ')}</span>
    </div>
  );
}
