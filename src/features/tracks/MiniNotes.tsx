import type { Track } from '../../core/project/types';

/** A tiny overview of a track's notes, scaled to fit its lane. */
export function MiniNotes({ track, totalBeats }: { track: Track; totalBeats: number }) {
  if (!track.notes.length) return <span className="lane-empty">Empty. Select this track and press ● to record.</span>;
  let lo = 127;
  let hi = 0;
  for (const n of track.notes) {
    lo = Math.min(lo, n.midi);
    hi = Math.max(hi, n.midi);
  }
  const span = Math.max(12, hi - lo + 1);
  const pad = (span - (hi - lo + 1)) / 2;
  return (
    <>
      {track.notes.map((n) => (
        <div
          key={n.id}
          className="mini-note"
          style={{
            left: `${(n.start / totalBeats) * 100}%`,
            width: `${Math.max(0.3, (n.duration / totalBeats) * 100)}%`,
            bottom: `${((n.midi - lo + pad) / span) * 88 + 4}%`,
            background: track.color,
          }}
        />
      ))}
    </>
  );
}
