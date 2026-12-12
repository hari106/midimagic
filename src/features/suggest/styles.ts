import type { InstrumentId } from '../../core/audio/instruments';
import type { Mode, ScaleName } from './theory';

/** [offset in beats from the bar start, duration in beats] */
export type Rhythm = [number, number][];

export type CompPattern = 'block' | 'pulse' | 'charleston' | 'alberti' | 'shuffle' | 'sustain';
export type BassPattern = 'roots8' | 'walking' | 'whole' | 'boogie' | 'lofi';

export interface Style {
  id: StyleId;
  label: string;
  blurb: string;
  /** Chord progressions (one chord per entry), picked at random. */
  progressions: Record<Mode, string[][]>;
  /** Chords used to end the phrase, in order (last one lasts the final bar). */
  cadence: Record<Mode, string[]>;
  melodyScale: Record<Mode, ScaleName>;
  rhythms: Rhythm[];
  /** 0 = only steps, 1 = happy to leap. */
  leapiness: number;
  /** Chance a bar reuses the rhythm of your last bar (call and response). */
  motifReuse: number;
  /** Delay applied to off-beat eighths (0 = straight, 0.33 = triplet swing). */
  swing: number;
  comp: CompPattern;
  bass: BassPattern;
  instruments: { chords: InstrumentId; bass: InstrumentId };
}

export type StyleId = 'pop' | 'jazz' | 'classical' | 'blues' | 'lofi';

export const STYLES: Style[] = [
  {
    id: 'pop',
    label: 'Pop',
    blurb: 'Catchy, singable hooks over the four chords everyone knows.',
    progressions: {
      major: [
        ['I', 'V', 'vi', 'IV'],
        ['vi', 'IV', 'I', 'V'],
        ['I', 'vi', 'IV', 'V'],
        ['IV', 'I', 'V', 'vi'],
      ],
      minor: [
        ['i', 'VI', 'III', 'VII'],
        ['i', 'iv', 'VI', 'V'],
        ['VI', 'VII', 'i', 'i'],
      ],
    },
    cadence: { major: ['IV', 'V', 'I'], minor: ['VI', 'V', 'i'] },
    melodyScale: { major: 'major', minor: 'minor' },
    rhythms: [
      [[0, 1], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]],
      [[0, 0.5], [0.5, 0.5], [1, 1], [2, 1.5], [3.5, 0.5]],
      [[0, 1.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5]],
      [[0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 1.5]],
    ],
    leapiness: 0.35,
    motifReuse: 0.7,
    swing: 0,
    comp: 'pulse',
    bass: 'roots8',
    instruments: { chords: 'pad', bass: 'pluck' },
  },
  {
    id: 'jazz',
    label: 'Jazz',
    blurb: 'ii–V–I changes, seventh chords, swung lines and a walking bass.',
    progressions: {
      major: [
        ['ii7', 'V7', 'I7', 'vi7'],
        ['I7', 'vi7', 'ii7', 'V7'],
        ['iii7', 'vi7', 'ii7', 'V7'],
      ],
      minor: [
        ['ii7', 'V7', 'i7', 'i7'],
        ['i7', 'iv7', 'ii7', 'V7'],
      ],
    },
    cadence: { major: ['ii7', 'V7', 'I7'], minor: ['ii7', 'V7', 'i7'] },
    melodyScale: { major: 'major', minor: 'dorian' },
    rhythms: [
      [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 1]],
      [[0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 0.5], [3.5, 0.5]],
      [[0, 1], [1.5, 0.5], [2, 0.5], [2.5, 1.5]],
      [[0, 0.5], [0.5, 1], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 0.5], [3.5, 0.5]],
    ],
    leapiness: 0.55,
    motifReuse: 0.45,
    swing: 0.33,
    comp: 'charleston',
    bass: 'walking',
    instruments: { chords: 'epiano', bass: 'pluck' },
  },
  {
    id: 'classical',
    label: 'Classical',
    blurb: 'Balanced phrases, stepwise melody, Alberti bass and a proper cadence.',
    progressions: {
      major: [
        ['I', 'IV', 'V', 'I'],
        ['I', 'vi', 'ii', 'V'],
        ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'],
      ],
      minor: [
        ['i', 'iv', 'V', 'i'],
        ['i', 'VI', 'iv', 'V'],
      ],
    },
    cadence: { major: ['ii', 'V7', 'I'], minor: ['iv', 'V7', 'i'] },
    melodyScale: { major: 'major', minor: 'harmonicMinor' },
    rhythms: [
      [[0, 1], [1, 1], [2, 1], [3, 1]],
      [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]],
      [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 2]],
      [[0, 2], [2, 1], [3, 1]],
    ],
    leapiness: 0.2,
    motifReuse: 0.75,
    swing: 0,
    comp: 'alberti',
    bass: 'whole',
    instruments: { chords: 'piano', bass: 'piano' },
  },
  {
    id: 'blues',
    label: 'Blues',
    blurb: 'Dominant sevenths, blue notes and a shuffling boogie bass.',
    progressions: {
      major: [
        ['Idom7', 'IVdom7', 'Idom7', 'Idom7'],
        ['IVdom7', 'IVdom7', 'Idom7', 'Idom7'],
        ['Vdom7', 'IVdom7', 'Idom7', 'Vdom7'],
      ],
      minor: [
        ['i7', 'iv7', 'i7', 'i7'],
        ['iv7', 'iv7', 'i7', 'i7'],
        ['VI7', 'V7', 'i7', 'V7'],
      ],
    },
    cadence: { major: ['Vdom7', 'IVdom7', 'Idom7'], minor: ['VI7', 'V7', 'i7'] },
    melodyScale: { major: 'blues', minor: 'blues' },
    rhythms: [
      [[0, 0.5], [0.5, 0.5], [1, 1], [2.5, 0.5], [3, 1]],
      [[0.5, 0.5], [1, 0.5], [1.5, 1.5], [3, 0.5], [3.5, 0.5]],
      [[0, 1.5], [1.5, 0.5], [2, 2]],
    ],
    leapiness: 0.4,
    motifReuse: 0.8,
    swing: 0.33,
    comp: 'shuffle',
    bass: 'boogie',
    instruments: { chords: 'organ', bass: 'pluck' },
  },
  {
    id: 'lofi',
    label: 'Lo-fi',
    blurb: 'Lazy swing, lush ninth chords and plenty of space.',
    progressions: {
      major: [
        ['IV7', 'iii7', 'ii7', 'I7'],
        ['ii9', 'V9', 'I7', 'vi9'],
        ['I7', 'IV7', 'iii7', 'vi7'],
      ],
      minor: [
        ['i9', 'iv9', 'VII7', 'III7'],
        ['VI7', 'v7', 'i9', 'i9'],
      ],
    },
    cadence: { major: ['ii9', 'V9', 'I7'], minor: ['iv9', 'v7', 'i9'] },
    melodyScale: { major: 'majorPentatonic', minor: 'minorPentatonic' },
    rhythms: [
      [[0, 1.5], [2, 0.5], [2.5, 1.5]],
      [[0.5, 1], [2, 1], [3.5, 0.5]],
      [[0, 0.5], [0.5, 2.5], [3.5, 0.5]],
    ],
    leapiness: 0.45,
    motifReuse: 0.55,
    swing: 0.25,
    comp: 'sustain',
    bass: 'lofi',
    instruments: { chords: 'epiano', bass: 'pluck' },
  },
];

export const styleById = (id: StyleId) => STYLES.find((s) => s.id === id)!;
