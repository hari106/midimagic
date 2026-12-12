import * as Tone from 'tone';
import type { Track } from '@core/project/types';
import { engine } from './engine';

const transport = Tone.getTransport();
const PPQ = transport.PPQ;

const beatsToTicks = (beats: number) => `${Math.round(beats * PPQ)}i`;

const click = new Tone.Synth({
  oscillator: { type: 'square' },
  envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
  volume: -14,
}).toDestination();

let metronomeOn = true;
let beatsPerBar = 4;
let parts: Tone.Part[] = [];
let stopEvent: number | null = null;

function tick(time: number, accent: boolean) {
  click.triggerAttackRelease(accent ? 1760 : 1175, 0.03, time);
}

// The metronome runs on the transport, so it stays locked to playback.
new Tone.Loop((time) => {
  if (!metronomeOn) return;
  const ticks = transport.getTicksAtTime(time);
  tick(time, Math.round(ticks / PPQ) % beatsPerBar === 0);
}, '4n').start(0);

export const Transport = {
  setBpm(bpm: number) {
    transport.bpm.value = bpm;
  },

  setMetronome(on: boolean) {
    metronomeOn = on;
  },

  /** Loop over the whole song, or stop at its end when loop is off. */
  setLength(bars: number, bpb: number, loop: boolean) {
    beatsPerBar = bpb;
    transport.loopStart = 0;
    transport.loopEnd = beatsToTicks(bars * bpb);
    transport.loop = loop;
    if (stopEvent !== null) transport.clear(stopEvent);
    stopEvent = null;
  },

  /** (Re)build the scheduled notes for every track. Safe to call while playing. */
  schedule(tracks: Track[]) {
    parts.forEach((p) => p.dispose());
    parts = tracks.map((t) => {
      const part = new Tone.Part<{ time: string; midi: number; dur: number; vel: number }>(
        (time, ev) => engine.playNote(t.id, ev.midi, ev.dur, time, ev.vel),
        t.notes.map((n) => ({
          time: beatsToTicks(n.start),
          midi: n.midi,
          // Convert at schedule time, so the duration follows the current tempo.
          dur: Tone.Time(beatsToTicks(n.duration)).toSeconds(),
          vel: n.velocity,
        })),
      );
      part.start(0);
      return part;
    });
  },

  get state() {
    return transport.state;
  },

  /** Current playhead in beats. */
  position(): number {
    return transport.ticks / PPQ;
  },

  play(fromBeat = 0, stopAtBeat?: number) {
    transport.ticks = Math.round(fromBeat * PPQ);
    if (stopEvent !== null) transport.clear(stopEvent);
    stopEvent = null;
    if (stopAtBeat !== undefined && !transport.loop) {
      stopEvent = transport.scheduleOnce(() => Tone.getDraw().schedule(() => Transport.onAutoStop?.(), Tone.now()), beatsToTicks(stopAtBeat));
    }
    transport.start('+0.05');
  },

  /**
   * Play one bar of clicks, then start the transport exactly on the next
   * downbeat. Resolves when the transport starts.
   */
  countIn(bars = 1): Promise<void> {
    const beat = 60 / transport.bpm.value;
    const now = Tone.now() + 0.05;
    const total = bars * beatsPerBar;
    for (let i = 0; i < total; i++) tick(now + i * beat, i % beatsPerBar === 0);
    transport.ticks = 0;
    transport.start(now + total * beat);
    return new Promise((resolve) => setTimeout(resolve, (total * beat + 0.05) * 1000));
  },

  stop() {
    transport.stop();
    transport.ticks = 0;
    if (stopEvent !== null) transport.clear(stopEvent);
    stopEvent = null;
  },

  onAutoStop: null as null | (() => void),
};
