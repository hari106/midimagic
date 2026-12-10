import { detectChord } from '../lib/chords';
import { midiToName } from '../lib/notes';
import './ChordDisplay.css';

// Letter index (C=0 … B=6) and accidental for each pitch class.
const SHARP_SPELL: [number, '' | '♯' | '♭'][] = [
  [0, ''], [0, '♯'], [1, ''], [1, '♯'], [2, ''], [3, ''], [3, '♯'], [4, ''], [4, '♯'], [5, ''], [5, '♯'], [6, ''],
];
const FLAT_SPELL: [number, '' | '♯' | '♭'][] = [
  [0, ''], [1, '♭'], [1, ''], [2, '♭'], [2, ''], [3, ''], [4, '♭'], [4, ''], [5, '♭'], [5, ''], [6, '♭'], [6, ''],
];

const HALF = 5; // px between a line and the next space
const MIDDLE_C = 28; // diatonic step of C4
const TREBLE_LINES = [30, 32, 34, 36, 38]; // E4 G4 B4 D5 F5
const BASS_LINES = [18, 20, 22, 24, 26]; // G2 B2 D3 F3 A3
const W = 150;
const H = 170;
const Y_C4 = 85; // y of middle C
const yOf = (step: number) => Y_C4 - (step - MIDDLE_C) * HALF;

/** A small grand staff with the held notes written as a chord. */
function Staff({ notes, flats }: { notes: number[]; flats: boolean }) {
  const spell = flats ? FLAT_SPELL : SHARP_SPELL;
  const written = [...new Set(notes)]
    .sort((a, b) => a - b)
    .map((m) => {
      const [letter, acc] = spell[m % 12];
      return { midi: m, step: (Math.floor(m / 12) - 1) * 7 + letter, acc, treble: m >= 60 };
    });

  // Notes a second apart sit on opposite sides of the stem line.
  const xs: number[] = [];
  written.forEach((n, i) => {
    const prev = written[i - 1];
    const clash = prev && prev.treble === n.treble && n.step - prev.step === 1 && xs[i - 1] === 0;
    xs.push(clash ? 11 : 0);
  });

  const ledgers = new Set<string>();
  for (const n of written) {
    const [top, bottom] = n.treble ? [38, 30] : [26, 18];
    for (let s = top + 2; s <= n.step; s += 2) ledgers.add(`${s}`);
    for (let s = bottom - 2; s >= n.step; s -= 2) ledgers.add(`${s}`);
  }

  // Grow the drawing for notes far above or below the staves.
  const steps = written.map((n) => n.step);
  const top = Math.min(0, yOf(Math.max(40, ...steps)) - 10);
  const bottom = Math.max(H, yOf(Math.min(16, ...steps)) + 10);

  const noteX = 92;
  return (
    <svg className="staff" viewBox={`0 ${top} ${W} ${bottom - top}`} width={W} height={H} role="img" aria-label={`Notes: ${notes.map(midiToName).join(', ')}`}>
      {[...TREBLE_LINES, ...BASS_LINES].map((s) => (
        <line key={s} x1={8} x2={W - 6} y1={yOf(s)} y2={yOf(s)} className="staff-line" />
      ))}
      <line x1={8} x2={8} y1={yOf(38)} y2={yOf(18)} className="staff-line" />
      <path d={`M4 ${yOf(38)} Q0 ${Y_C4} 4 ${yOf(18)}`} className="brace" />
      <text x={11} y={yOf(30) + 2} className="clef treble">𝄞</text>
      <text x={12} y={yOf(24) + 4} className="clef bass">𝄢</text>

      {[...ledgers].map((s) => (
        <line key={`l${s}`} x1={noteX - 9} x2={noteX + 20} y1={yOf(+s)} y2={yOf(+s)} className="staff-line" />
      ))}

      {written.map((n, i) => (
        <g key={n.midi}>
          {n.acc && (
            <text x={noteX - 22 - (i % 2) * 9} y={yOf(n.step) + 5} className="accidental">
              {n.acc}
            </text>
          )}
          <ellipse cx={noteX + xs[i] + 1} cy={yOf(n.step)} rx={6.2} ry={4.4} transform={`rotate(-20 ${noteX + xs[i] + 1} ${yOf(n.step)})`} className="notehead" />
        </g>
      ))}
    </svg>
  );
}

interface Props {
  notes: number[];
  color: string;
}

/** Shows the chord name and notation for the notes being held. */
export function ChordDisplay({ notes, color }: Props) {
  const sorted = [...notes].sort((a, b) => a - b);
  const chord = detectChord(sorted);
  return (
    <div className={`chord-display${chord ? ' has-chord' : ''}`} style={{ ['--chord-color' as string]: color }} aria-live="polite">
      <div className="chord-text">
        {chord ? (
          <>
            <span className="chord-name">{chord.name}</span>
            <span className="chord-desc">{chord.description}</span>
          </>
        ) : sorted.length >= 3 ? (
          <span className="chord-desc">Not a chord I recognise</span>
        ) : (
          <span className="chord-desc">Hold 3 or more notes to see the chord</span>
        )}
        <span className="chord-notes">{sorted.map(midiToName).join(' · ') || ' '}</span>
      </div>
      <Staff notes={sorted} flats={chord?.flats ?? false} />
    </div>
  );
}
