import type { InstrumentId } from '@core/audio/instruments';

/** All times are in beats (quarter notes) from the start of the song. */
export interface Note {
  id: string;
  midi: number;
  start: number;
  duration: number;
  velocity: number;
}

export interface Track {
  id: string;
  name: string;
  instrument: InstrumentId;
  color: string;
  notes: Note[];
  volume: number; // dB
  muted: boolean;
  solo: boolean;
  /** Set on the read-only tracks that preview a suggestion. */
  preview?: boolean;
}

/** Grid size in beats. 0 means quantize off. */
export type Grid = 0 | 1 | 0.5 | 0.25;

export interface Project {
  bpm: number;
  lengthBars: number;
  beatsPerBar: number;
  tracks: Track[];
  selectedTrackId: string;
  quantize: Grid;
  loop: boolean;
  metronome: boolean;
  /** One bar of clicks before recording starts. */
  countIn: boolean;
}

export const TRACK_COLORS = ['#7c5cff', '#ff5ca8', '#3ddc97', '#ffb547', '#4cc9f0', '#f72585', '#b5e48c', '#ff8c42'];

export const uid = () => Math.random().toString(36).slice(2, 10);
