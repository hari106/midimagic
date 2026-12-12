import { useRef } from 'react';
import { useTransportFrame } from '../../core/audio/useTransportFrame';

/** Bar.beat.sixteenth readout that follows playback without re-rendering React. */
export function PositionReadout({ beatsPerBar, restBeat }: { beatsPerBar: number; restBeat: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useTransportFrame((beats, playing) => {
    const b = playing ? beats : restBeat;
    const bar = Math.floor(b / beatsPerBar) + 1;
    const beat = Math.floor(b % beatsPerBar) + 1;
    const sixteenth = Math.floor((b % 1) * 4) + 1;
    if (el.current) el.current.textContent = `${bar}.${beat}.${sixteenth}`;
  });
  return <span ref={el} className="position">1.1.1</span>;
}
