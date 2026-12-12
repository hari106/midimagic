import * as Tone from 'tone';

export type InstrumentId = 'piano' | 'epiano' | 'synth' | 'pad' | 'pluck' | 'organ';

export interface InstrumentDef {
  id: InstrumentId;
  label: string;
  create: () => Tone.PolySynth | Tone.Sampler;
}

const SALAMANDER = 'https://tonejs.github.io/audio/salamander/';

export const INSTRUMENTS: InstrumentDef[] = [
  {
    id: 'piano',
    label: 'Grand Piano',
    create: () =>
      new Tone.Sampler({
        urls: {
          A0: 'A0.mp3', C1: 'C1.mp3', 'D#1': 'Ds1.mp3', 'F#1': 'Fs1.mp3',
          A1: 'A1.mp3', C2: 'C2.mp3', 'D#2': 'Ds2.mp3', 'F#2': 'Fs2.mp3',
          A2: 'A2.mp3', C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3',
          A3: 'A3.mp3', C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3',
          A4: 'A4.mp3', C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3',
          A5: 'A5.mp3', C6: 'C6.mp3', 'D#6': 'Ds6.mp3', 'F#6': 'Fs6.mp3',
          A6: 'A6.mp3', C7: 'C7.mp3', 'D#7': 'Ds7.mp3', 'F#7': 'Fs7.mp3',
          A7: 'A7.mp3', C8: 'C8.mp3',
        },
        release: 1,
        baseUrl: SALAMANDER,
      }),
  },
  {
    id: 'epiano',
    label: 'Electric Piano',
    create: () =>
      new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3,
        modulationIndex: 10,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 1.2, sustain: 0.2, release: 1.2 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0.1, release: 0.6 },
      }),
  },
  {
    id: 'synth',
    label: 'Saw Lead',
    create: () =>
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsawtooth', count: 3, spread: 20 },
        envelope: { attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.4 },
      }),
  },
  {
    id: 'pad',
    label: 'Warm Pad',
    create: () =>
      new Tone.PolySynth(Tone.AMSynth, {
        harmonicity: 1.5,
        oscillator: { type: 'fattriangle', count: 3, spread: 30 },
        envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 2.5 },
      }),
  },
  {
    id: 'pluck',
    label: 'Pluck',
    create: () =>
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle8' },
        envelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 },
      }),
  },
  {
    id: 'organ',
    label: 'Organ',
    create: () =>
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'custom', partials: [1, 0.6, 0.4, 0, 0.25, 0, 0.15] },
        envelope: { attack: 0.01, decay: 0.05, sustain: 1, release: 0.15 },
      }),
  },
];
