/** A beat position as a CSS percentage of the song, clamped to its end. */
export function percentLeft(beat: number, totalBeats: number) {
  return `${(Math.min(beat, totalBeats) / totalBeats) * 100}%`;
}
