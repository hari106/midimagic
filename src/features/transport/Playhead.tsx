import { useRef } from 'react';
import { useTransportFrame } from '../../core/audio/useTransportFrame';
import './Playhead.css';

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
