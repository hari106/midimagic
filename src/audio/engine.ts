import * as Tone from 'tone';
import { INSTRUMENTS, type InstrumentId } from './instruments';

const FALLBACK: InstrumentId = 'epiano';

/**
 * Thin wrapper around Tone.js: one active instrument routed through
 * a little reverb, with sustain-pedal handling.
 */
class AudioEngine {
  private instrument: Tone.PolySynth | Tone.Sampler | null = null;
  private instrumentId: InstrumentId | null = null;
  private readonly volume = new Tone.Volume(-6);
  private readonly reverb = new Tone.Reverb({ decay: 2.2, wet: 0.18 });
  private sustain = false;
  private readonly held = new Set<number>();
  private readonly sustained = new Set<number>();

  constructor() {
    this.volume.chain(this.reverb, Tone.getDestination());
  }

  /** Browsers only allow audio after a user gesture. */
  async start(): Promise<void> {
    if (Tone.getContext().state !== 'running') await Tone.start();
  }

  get isRunning(): boolean {
    return Tone.getContext().state === 'running';
  }

  /**
   * Switch instrument. Sample-based ones load over the network; if that
   * fails or takes too long we fall back to a synth so the app stays playable.
   * Returns the id that is actually active.
   */
  async setInstrument(id: InstrumentId): Promise<InstrumentId> {
    if (id === this.instrumentId) return id;
    this.allNotesOff();
    this.instrument?.dispose();
    this.instrument = null;
    const def = INSTRUMENTS.find((i) => i.id === id)!;
    const inst = def.create();
    if (inst instanceof Tone.Sampler) {
      try {
        await Promise.race([
          Tone.loaded(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000)),
        ]);
        if (!inst.loaded) throw new Error('samples missing');
      } catch {
        inst.dispose();
        return this.setInstrument(FALLBACK);
      }
    }
    inst.connect(this.volume);
    this.instrument = inst;
    this.instrumentId = id;
    return id;
  }

  setVolume(db: number): void {
    this.volume.volume.rampTo(db, 0.05);
  }

  noteOn(midi: number, velocity = 0.8): void {
    if (!this.instrument) return;
    const freq = Tone.Frequency(midi, 'midi').toFrequency();
    if (this.sustained.has(midi)) {
      this.instrument.triggerRelease(freq);
      this.sustained.delete(midi);
    }
    this.held.add(midi);
    this.instrument.triggerAttack(freq, Tone.now(), velocity);
  }

  noteOff(midi: number): void {
    if (!this.instrument || !this.held.has(midi)) return;
    this.held.delete(midi);
    if (this.sustain) {
      this.sustained.add(midi);
      return;
    }
    this.instrument.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now());
  }

  setSustain(on: boolean): void {
    this.sustain = on;
    if (!on && this.instrument) {
      for (const midi of this.sustained) {
        this.instrument.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now());
      }
      this.sustained.clear();
    }
  }

  allNotesOff(): void {
    this.instrument?.releaseAll();
    this.held.clear();
    this.sustained.clear();
  }
}

export const engine = new AudioEngine();
