import { useEffect, useRef, useState } from 'react';
import type { Track } from '@core/project/types';
import { useLatest } from '@shared/hooks/useLatest';
import { MIDDLE_C } from '@shared/music/notes';
import { DEFAULT_ZOOM, KEYS_WIDTH, MAX_ZOOM, MIN_FIT_ZOOM, MIN_ZOOM, ROW, ZOOM_STEP } from './geometry';

/**
 * Zoom (px per beat) and scroll for the piano roll. Fits the song to the
 * width when its length changes, and scrolls to the notes on track switch.
 */
export function useRollViewport(track: Track, high: number, totalBeats: number) {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useLatest({ notes: track.notes, high });

  // Scroll so the notes (or middle C) are in view when switching tracks.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const { notes, high: top } = latest.current;
    const target = notes.length ? notes.reduce((s, n) => s + n.midi, 0) / notes.length : MIDDLE_C;
    el.scrollTop = (top - target) * ROW - el.clientHeight / 2;
  }, [track.id, latest]);

  // Start zoomed so the whole song fits the editor's width.
  useEffect(() => {
    const el = scroller.current;
    if (el) setZoom(Math.max(MIN_FIT_ZOOM, Math.min(MAX_ZOOM, Math.floor((el.clientWidth - KEYS_WIDTH) / totalBeats))));
  }, [totalBeats]);

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));

  return { zoom, scroller, zoomIn, zoomOut };
}
