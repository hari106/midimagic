import { uid, type Note } from '../../core/project/types';
import { styleById, type Rhythm, type Style, type StyleId } from './styles';
import {
  chordFromSymbol,
  chordName,
  chordPitchClasses,
  detectKey,
  pcAtOrAbove,
  scaleNotes,
  voiceChord,
  type Chord,
  type Key,
} from './theory';

export interface SuggestOptions {
  /** The tune to continue (usually the selected track). */
  source: Note[];
  style: StyleId;
  /** How many bars to add after the tune. */
  bars: number;
  beatsPerBar: number;
  seed: number;
  parts: { melody: boolean; chords: boolean; bass: boolean };
  /** Also write chords and bass under the bars you already played. */
  harmonizeSource: boolean;
}

export interface ChordSlot {
  start: number;
  duration: number;
  chord: Chord;
  name: string;
  /** false for bars under the user's own tune, true for the new bars. */
  continuation: boolean;
}

export interface Suggestion {
  key: Key;
  confidence: number;
  startBeat: number;
  endBeat: number;
  melody: Note[];
  chords: Note[];
  bass: Note[];
  chart: ChordSlot[];
  style: StyleId;
}

// ---- Seeded randomness so "Regenerate" gives a new but repeatable idea ----

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rng = () => number;

const pick = <T,>(rng: Rng, xs: T[]): T => xs[Math.floor(rng() * xs.length)];

function weightedPick<T>(rng: Rng, items: T[], weights: number[]): T {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return pick(rng, items);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

const note = (midi: number, start: number, duration: number, velocity: number): Note => ({
  id: uid(),
  midi,
  start: Math.round(start * 1000) / 1000,
  duration: Math.max(0.05, Math.round(duration * 1000) / 1000),
  velocity: Math.min(1, Math.max(0.2, velocity)),
});

// ---- Harmony ----------------------------------------------------------------

/** Every chord symbol the style uses in this mode. */
function vocabulary(style: Style, key: Key): string[] {
  const set = new Set<string>([...style.progressions[key.mode].flat(), ...style.cadence[key.mode]]);
  return [...set];
}

/**
 * Pick a chord for each bar of the user's tune: the style chord whose tones
 * best cover the melody notes in that bar, favouring strong beats.
 */
function harmonizeBars(source: Note[], bars: number, bpb: number, style: Style, key: Key): Chord[] {
  const symbols = vocabulary(style, key);
  const chords = symbols.map((s) => chordFromSymbol(s, key));
  const tonicIdx = symbols.findIndex((s) => /^(I|i)([^IVv]|$)/.test(s));
  const out: Chord[] = [];

  for (let b = 0; b < bars; b++) {
    const lo = b * bpb;
    const hi = lo + bpb;
    const inBar = source.filter((n) => n.start < hi && n.start + n.duration > lo);
    if (!inBar.length) {
      out.push(out.at(-1) ?? chords[Math.max(0, tonicIdx)]);
      continue;
    }
    let best = 0;
    let bestScore = -Infinity;
    chords.forEach((c, i) => {
      const pcs = chordPitchClasses(c);
      let score = 0;
      for (const n of inBar) {
        const overlap = Math.min(hi, n.start + n.duration) - Math.max(lo, n.start);
        const beat = n.start - lo;
        const strong = beat >= 0 && Math.abs(beat % 2) < 0.01 ? 1.6 : 1;
        const w = overlap * strong;
        const pc = n.midi % 12;
        if (pc === c.root) score += w * 1.3;
        else if (pcs.includes(pc)) score += w;
        else score -= w * 0.45;
      }
      if (i === tonicIdx && (b === 0 || b === bars - 1)) score += 0.4;
      if (out.length && out.at(-1) === c) score -= 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    out.push(chords[best]);
  }
  return out;
}

/** Progression for the new bars: a style progression that ends on the style's cadence. */
function continuationChords(bars: number, style: Style, key: Key, rng: Rng): Chord[] {
  const prog = pick(rng, style.progressions[key.mode]);
  const symbols = Array.from({ length: bars }, (_, i) => prog[i % prog.length]);
  const cadence = style.cadence[key.mode];
  // Short phrases end with the last two cadence chords, long ones with all of them.
  const n = Math.min(bars, bars >= 8 ? cadence.length : Math.min(2, cadence.length));
  for (let i = 0; i < n; i++) symbols[bars - n + i] = cadence[cadence.length - n + i];
  return symbols.map((s) => chordFromSymbol(s, key));
}

// ---- Melody -----------------------------------------------------------------

interface Motif {
  rhythm: Rhythm;
  intervals: number[];
}

/** The rhythm and contour of the last bar of the tune that has notes. */
function extractMotif(source: Note[], bpb: number): Motif | null {
  if (!source.length) return null;
  const sorted = [...source].sort((a, b) => a.start - b.start);
  const lastBar = Math.floor(sorted.at(-1)!.start / bpb);
  for (let bar = lastBar; bar >= 0; bar--) {
    // For chords, keep only the top note (the melody).
    const byStart = new Map<number, Note>();
    for (const n of sorted) {
      if (Math.floor(n.start / bpb) !== bar) continue;
      const k = Math.round(n.start * 4) / 4;
      if (!byStart.has(k) || byStart.get(k)!.midi < n.midi) byStart.set(k, n);
    }
    const line = [...byStart.values()].sort((a, b) => a.start - b.start);
    if (line.length >= 2) {
      const rhythm: Rhythm = line.map((n, i) => {
        const off = Math.round((n.start - bar * bpb) * 4) / 4;
        const next = i + 1 < line.length ? Math.round((line[i + 1].start - bar * bpb) * 4) / 4 : bpb;
        return [off, Math.max(0.25, Math.min(Math.round(n.duration * 4) / 4, next - off))];
      });
      const intervals = line.slice(1).map((n, i) => n.midi - line[i].midi);
      return { rhythm, intervals: [0, ...intervals] };
    }
  }
  return null;
}

function finalBarRhythm(rng: Rng, style: Style, bpb: number): Rhythm {
  const half = bpb / 2;
  const lead = pick(rng, style.rhythms).filter(([o, d]) => o < half && o + d <= half);
  return [...(lead.length ? lead : [[0, half] as [number, number]]), [half, half]];
}

function leapWeight(interval: number, leapiness: number): number {
  const i = Math.abs(interval);
  if (i === 0) return 0.35;
  if (i <= 2) return 1;
  if (i <= 4) return 0.55 + leapiness * 0.45;
  if (i <= 7) return 0.12 + leapiness * 0.5;
  if (i <= 12) return 0.02 + leapiness * 0.15;
  return 0;
}

function writeMelody(
  opts: { source: Note[]; startBeat: number; bars: number; bpb: number },
  chords: Chord[],
  style: Style,
  key: Key,
  rng: Rng,
): Note[] {
  const { source, startBeat, bars, bpb } = opts;
  // Stay around the register you played in.
  let lo = 60;
  let hi = 79;
  let prev = 67;
  if (source.length) {
    const pitches = source.map((n) => n.midi).sort((a, b) => a - b);
    const median = pitches[Math.floor(pitches.length / 2)];
    lo = Math.max(pitches[0] - 3, median - 10);
    hi = Math.min(pitches.at(-1)! + 4, median + 10);
    if (hi - lo < 14) {
      lo = median - 7;
      hi = median + 7;
    }
    prev = [...source].sort((a, b) => a.start - b.start).at(-1)!.midi;
  }
  const center = (lo + hi) / 2;
  const half = (hi - lo) / 2;
  const scale = scaleNotes(key, style.melodyScale[key.mode], lo, hi);
  const motif = extractMotif(source, bpb);

  const out: Note[] = [];
  let prevPrev = prev;
  for (let bar = 0; bar < bars; bar++) {
    const chord = chords[bar];
    const pcs = chordPitchClasses(chord);
    const last = bar === bars - 1;
    const reuse = !!motif && !last && rng() < (bar % 2 === 0 ? style.motifReuse : style.motifReuse * 0.5);
    const rhythm = last ? finalBarRhythm(rng, style, bpb) : reuse ? motif!.rhythm : pick(rng, style.rhythms);

    // Candidates: the style's scale plus this chord's own tones (e.g. a blues 3rd).
    const cands = [...new Set([...scale, ...pcsInRange(pcs, lo, hi)])].sort((a, b) => a - b);

    rhythm.forEach(([off, dur], j) => {
      const strong = j === 0 || Math.abs(off % 2) < 0.01;
      const final = last && j === rhythm.length - 1;
      const target = reuse && motif!.intervals[j] !== undefined && j > 0 ? prev + motif!.intervals[j] : null;
      const weights = cands.map((c) => {
        const chordTone = pcs.includes(c % 12);
        let w = 1;
        if (strong) w *= chordTone ? 5 : 0.25;
        else if (chordTone) w *= 1.5;
        w *= leapWeight(c - prev, style.leapiness);
        if (target !== null) w *= Math.exp(-((c - target) ** 2) / 6) * 3 + 0.15;
        w *= Math.max(0.1, 1 - 0.6 * ((c - center) / half) ** 2);
        if (c === prev && prev === prevPrev) w *= 0.05;
        // The phrase always comes home to the tonic, by the smoothest route.
        if (final) return c % 12 === key.tonic ? Math.max(w, 1e-6) : 0;
        return w;
      });
      const m = weightedPick(rng, cands, weights);
      const start = startBeat + bar * bpb + off;
      out.push(note(m, start, final ? bpb - off : dur * 0.95, (strong ? 0.82 : 0.68) + (rng() - 0.5) * 0.12));
      prevPrev = prev;
      prev = m;
    });
  }
  return out;
}

function pcsInRange(pcs: number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}

// ---- Accompaniment -----------------------------------------------------------

function writeChords(slots: ChordSlot[], style: Style, bpb: number, rng: Rng): Note[] {
  const out: Note[] = [];
  let prevVoicing: number[] | null = null;
  slots.forEach((slot, i) => {
    const lastSlot = i === slots.length - 1;
    // Ninth chords are voiced without the root (the bass has it).
    const c = slot.chord.intervals.length >= 5 ? { ...slot.chord, intervals: slot.chord.intervals.slice(1) } : slot.chord;
    const [lo, hi] = style.comp === 'alberti' ? [50, 70] : [53, 74];
    const v = voiceChord(c, prevVoicing, lo, hi, 4);
    prevVoicing = v;
    const t = slot.start;
    const hit = (off: number, dur: number, vel: number, strum = 0) =>
      v.forEach((m, k) => out.push(note(m, t + off + k * strum, dur - k * strum, vel + (rng() - 0.5) * 0.08)));

    if (lastSlot && slot.continuation) {
      hit(0, slot.duration, 0.65, style.comp === 'sustain' ? 0.04 : 0);
      return;
    }
    switch (style.comp) {
      case 'block':
        hit(0, bpb / 2, 0.66);
        hit(bpb / 2, bpb / 2, 0.58);
        break;
      case 'pulse':
        hit(0, 1.4, 0.66);
        hit(1.5, 1, 0.56);
        hit(3, 0.9, 0.58);
        break;
      case 'charleston':
        hit(0, 1.2, 0.62);
        hit(1.5, 0.45, 0.55);
        if (rng() < 0.5) hit(3, 0.45, 0.5);
        else hit(2.5, 1, 0.52);
        break;
      case 'alberti': {
        const s = [...v].sort((a, b) => a - b);
        const order = [s[0], s[s.length - 1], s[Math.floor(s.length / 2)], s[s.length - 1]];
        for (let k = 0; k < bpb * 2; k++) out.push(note(order[k % 4], t + k * 0.5, 0.48, k % 4 === 0 ? 0.6 : 0.48));
        break;
      }
      case 'shuffle':
        for (const off of [0, 1.5, 2, 3.5]) hit(off, 0.4, off % 1 === 0 ? 0.6 : 0.52);
        break;
      case 'sustain':
        hit(0, slot.duration - 0.1, 0.52, 0.04);
        break;
    }
  });
  return out;
}

function writeBass(slots: ChordSlot[], style: Style, bpb: number, rng: Rng): Note[] {
  const out: Note[] = [];
  const low = (pc: number) => {
    const m = pcAtOrAbove(pc, 36);
    return m > 47 ? m - 12 : m;
  };
  slots.forEach((slot, i) => {
    const c = slot.chord;
    const r = low(c.root);
    const t = slot.start;
    const third = r + (c.intervals[1] ?? 4);
    const fifth = r + (c.intervals[2] ?? 7);
    const lastSlot = i === slots.length - 1;
    if (lastSlot && slot.continuation) {
      out.push(note(r, t, slot.duration, 0.75));
      return;
    }
    switch (style.bass) {
      case 'roots8':
        for (let k = 0; k < bpb * 2; k++) {
          const m = k === bpb * 2 - 1 && rng() < 0.4 ? r + 12 : r;
          out.push(note(m, t + k * 0.5, 0.45, k % 2 === 0 ? 0.72 : 0.6));
        }
        break;
      case 'walking': {
        const next = slots[i + 1] ? low(slots[i + 1].chord.root) : r;
        const approach = next + (rng() < 0.5 ? -1 : 1);
        const line = [r, rng() < 0.5 ? third : fifth, rng() < 0.5 ? fifth : r + 12 - (rng() < 0.5 ? 2 : 0), approach];
        line.forEach((m, k) => out.push(note(m, t + k, 0.9, k === 0 ? 0.75 : 0.65)));
        break;
      }
      case 'whole':
        out.push(note(r, t, bpb - 0.05, 0.6));
        break;
      case 'boogie': {
        const pattern = [0, third - r, 7, 9, 10, 9, 7, third - r];
        pattern.forEach((iv, k) => out.push(note(r + iv, t + k * 0.5, 0.45, k % 2 === 0 ? 0.72 : 0.6)));
        break;
      }
      case 'lofi':
        out.push(note(r, t, 1.4, 0.7));
        out.push(note(fifth, t + 2.5, 0.45, 0.55));
        out.push(note(r, t + 3, 0.9, 0.62));
        break;
    }
  });
  return out;
}

/** Push off-beat eighths later for a swing feel. */
function swing(notes: Note[], amount: number): Note[] {
  if (!amount) return notes;
  const shift = amount * 0.5;
  return notes.map((n) => {
    const frac = n.start % 1;
    if (Math.abs(frac - 0.5) < 0.02) return { ...n, start: n.start + shift, duration: Math.max(0.1, n.duration - shift) };
    if (frac < 0.02 && Math.abs(n.duration - 0.5) < 0.06) return { ...n, duration: n.duration + shift };
    return n;
  });
}

// ---- Entry point -------------------------------------------------------------

/** How many whole bars a tune occupies (a slightly held last note doesn't count). */
export function tuneBars(source: Note[], bpb: number): number {
  const end = source.reduce((e, n) => Math.max(e, n.start + n.duration), 0);
  return Math.ceil(Math.max(0, end - 0.25) / bpb);
}

export function suggest(opts: SuggestOptions): Suggestion {
  const style = styleById(opts.style);
  const rng = mulberry32(opts.seed);
  const bpb = opts.beatsPerBar;
  const { key, confidence } = detectKey(opts.source);

  const sourceBars = tuneBars(opts.source, bpb);
  const startBeat = sourceBars * bpb;
  const bars = Math.max(1, opts.bars);

  const before = opts.harmonizeSource ? harmonizeBars(opts.source, sourceBars, bpb, style, key) : [];
  const after = continuationChords(bars, style, key, rng);

  const chart: ChordSlot[] = [
    ...before.map((chord, b) => ({ start: b * bpb, duration: bpb, chord, name: chordName(chord), continuation: false })),
    ...after.map((chord, b) => ({ start: startBeat + b * bpb, duration: bpb, chord, name: chordName(chord), continuation: true })),
  ];

  const melody = opts.parts.melody ? writeMelody({ source: opts.source, startBeat, bars, bpb }, after, style, key, rng) : [];
  const chords = opts.parts.chords ? writeChords(chart, style, bpb, rng) : [];
  const bass = opts.parts.bass ? writeBass(chart, style, bpb, rng) : [];

  return {
    key,
    confidence,
    startBeat,
    endBeat: startBeat + bars * bpb,
    melody: swing(melody, style.swing),
    chords: swing(chords, style.swing),
    bass: swing(bass, style.swing),
    chart,
    style: style.id,
  };
}
