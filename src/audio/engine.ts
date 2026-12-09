import * as Tone from 'tone';
import { INSTRUMENTS, type InstrumentId } from './instruments';

const FALLBACK: InstrumentId = 'epiano';

type Voice = Tone.PolySynth | Tone.Sampler;

interface TrackChannel {
  channel: Tone.Channel;
  instrument: Voice | null;
  instrumentId: InstrumentId | null;
  loading: Promise<InstrumentId> | null;
}

const freq = (midi: number) => Tone.Frequency(midi, 'midi').toFrequency();

/**
 * Audio graph: one channel strip (volume, mute, solo) per track, all going
 * through a shared master volume and a touch of reverb.
 * The "live" track is the one the keyboard plays and records into.
 */
class AudioEngine {
  private readonly master = new Tone.Volume(-6);
  private readonly reverb = new Tone.Reverb({ decay: 2.2, wet: 0.18 });
  private readonly tracks = new Map<string, TrackChannel>();
  private liveTrackId: string | null = null;
  private sustain = false;
  private readonly held = new Set<number>();
  private readonly sustained = new Set<number>();

  constructor() {
    this.master.chain(this.reverb, Tone.getDestination());
  }

  /** Browsers only allow audio after a user gesture. */
  async start(): Promise<void> {
    if (Tone.getContext().state !== 'running') await Tone.start();
  }

  get isRunning(): boolean {
    return Tone.getContext().state === 'running';
  }

  setMasterVolume(db: number): void {
    this.master.volume.rampTo(db, 0.05);
  }

  private channelFor(trackId: string): TrackChannel {
    let tc = this.tracks.get(trackId);
    if (!tc) {
      const channel = new Tone.Channel().connect(this.master);
      tc = { channel, instrument: null, instrumentId: null, loading: null };
      this.tracks.set(trackId, tc);
    }
    return tc;
  }

  /**
   * Make sure a track has the given instrument loaded. Sample-based
   * instruments load over the network; if that fails we fall back to a
   * synth so the app stays playable. Resolves to the id actually in use.
   */
  async setTrackInstrument(trackId: string, id: InstrumentId): Promise<InstrumentId> {
    const tc = this.channelFor(trackId);
    if (tc.instrumentId === id) return id;
    if (tc.loading) await tc.loading;
    if (tc.instrumentId === id) return id;

    const load = async (): Promise<InstrumentId> => {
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
          tc.loading = null;
          return this.setTrackInstrument(trackId, FALLBACK);
        }
      }
      if (trackId === this.liveTrackId) this.releaseLive();
      tc.instrument?.dispose();
      inst.connect(tc.channel);
      tc.instrument = inst;
      tc.instrumentId = id;
      return id;
    };

    tc.loading = load();
    try {
      return await tc.loading;
    } finally {
      tc.loading = null;
    }
  }

  setTrackMix(trackId: string, mix: { volume: number; muted: boolean; solo: boolean }): void {
    const { channel } = this.channelFor(trackId);
    channel.volume.rampTo(mix.volume, 0.05);
    channel.mute = mix.muted;
    channel.solo = mix.solo;
  }

  removeTrack(trackId: string): void {
    const tc = this.tracks.get(trackId);
    if (!tc) return;
    tc.instrument?.dispose();
    tc.channel.dispose();
    this.tracks.delete(trackId);
  }

  instrumentOf(trackId: string): InstrumentId | null {
    return this.tracks.get(trackId)?.instrumentId ?? null;
  }

  trackIds(): string[] {
    return [...this.tracks.keys()];
  }

  /** Scheduled playback of one note (used by the transport). */
  playNote(trackId: string, midi: number, durationSec: number, time: number, velocity: number): void {
    this.tracks.get(trackId)?.instrument?.triggerAttackRelease(freq(midi), durationSec, time, velocity);
  }

  /** Short audition, e.g. when adding a note in the piano roll. */
  preview(trackId: string, midi: number, velocity = 0.7): void {
    this.tracks.get(trackId)?.instrument?.triggerAttackRelease(freq(midi), 0.25, Tone.now(), velocity);
  }

  // ---- Live playing -------------------------------------------------------

  setLiveTrack(trackId: string): void {
    if (trackId === this.liveTrackId) return;
    this.releaseLive();
    this.liveTrackId = trackId;
  }

  private get live(): Voice | null {
    return (this.liveTrackId && this.tracks.get(this.liveTrackId)?.instrument) || null;
  }

  noteOn(midi: number, velocity = 0.8): void {
    const inst = this.live;
    if (!inst) return;
    if (this.sustained.has(midi)) {
      inst.triggerRelease(freq(midi));
      this.sustained.delete(midi);
    }
    this.held.add(midi);
    inst.triggerAttack(freq(midi), Tone.now(), velocity);
  }

  noteOff(midi: number): void {
    const inst = this.live;
    if (!inst || !this.held.has(midi)) return;
    this.held.delete(midi);
    if (this.sustain) {
      this.sustained.add(midi);
      return;
    }
    inst.triggerRelease(freq(midi), Tone.now());
  }

  setSustain(on: boolean): void {
    this.sustain = on;
    const inst = this.live;
    if (!on && inst) {
      for (const midi of this.sustained) inst.triggerRelease(freq(midi), Tone.now());
      this.sustained.clear();
    }
  }

  private releaseLive(): void {
    this.live?.releaseAll();
    this.held.clear();
    this.sustained.clear();
  }
}

export const engine = new AudioEngine();
