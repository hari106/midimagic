import { useRef } from 'react';
import { useTransportFrame } from '../hooks/useTransportFrame';

interface Props {
  /** Maps a beat position to a CSS `left` value. */
  toLeft: (beats: number) => string;
  /** Where the playhead rests when stopped. */
  restBeat: number;
}

/** A vertical line that follows playback without re-rendering React. */
export function Playhead({ toLeft, restBeat }: Props) {
  const el = useRef<HTMLDivElement>(null);
  useTransportFrame((beats, playing) => {
    if (el.current) el.current.style.left = toLeft(playing ? beats : restBeat);
  });
  return <div ref={el} className="playhead" aria-hidden />;
}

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
