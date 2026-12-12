import { useEffect, useState } from 'react';
import { useLatest } from '@shared/hooks/useLatest';
import { MidiStatus } from './midiStatus';

interface Options {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustain: (on: boolean) => void;
}

const supported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;

/** Listens to every connected hardware MIDI input via the Web MIDI API. */
export function useMidiInput(options: Options) {
  const [status, setStatus] = useState<MidiStatus>(supported ? MidiStatus.Pending : MidiStatus.Unsupported);
  const [devices, setDevices] = useState<string[]>([]);
  const handlers = useLatest(options);

  useEffect(() => {
    if (!supported) return;
    let access: MIDIAccess | null = null;
    let cancelled = false;

    const handleMessage = (e: MIDIMessageEvent) => {
      if (!e.data) return;
      const [statusByte, d1, d2] = e.data;
      const type = statusByte & 0xf0;
      const h = handlers.current;
      if (type === 0x90 && d2 > 0) h.onNoteOn(d1, d2 / 127);
      else if (type === 0x80 || (type === 0x90 && d2 === 0)) h.onNoteOff(d1);
      else if (type === 0xb0 && d1 === 64) h.onSustain(d2 >= 64);
    };

    const bind = () => {
      if (!access) return;
      const names: string[] = [];
      access.inputs.forEach((input) => {
        input.onmidimessage = handleMessage;
        names.push(input.name ?? 'MIDI device');
      });
      setDevices(names);
    };

    navigator
      .requestMIDIAccess()
      .then((a) => {
        if (cancelled) return;
        access = a;
        setStatus(MidiStatus.Ready);
        bind();
        a.onstatechange = bind;
      })
      .catch(() => {
        if (!cancelled) setStatus(MidiStatus.Denied);
      });

    return () => {
      cancelled = true;
      if (access) {
        access.onstatechange = null;
        access.inputs.forEach((input) => (input.onmidimessage = null));
      }
    };
  }, [handlers]);

  return { status, devices };
}
