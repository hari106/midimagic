import { useEffect } from 'react';
import { useLatest } from '../../shared/hooks/useLatest';
import { Transport } from './transport';

/** Calls `fn` every animation frame with the transport position in beats. */
export function useTransportFrame(fn: (beats: number, playing: boolean) => void) {
  const fnRef = useLatest(fn);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      fnRef.current(Transport.position(), Transport.state === 'started');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fnRef]);
}
