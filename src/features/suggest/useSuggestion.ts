import { useMemo, useRef, useState } from 'react';
import type { Action } from '../../core/project/project';
import type { Project, Track } from '../../core/project/types';
import { suggest, tuneBars, type Suggestion } from './generate';
import { styleById, type StyleId } from './styles';

export interface SuggestSettings {
  style: StyleId;
  melody: boolean;
  chords: boolean;
  bass: boolean;
  harmonize: boolean;
}

const DEFAULT_SETTINGS: SuggestSettings = { style: 'pop', melody: true, chords: true, bass: true, harmonize: true };

/**
 * State and actions for "Complete my tune". While a suggestion is showing,
 * `view` is the project plus read-only preview tracks, so it plays and draws
 * alongside the user's own tracks until it is kept or discarded.
 */
export function useSuggestion(project: Project, selectedTrack: Track, dispatch: (a: Action) => void) {
  const [settings, setSettings] = useState<SuggestSettings>(DEFAULT_SETTINGS);
  const [current, setCurrent] = useState<{ result: Suggestion; sourceTrackId: string } | null>(null);
  const seed = useRef(0);

  const sourceTrack = project.tracks.find((t) => t.id === current?.sourceTrackId) ?? selectedTrack;

  const previewTracks = useMemo<Track[]>(() => {
    if (!current) return [];
    const src = project.tracks.find((t) => t.id === current.sourceTrackId);
    const style = styleById(current.result.style);
    const base = { volume: 0, muted: false, solo: false, preview: true };
    const parts: Track[] = [
      { ...base, id: 'preview-melody', name: `${style.label} melody`, instrument: src?.instrument ?? 'piano', color: '#c9b8ff', notes: current.result.melody },
      { ...base, id: 'preview-chords', name: `${style.label} chords`, instrument: style.instruments.chords, color: '#ffa8d2', notes: current.result.chords },
      { ...base, id: 'preview-bass', name: `${style.label} bass`, instrument: style.instruments.bass, color: '#8ff0c4', notes: current.result.bass },
    ];
    return parts.filter((t) => t.notes.length);
  }, [current, project.tracks]);

  const view: Project = useMemo(() => {
    if (!current) return project;
    const bars = Math.max(project.lengthBars, Math.ceil(current.result.endBeat / project.beatsPerBar));
    return { ...project, lengthBars: bars, tracks: [...project.tracks, ...previewTracks] };
  }, [project, current, previewTracks]);

  // The suggestion fills the bars after the tune, up to the song length.
  const run = (patch: Partial<SuggestSettings> = {}, sourceTrackId = selectedTrack.id, songBars = project.lengthBars) => {
    const s = { ...settings, ...patch };
    const src = project.tracks.find((t) => t.id === sourceTrackId) ?? selectedTrack;
    const bars = songBars - tuneBars(src.notes, project.beatsPerBar);
    if (bars <= 0) {
      setCurrent(null);
      return;
    }
    seed.current = seed.current ? (seed.current * 48271) % 2147483647 : Date.now() % 2147483647;
    const result = suggest({
      source: src.notes,
      style: s.style,
      bars,
      beatsPerBar: project.beatsPerBar,
      seed: seed.current,
      parts: { melody: s.melody, chords: s.chords, bass: s.bass },
      harmonizeSource: s.harmonize && src.notes.length > 0,
    });
    setCurrent({ result, sourceTrackId: src.id });
  };

  /** Generates a new idea, continuing the same track if one is showing. */
  const generate = () => run({}, current?.sourceTrackId);

  const changeSettings = (patch: Partial<SuggestSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    // Re-run straight away so switching style feels instant.
    if (current) run(patch, current.sourceTrackId);
  };

  /** Re-fits a showing suggestion to a new song length. */
  const refit = (lengthBars: number) => {
    if (current) run({}, current.sourceTrackId, lengthBars);
  };

  /** Where to start playback to hear the suggestion: one bar before it. */
  const previewStart = () => (current ? Math.max(0, current.result.startBeat - project.beatsPerBar) : null);

  /** Adds the melody to the source track and the chords and bass as new tracks. */
  const accept = () => {
    if (!current) return;
    const { result, sourceTrackId } = current;
    const style = styleById(result.style);
    dispatch({
      type: 'acceptSuggestion',
      sourceTrackId,
      melody: result.melody,
      newTracks: [
        { name: `${style.label} chords`, instrument: style.instruments.chords, notes: result.chords },
        { name: `${style.label} bass`, instrument: style.instruments.bass, notes: result.bass },
      ],
    });
    dispatch({ type: 'selectTrack', trackId: sourceTrackId });
    setCurrent(null);
  };

  const discard = () => setCurrent(null);

  return {
    settings,
    suggestion: current?.result ?? null,
    sourceTrack,
    tuneBars: tuneBars(sourceTrack.notes, project.beatsPerBar),
    /** Melody notes to draw as ghosts over the given track, if the suggestion continues it. */
    ghostNotesFor: (trackId: string) => (current?.sourceTrackId === trackId ? current.result.melody : undefined),
    view,
    generate,
    changeSettings,
    refit,
    previewStart,
    accept,
    discard,
  };
}
