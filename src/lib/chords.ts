/** Recognise a chord from the notes being held. */

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/** Roots usually written with a flat (E♭ rather than D♯, and so on). */
const PREFER_FLAT = new Set([3, 8, 10]);

export const pcName = (pc: number, flats: boolean) => (flats ? FLAT_NAMES : SHARP_NAMES)[pc];

interface Template {
  symbol: string;
  long: string;
  intervals: number[];
}

// Ordered from most to least common, which breaks ties between equal matches.
const TEMPLATES: Template[] = [
  { symbol: '', long: 'major', intervals: [0, 4, 7] },
  { symbol: 'm', long: 'minor', intervals: [0, 3, 7] },
  { symbol: '7', long: 'dominant 7th', intervals: [0, 4, 7, 10] },
  { symbol: 'maj7', long: 'major 7th', intervals: [0, 4, 7, 11] },
  { symbol: 'm7', long: 'minor 7th', intervals: [0, 3, 7, 10] },
  { symbol: 'dim', long: 'diminished', intervals: [0, 3, 6] },
  { symbol: 'aug', long: 'augmented', intervals: [0, 4, 8] },
  { symbol: 'sus4', long: 'suspended 4th', intervals: [0, 5, 7] },
  { symbol: 'sus2', long: 'suspended 2nd', intervals: [0, 2, 7] },
  { symbol: 'm7♭5', long: 'half-diminished 7th', intervals: [0, 3, 6, 10] },
  { symbol: 'dim7', long: 'diminished 7th', intervals: [0, 3, 6, 9] },
  { symbol: '6', long: 'major 6th', intervals: [0, 4, 7, 9] },
  { symbol: 'm6', long: 'minor 6th', intervals: [0, 3, 7, 9] },
  { symbol: 'add9', long: 'added 9th', intervals: [0, 2, 4, 7] },
  { symbol: 'm(add9)', long: 'minor added 9th', intervals: [0, 2, 3, 7] },
  { symbol: 'm(maj7)', long: 'minor-major 7th', intervals: [0, 3, 7, 11] },
  { symbol: '7sus4', long: 'dominant 7th suspended 4th', intervals: [0, 5, 7, 10] },
  { symbol: '9', long: 'dominant 9th', intervals: [0, 2, 4, 7, 10] },
  { symbol: 'maj9', long: 'major 9th', intervals: [0, 2, 4, 7, 11] },
  { symbol: 'm9', long: 'minor 9th', intervals: [0, 2, 3, 7, 10] },
  { symbol: '7♭9', long: 'dominant 7th flat 9th', intervals: [0, 1, 4, 7, 10] },
  { symbol: '7♯9', long: 'dominant 7th sharp 9th', intervals: [0, 3, 4, 7, 10] },
  // Seventh chords with the fifth left out, common on piano.
  { symbol: '7', long: 'dominant 7th (no 5th)', intervals: [0, 4, 10] },
  { symbol: 'maj7', long: 'major 7th (no 5th)', intervals: [0, 4, 11] },
  { symbol: 'm7', long: 'minor 7th (no 5th)', intervals: [0, 3, 10] },
];

export interface ChordInfo {
  /** Short symbol, e.g. "Cmaj7/E". */
  name: string;
  /** e.g. "C major 7th, 1st inversion". */
  description: string;
  root: number;
  bass: number;
  /** Whether to spell black keys as flats when writing the notes. */
  flats: boolean;
}

const INVERSIONS = ['root position', '1st inversion', '2nd inversion', '3rd inversion'];

/**
 * Name the chord formed by the given MIDI notes, or null if they are fewer
 * than three distinct pitch classes or don't form a recognised chord.
 */
export function detectChord(midis: number[]): ChordInfo | null {
  const sorted = [...midis].sort((a, b) => a - b);
  const pcs = [...new Set(sorted.map((m) => m % 12))];
  if (pcs.length < 3) return null;
  const bass = sorted[0] % 12;

  let best: { t: Template; root: number; score: number } | null = null;
  TEMPLATES.forEach((t, rank) => {
    if (t.intervals.length !== pcs.length) return;
    for (const root of pcs) {
      const set = new Set(pcs.map((pc) => (pc - root + 12) % 12));
      if (!t.intervals.every((i) => set.has(i))) continue;
      // Prefer the reading whose root is in the bass, then the more common chord.
      const score = (root === bass ? 100 : 0) - rank;
      if (!best || score > best.score) best = { t, root, score };
    }
  });
  if (!best) return null;
  const { t, root } = best as { t: Template; root: number };

  const flats = PREFER_FLAT.has(root) || (t.intervals.includes(3) && [0, 5, 7, 2].includes(root));
  const rootName = pcName(root, flats);
  const bassName = pcName(bass, flats);
  const slash = bass !== root ? `/${bassName}` : '';

  // Which chord tone is in the bass tells the inversion.
  const tones = [...t.intervals].sort((a, b) => a - b);
  const bassInterval = (bass - root + 12) % 12;
  const chordToneOrder = tones.filter((i) => i !== 2 && i !== 1); // ignore added 9ths when counting
  const inv = chordToneOrder.indexOf(bassInterval);
  const inversion = bass === root ? INVERSIONS[0] : inv > 0 && inv < INVERSIONS.length ? INVERSIONS[inv] : `${bassName} in the bass`;

  return {
    name: `${rootName}${t.symbol}${slash}`,
    description: `${rootName} ${t.long}, ${inversion}`,
    root,
    bass,
    flats,
  };
}
