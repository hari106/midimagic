import { useEffect, useRef } from 'react';
import { Transport } from '../audio/transport';

/** Calls `fn` every animation frame with the transport position in beats. */
export function useTransportFrame(fn: (beats: number, playing: boolean) => void) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      fnRef.current(Transport.position(), Transport.state === 'started');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}
