import { useState } from 'react';
import { engine } from '../core/audio/engine';

/** Browsers only allow sound after a user gesture: `start` must run from a click. */
export function useAudioStart() {
  const [ready, setReady] = useState(false);
  const start = async () => {
    await engine.start();
    setReady(true);
  };
  return { ready, start };
}
