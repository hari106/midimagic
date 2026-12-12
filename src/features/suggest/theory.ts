import { NOTE_NAMES } from '../../shared/music/notes';
import type { Note } from '../../core/project/types';

export type Mode = 'major' | 'minor';

export interface Key {
  tonic: number; // pitch class 0–11
  mode: Mode;
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
} as const;
export type ScaleName = keyof typeof SCALES;

export const keyName = (k: Key) => `${NOTE_NAMES[k.tonic]} ${k.mode}`;

// Krumhansl–Kessler key profiles.
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlation(a: number[], b: number[]): number {
  const ma = a.reduce((s, x) => s + x, 0) / a.length;
  const mb = b.reduce((s, x) => s + x, 0) / b.length;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/**
 * Detect the key of some notes by correlating their duration-weighted
 * pitch-class histogram with the 24 major and minor key profiles.
 */
export function detectKey(notes: Note[]): { key: Key; confidence: number } {
  if (!notes.length) return { key: { tonic: 0, mode: 'major' }, confidence: 0 };
  const hist = new Array(12).fill(0);
  for (const n of notes) hist[n.midi % 12] += Math.min(n.duration, 4) * (0.5 + n.velocity / 2);
  // Melodies usually start on the tonic, and the lowest note is often the root.
  const byTime = [...notes].sort((a, b) => a.start - b.start || a.midi - b.midi);
  hist[byTime[0].midi % 12] += 1.5;
  const lowest = notes.reduce((l, n) => (n.midi < l.midi ? n : l));
  hist[lowest.midi % 12] += 0.75;

  let best = { key: { tonic: 0, mode: 'major' as Mode }, r: -Infinity };
  let second = -Infinity;
  for (const mode of ['major', 'minor'] as Mode[]) {
    const profile = mode === 'major' ? MAJOR_PROFILE : MINOR_PROFILE;
    for (let tonic = 0; tonic < 12; tonic++) {
      const rotated = profile.map((_, i) => profile[(i - tonic + 12) % 12]);
      const r = correlation(hist, rotated);
      if (r > best.r) {
        second = best.r;
        best = { key: { tonic, mode }, r };
      } else if (r > second) second = r;
    }
  }
  // Confidence: how clearly the winner beats the runner-up, scaled to 0–1.
  const confidence = Math.max(0, Math.min(1, best.r * 0.6 + (best.r - second) * 4));
  return { key: best.key, confidence };
}

/** Pitch classes of a scale in a key. */
export function scalePitchClasses(key: Key, scale: ScaleName): number[] {
  return SCALES[scale].map((i) => (key.tonic + i) % 12);
}

/** All MIDI notes of the scale between lo and hi inclusive. */
export function scaleNotes(key: Key, scale: ScaleName, lo: number, hi: number): number[] {
  const pcs = new Set(scalePitchClasses(key, scale));
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.has(m % 12)) out.push(m);
  return out;
}

// ---- Chords -----------------------------------------------------------------

export interface Chord {
  root: number; // pitch class
  /** Semitones above the root, including 0. */
  intervals: number[];
  roman: string;
}

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/**
 * Parse a chord symbol relative to a key, e.g. "ii7", "V7", "vi", "IVmaj7", "I9", "bVII".
 * Qualities come from the key's scale (stacked thirds), except suffix `dom7`
 * which forces a dominant seventh. In minor keys an uppercase V and a
 * lowercase vii use the harmonic minor scale so cadences resolve; a lowercase
 * v or uppercase VII stay natural minor.
 */
export function chordFromSymbol(symbol: string, key: Key): Chord {
  const m = /^(b?)([iIvV]+)(.*)$/.exec(symbol);
  if (!m) throw new Error(`Bad chord symbol ${symbol}`);
  const [, flat, numeral, suffix] = m;
  const degree = ROMANS.indexOf(numeral.toUpperCase());
  if (degree < 0) throw new Error(`Bad numeral ${numeral}`);

  // Uppercase V and lowercase vii (the leading-tone chord) take the raised 7th.
  const raised = (degree === 4 && numeral === 'V') || (degree === 6 && numeral === 'vii');
  const scale = key.mode === 'major' ? SCALES.major : raised ? SCALES.harmonicMinor : SCALES.minor;

  // A flat degree (e.g. bVII in major) borrows the chord from the parallel minor.
  const useScale = flat ? SCALES.minor : scale;
  const rootOffset = flat ? SCALES.minor[degree] : scale[degree];
  const stack = (count: number) => {
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const idx = degree + i * 2;
      const pc = useScale[idx % 7] + 12 * Math.floor(idx / 7);
      out.push(pc - rootOffset);
    }
    return out;
  };

  let intervals: number[];
  if (suffix === 'dom7') intervals = [0, 4, 7, 10];
  else if (suffix === '7') intervals = stack(4);
  else if (suffix === '9') intervals = stack(5);
  else if (suffix === 'sus4') intervals = [0, 5, 7];
  else intervals = stack(3);

  const major7 = intervals.includes(11) && (suffix === '7' || suffix === '9');
  const roman = flat + numeral + (major7 ? `maj${suffix}` : suffix === 'dom7' ? '7' : suffix);
  return { root: (key.tonic + rootOffset) % 12, intervals, roman };
}

/** A readable chord name like "Am7", "G7", "Fmaj7", "Bdim". */
export function chordName(c: Chord): string {
  const root = NOTE_NAMES[c.root];
  const s = new Set(c.intervals.map((i) => i % 12));
  const third = s.has(4) ? 'maj' : s.has(3) ? 'min' : 'sus';
  const fifth = s.has(7) ? 'p' : s.has(6) ? 'dim' : s.has(8) ? 'aug' : 'p';
  const seventh = s.has(11) ? 'maj7' : s.has(10) ? '7' : s.has(9) && fifth === 'dim' ? 'dim7' : '';
  const ninth = c.intervals.some((i) => i === 14 || i === 13) ? '9' : '';

  if (third === 'sus') return `${root}sus4`;
  if (fifth === 'dim') {
    if (seventh === '7') return `${root}m7b5`;
    if (seventh === 'dim7') return `${root}dim7`;
    return `${root}dim`;
  }
  if (fifth === 'aug') return `${root}aug`;
  const m = third === 'min' ? 'm' : '';
  if (seventh === 'maj7') return `${root}${m}maj${ninth || '7'}`;
  if (seventh === '7') return `${root}${m}${ninth || '7'}`;
  return `${root}${m}${ninth ? 'add9' : ''}`;
}

export const chordPitchClasses = (c: Chord) => c.intervals.map((i) => (c.root + i) % 12);

/**
 * Choose a voicing of the chord between lo and hi that moves as little as
 * possible from the previous voicing (smooth voice leading).
 */
export function voiceChord(c: Chord, prev: number[] | null, lo = 52, hi = 72, maxNotes = 4): number[] {
  const pcs = chordPitchClasses(c).slice(0, maxNotes);
  const candidates: number[][] = [];
  // Try every inversion, each in a couple of octaves.
  for (let inv = 0; inv < pcs.length; inv++) {
    const order = [...pcs.slice(inv), ...pcs.slice(0, inv)];
    for (let base = lo - 12; base <= hi; base++) {
      if (base % 12 !== order[0]) continue;
      const v = [base];
      for (const pc of order.slice(1)) {
        let n = v[v.length - 1] + 1;
        while (n % 12 !== pc) n++;
        v.push(n);
      }
      if (v[0] >= lo && v[v.length - 1] <= hi) candidates.push(v);
    }
  }
  if (!candidates.length) return pcs.map((pc) => lo + ((pc - lo) % 12 + 12) % 12);
  if (!prev) {
    const mid = (lo + hi) / 2;
    return candidates.sort((a, b) => Math.abs(avg(a) - mid) - Math.abs(avg(b) - mid))[0];
  }
  const cost = (v: number[]) => v.reduce((s, n) => s + Math.min(...prev.map((p) => Math.abs(p - n))), 0) + Math.abs(avg(v) - avg(prev)) * 0.5;
  return candidates.sort((a, b) => cost(a) - cost(b))[0];
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** The lowest MIDI note of the given pitch class at or above `lo`. */
export function pcAtOrAbove(pc: number, lo: number): number {
  let n = lo;
  while (n % 12 !== pc) n++;
  return n;
}
