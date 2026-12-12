import type { InstrumentId } from '@core/audio/instruments';
import { TRACK_COLORS, uid, type Grid, type Note, type Project, type Track } from './types';

export type Action =
  | { type: 'addTrack'; instrument?: InstrumentId }
  | { type: 'removeTrack'; trackId: string }
  | { type: 'updateTrack'; trackId: string; patch: Partial<Omit<Track, 'id' | 'notes'>> }
  | { type: 'selectTrack'; trackId: string }
  | { type: 'addNotes'; trackId: string; notes: Note[] }
  | { type: 'updateNote'; trackId: string; noteId: string; patch: Partial<Omit<Note, 'id'>> }
  | { type: 'removeNotes'; trackId: string; noteIds: string[] }
  | { type: 'clearTrack'; trackId: string }
  | { type: 'quantizeTrack'; trackId: string; grid: Exclude<Grid, 0> }
  | { type: 'set'; patch: Partial<Pick<Project, 'bpm' | 'lengthBars' | 'quantize' | 'loop' | 'metronome' | 'countIn'>> }
  | { type: 'load'; project: Project }
  | {
      type: 'acceptSuggestion';
      sourceTrackId: string;
      melody: Note[];
      newTracks: { name: string; instrument: InstrumentId; notes: Note[] }[];
    };

export function newTrack(index: number, instrument: InstrumentId = 'piano'): Track {
  return {
    id: uid(),
    name: `Track ${index + 1}`,
    instrument,
    color: TRACK_COLORS[index % TRACK_COLORS.length],
    notes: [],
    volume: 0,
    muted: false,
    solo: false,
  };
}

export function emptyProject(): Project {
  const first = newTrack(0);
  return {
    bpm: 100,
    lengthBars: 4,
    beatsPerBar: 4,
    tracks: [first],
    selectedTrackId: first.id,
    quantize: 0.25,
    loop: true,
    metronome: true,
    countIn: true,
  };
}

export function snap(value: number, grid: number): number {
  return grid ? Math.round(value / grid) * grid : value;
}

export function quantizeNotes(notes: Note[], grid: number): Note[] {
  if (!grid) return notes;
  return notes.map((n) => ({
    ...n,
    start: Math.max(0, snap(n.start, grid)),
    duration: Math.max(grid, snap(n.duration, grid)),
  }));
}

export function songEndBeats(p: Project): number {
  let end = 0;
  for (const t of p.tracks) for (const n of t.notes) end = Math.max(end, n.start + n.duration);
  return end;
}

/** Grow the song so every note fits inside it. */
function fitLength(p: Project): Project {
  const needed = Math.max(1, Math.ceil(songEndBeats(p) / p.beatsPerBar));
  return needed > p.lengthBars ? { ...p, lengthBars: needed } : p;
}

const mapTrack = (p: Project, id: string, fn: (t: Track) => Track): Project => ({
  ...p,
  tracks: p.tracks.map((t) => (t.id === id ? fn(t) : t)),
});

export function reducer(p: Project, a: Action): Project {
  switch (a.type) {
    case 'addTrack': {
      const t = newTrack(p.tracks.length, a.instrument);
      // Avoid duplicate names after deletions.
      let n = p.tracks.length + 1;
      while (p.tracks.some((x) => x.name === `Track ${n}`)) n++;
      t.name = `Track ${n}`;
      return { ...p, tracks: [...p.tracks, t], selectedTrackId: t.id };
    }
    case 'removeTrack': {
      if (p.tracks.length <= 1) return p;
      const idx = p.tracks.findIndex((t) => t.id === a.trackId);
      const tracks = p.tracks.filter((t) => t.id !== a.trackId);
      const selectedTrackId =
        p.selectedTrackId === a.trackId ? tracks[Math.max(0, idx - 1)].id : p.selectedTrackId;
      return { ...p, tracks, selectedTrackId };
    }
    case 'updateTrack':
      return mapTrack(p, a.trackId, (t) => ({ ...t, ...a.patch }));
    case 'selectTrack':
      return { ...p, selectedTrackId: a.trackId };
    case 'addNotes':
      return fitLength(mapTrack(p, a.trackId, (t) => ({ ...t, notes: [...t.notes, ...a.notes] })));
    case 'updateNote':
      return fitLength(
        mapTrack(p, a.trackId, (t) => ({
          ...t,
          notes: t.notes.map((n) => (n.id === a.noteId ? { ...n, ...a.patch } : n)),
        })),
      );
    case 'removeNotes': {
      const ids = new Set(a.noteIds);
      return mapTrack(p, a.trackId, (t) => ({ ...t, notes: t.notes.filter((n) => !ids.has(n.id)) }));
    }
    case 'clearTrack':
      return mapTrack(p, a.trackId, (t) => ({ ...t, notes: [] }));
    case 'quantizeTrack':
      return mapTrack(p, a.trackId, (t) => ({ ...t, notes: quantizeNotes(t.notes, a.grid) }));
    case 'set':
      return { ...p, ...a.patch };
    case 'load':
      return a.project;
    case 'acceptSuggestion': {
      let next = mapTrack(p, a.sourceTrackId, (t) => ({ ...t, notes: [...t.notes, ...a.melody] }));
      for (const nt of a.newTracks) {
        if (!nt.notes.length) continue;
        const t = { ...newTrack(next.tracks.length, nt.instrument), name: nt.name, notes: nt.notes };
        next = { ...next, tracks: [...next.tracks, t] };
      }
      return fitLength(next);
    }
  }
}

const STORAGE_KEY = 'midimagic.project.v1';

export function loadProject(): Project {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Project;
      if (Array.isArray(p.tracks) && p.tracks.length) return { ...emptyProject(), ...p };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return emptyProject();
}

export function saveProject(p: Project): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked */
  }
}
