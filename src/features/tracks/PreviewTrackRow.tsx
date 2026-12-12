import type { ReactNode } from 'react';
import { INSTRUMENTS } from '../../core/audio/instruments';
import type { Track } from '../../core/project/types';

/** A read-only row for a suggested part that hasn't been kept yet. */
export function PreviewTrackRow({ track: t, children }: { track: Track; children: ReactNode }) {
  return (
    <div className="track-row preview" style={{ ['--track-color' as string]: t.color }}>
      <div className="track-head">
        <div className="track-title">
          <span className="swatch" />
          <span className="track-name static">{t.name}</span>
        </div>
        <span className="muted small">Suggestion preview · {INSTRUMENTS.find((i) => i.id === t.instrument)?.label}</span>
      </div>
      {children}
    </div>
  );
}
