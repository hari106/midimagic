import { describe, expect, it } from 'vitest';
import type { Note } from '../../core/project/types';
import { suggest, tuneBars } from './generate';
import { STYLES } from './styles';
import { chordFromSymbol, chordName, detectKey, SCALES, voiceChord } from './theory';

const n = (midi: number, start: number, duration = 1): Note => ({ id: `${midi}-${start}`, midi, start, duration, velocity: 0.8 });

// "Twinkle twinkle" in C: C C G G A A G-
const twinkle = [60, 60, 67, 67, 69, 69].map((m, i) => n(m, i)).concat(n(67, 6, 2));
// A minor phrase: A C E D C B A
const aMinor = [69, 72, 76, 74, 72, 71, 69].map((m, i) => n(m, i)).concat(n(69, 7, 1), n(57, 0, 4), n(64, 4, 4));

describe('key detection', () => {
  it('finds C major', () => {
    expect(detectKey(twinkle).key).toEqual({ tonic: 0, mode: 'major' });
  });
  it('finds A minor', () => {
    expect(detectKey(aMinor).key).toEqual({ tonic: 9, mode: 'minor' });
  });
  it('defaults to C major with no notes', () => {
    expect(detectKey([]).key).toEqual({ tonic: 0, mode: 'major' });
  });
});

describe('chords', () => {
  const C = { tonic: 0, mode: 'major' as const };
  const Am = { tonic: 9, mode: 'minor' as const };
  it.each([
    ['I', C, 'C'],
    ['vi', C, 'Am'],
    ['ii7', C, 'Dm7'],
    ['V7', C, 'G7'],
    ['I7', C, 'Cmaj7'],
    ['Idom7', C, 'C7'],
    ['bVII', C, 'Bb'.replace('Bb', 'A#')],
    ['vii', C, 'Bdim'],
    ['i', Am, 'Am'],
    ['V', Am, 'E'],
    ['v7', Am, 'Em7'],
    ['VI', Am, 'F'],
    ['ii9', C, 'Dm9'],
  ])('%s in %o is %s', (sym, key, name) => {
    expect(chordName(chordFromSymbol(sym, key))).toBe(name);
  });

  it('voices chords smoothly', () => {
    const C = { tonic: 0, mode: 'major' as const };
    const v1 = voiceChord(chordFromSymbol('I', C), null);
    const v2 = voiceChord(chordFromSymbol('IV', C), v1);
    const moved = v2.reduce((s, m, i) => s + Math.abs(m - v1[i]), 0);
    expect(moved).toBeLessThanOrEqual(4); // C-E-G → C-F-A moves 3 semitones
  });
});

describe('suggest', () => {
  for (const style of STYLES) {
    for (const [name, src, tonic] of [['twinkle', twinkle, 0], ['a minor', aMinor, 9], ['empty', [], 0]] as const) {
      it(`${style.id}: continues ${name}`, () => {
        for (let seed = 1; seed <= 20; seed++) {
          const s = suggest({
            source: src as Note[],
            style: style.id,
            bars: 4,
            beatsPerBar: 4,
            seed,
            parts: { melody: true, chords: true, bass: true },
            harmonizeSource: true,
          });
          expect(s.key.tonic).toBe(tonic);
          expect(s.startBeat).toBe(src.length ? 8 : 0);
          expect(s.endBeat).toBe(s.startBeat + 16);
          // Melody sits entirely in the new bars and ends on the tonic.
          expect(s.melody.length).toBeGreaterThan(4);
          for (const m of s.melody) {
            expect(m.start).toBeGreaterThanOrEqual(s.startBeat);
            expect(m.start + m.duration).toBeLessThanOrEqual(s.endBeat + 0.01);
          }
          const last = [...s.melody].sort((a, b) => a.start - b.start).at(-1)!;
          expect(last.midi % 12).toBe(s.key.tonic);
          // Melody notes are in the style scale or the chord of the moment.
          const scale = SCALES[style.melodyScale[s.key.mode]].map((i) => (i + s.key.tonic) % 12);
          for (const m of s.melody) {
            const slot = s.chart.find((c) => m.start >= c.start && m.start < c.start + c.duration)!;
            const chordPcs = slot.chord.intervals.map((i) => (slot.chord.root + i) % 12);
            expect(scale.includes(m.midi % 12) || chordPcs.includes(m.midi % 12)).toBe(true);
          }
          // Chord chart covers the tune and the continuation, ending on the tonic chord.
          expect(s.chart.length).toBe((src.length ? 2 : 0) + 4);
          expect(s.chart.at(-1)!.chord.root).toBe(s.key.tonic);
          // Bass stays low, everything in MIDI range.
          for (const b of s.bass) expect(b.midi).toBeLessThan(60);
          for (const x of [...s.melody, ...s.chords, ...s.bass]) {
            expect(x.duration).toBeGreaterThan(0);
            expect(x.midi).toBeGreaterThan(20);
            expect(x.midi).toBeLessThan(109);
          }
        }
      });
    }
  }

  it('is repeatable for a seed and varies across seeds', () => {
    const opts = { source: twinkle, style: 'pop' as const, bars: 4, beatsPerBar: 4, parts: { melody: true, chords: true, bass: true }, harmonizeSource: true };
    const a = suggest({ ...opts, seed: 7 }).melody.map((x) => [x.midi, x.start]);
    const b = suggest({ ...opts, seed: 7 }).melody.map((x) => [x.midi, x.start]);
    const c = suggest({ ...opts, seed: 8 }).melody.map((x) => [x.midi, x.start]);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('harmonizes twinkle with C under the opening bar', () => {
    const s = suggest({ source: twinkle, style: 'classical', bars: 4, beatsPerBar: 4, seed: 1, parts: { melody: true, chords: true, bass: true }, harmonizeSource: true });
    expect(s.chart[0].name).toBe('C');
  });
});

describe('tuneBars', () => {
  it('counts whole bars, ignoring a slightly held last note', () => {
    expect(tuneBars([], 4)).toBe(0);
    expect(tuneBars(twinkle, 4)).toBe(2);
    expect(tuneBars([n(60, 0, 4.2)], 4)).toBe(1);
    expect(tuneBars([n(60, 12, 1)], 4)).toBe(4);
  });
});
