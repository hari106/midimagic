import { describe, expect, it } from 'vitest';
import { detectChord } from './chords';

describe('detectChord', () => {
  it.each([
    [[60, 64, 67], 'C', 'C major, root position'],
    [[64, 67, 72], 'C/E', 'C major, 1st inversion'],
    [[67, 72, 76], 'C/G', 'C major, 2nd inversion'],
    [[57, 60, 64], 'Am', 'A minor, root position'],
    [[55, 59, 62, 65], 'G7', 'G dominant 7th, root position'],
    [[60, 64, 67, 71], 'Cmaj7', 'C major 7th, root position'],
    [[62, 65, 69, 72], 'Dm7', 'D minor 7th, root position'],
    [[59, 62, 65], 'Bdim', 'B diminished, root position'],
    [[60, 65, 67], 'Csus4', 'C suspended 4th, root position'],
    [[70, 74, 77], 'B♭', 'B♭ major, root position'],
    [[63, 67, 70], 'E♭', 'E♭ major, root position'],
    [[66, 70, 73], 'F♯', 'F♯ major, root position'],
    [[60, 63, 67], 'Cm', 'C minor, root position'],
    [[48, 64, 67, 72], 'C', 'C major, root position'],
    [[59, 62, 65, 69], 'Bm7♭5', 'B half-diminished 7th, root position'],
    [[60, 64, 70], 'C7', 'C dominant 7th (no 5th), root position'],
  ])('%j is %s', (notes, name, desc) => {
    const c = detectChord(notes)!;
    expect(c.name).toBe(name);
    expect(c.description).toBe(desc);
  });

  it('prefers the bass note as root for ambiguous sets', () => {
    expect(detectChord([57, 60, 64, 67])!.name).toBe('Am7');
    expect(detectChord([60, 64, 67, 69])!.name).toBe('C6');
  });

  it('returns null for fewer than three pitch classes or clusters', () => {
    expect(detectChord([60, 64])).toBeNull();
    expect(detectChord([60, 72, 64])).toBeNull();
    expect(detectChord([60, 61, 62])).toBeNull();
  });
});
