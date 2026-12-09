import { Midi } from '@tonejs/midi';
import type { InstrumentId } from '../audio/instruments';
import type { Project } from '../model/types';

/** General MIDI program numbers closest to each built-in sound. */
const GM_PROGRAM: Record<InstrumentId, number> = {
  piano: 0,
  epiano: 4,
  synth: 81,
  pad: 89,
  pluck: 45,
  organ: 16,
};

export function projectToMidi(p: Project): Uint8Array {
  const midi = new Midi();
  midi.header.setTempo(p.bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [p.beatsPerBar, 4] });
  midi.header.name = 'MIDIMagic';
  const ppq = midi.header.ppq;

  p.tracks.forEach((t, i) => {
    const track = midi.addTrack();
    track.name = t.name;
    track.channel = i >= 9 ? i + 1 : i; // skip the GM drum channel
    track.instrument.number = GM_PROGRAM[t.instrument];
    for (const n of t.notes) {
      track.addNote({
        midi: n.midi,
        ticks: Math.round(n.start * ppq),
        durationTicks: Math.max(1, Math.round(n.duration * ppq)),
        velocity: n.velocity,
      });
    }
  });
  return midi.toArray();
}

export function downloadMidi(p: Project, filename = 'midimagic.mid'): void {
  const bytes = projectToMidi(p);
  const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'audio/midi' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
