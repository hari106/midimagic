export const SEMITONES_PER_OCTAVE = 12;
/** MIDI note number of middle C (C4). */
export const MIDDLE_C = 60;

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** MIDI note number to a name like "C4" (middle C = 60). */
export function midiToName(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function isBlackKey(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(midi % 12);
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Computer keyboard layout, two rows like a piano:
 * the home row plays white keys, the row above plays black keys.
 * Values are semitone offsets from the current base octave's C.
 */
export const COMPUTER_KEY_MAP: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
  k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17,
};

/** Semitones from the base note to the highest computer-keyboard shortcut. */
export const COMPUTER_KEY_SPAN = Math.max(...Object.values(COMPUTER_KEY_MAP));

/** Reverse lookup so the on-screen keys can show their shortcut. */
export function shortcutFor(midi: number, baseMidi: number): string | undefined {
  const offset = midi - baseMidi;
  return Object.entries(COMPUTER_KEY_MAP).find(([, v]) => v === offset)?.[0];
}
