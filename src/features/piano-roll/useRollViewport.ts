import { useEffect, useRef, useState } from 'react';
import type { Track } from '../../core/project/types';
import { useLatest } from '../../shared/hooks/useLatest';
import { ROW } from './geometry';

/**
 * Zoom (px per beat) and scroll for the piano roll. Fits the song to the
 * width when its length changes, and scrolls to the notes on track switch.
 */
export function useRollViewport(track: Track, high: number, totalBeats: number) {
  const [zoom, setZoom] = useState(56);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useLatest({ notes: track.notes, high });

  // Scroll so the notes (or middle C) are in view when switching tracks.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const { notes, high: top } = latest.current;
    const target = notes.length ? notes.reduce((s, n) => s + n.midi, 0) / notes.length : 60;
    el.scrollTop = (top - target) * ROW - el.clientHeight / 2;
  }, [track.id, latest]);

  // Start zoomed so the whole song fits the editor's width.
  useEffect(() => {
    const el = scroller.current;
    if (el) setZoom(Math.max(32, Math.min(160, Math.floor((el.clientWidth - 56) / totalBeats))));
  }, [totalBeats]);

  const zoomIn = () => setZoom((z) => Math.min(160, z + 12));
  const zoomOut = () => setZoom((z) => Math.max(20, z - 12));

  return { zoom, scroller, zoomIn, zoomOut };
}
