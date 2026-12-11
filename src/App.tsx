import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { engine } from './audio/engine';
import { INSTRUMENTS } from './audio/instruments';
import { Transport } from './audio/transport';
import { ChordDisplay } from './components/ChordDisplay';
import { Keyboard } from './components/Keyboard';
import { PianoRoll } from './components/PianoRoll';
import { SuggestPanel, type SuggestSettings } from './components/SuggestPanel';
import { TrackList } from './components/TrackList';
import { TransportBar } from './components/TransportBar';
import { useComputerKeyboard } from './hooks/useComputerKeyboard';
import { useMidiInput } from './hooks/useMidiInput';
import { downloadMidi } from './lib/midiExport';
import { midiToName } from './lib/notes';
import { emptyProject, loadProject, quantizeNotes, reducer, saveProject, songEndBeats } from './model/project';
import { uid, type Note, type Project, type Track } from './model/types';
import { suggest, tuneBars, type Suggestion } from './suggest/generate';
import { styleById } from './suggest/styles';
import './App.css';

const KEYBOARD_START = 48; // C3
const KEYBOARD_END = 84; // C6
const MIN_BASE = 24;
const MAX_BASE = 96;

export default function App() {
  const [project, dispatch] = useReducer(reducer, undefined, loadProject);
  const [audioReady, setAudioReady] = useState(false);
  const [loading, setLoading] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [volume, setVolume] = useState(-6);
  const [baseMidi, setBaseMidi] = useState(60); // computer keys start at C4
  const [showLabels, setShowLabels] = useState(true);
  const [sustain, setSustainState] = useState(false);
  const [active, setActive] = useState<Set<number>>(new Set());
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [restBeat, setRestBeat] = useState(0);

  const selectedTrack = project.tracks.find((t) => t.id === project.selectedTrackId) ?? project.tracks[0];

  // ---- Suggestions ("Complete my tune") -----------------------------------
  const [settings, setSettings] = useState<SuggestSettings>({
    style: 'pop',
    melody: true,
    chords: true,
    bass: true,
    harmonize: true,
  });
  const [suggestion, setSuggestion] = useState<{ result: Suggestion; sourceTrackId: string } | null>(null);
  const seed = useRef(0);

  // While a suggestion is showing, it plays and draws as read-only preview tracks.
  const previewTracks = useMemo<Track[]>(() => {
    if (!suggestion) return [];
    const src = project.tracks.find((t) => t.id === suggestion.sourceTrackId);
    const style = styleById(suggestion.result.style);
    const base = { volume: 0, muted: false, solo: false, preview: true };
    const parts: Track[] = [
      { ...base, id: 'preview-melody', name: `${style.label} melody`, instrument: src?.instrument ?? 'piano', color: '#c9b8ff', notes: suggestion.result.melody },
      { ...base, id: 'preview-chords', name: `${style.label} chords`, instrument: style.instruments.chords, color: '#ffa8d2', notes: suggestion.result.chords },
      { ...base, id: 'preview-bass', name: `${style.label} bass`, instrument: style.instruments.bass, color: '#8ff0c4', notes: suggestion.result.bass },
    ];
    return parts.filter((t) => t.notes.length);
  }, [suggestion, project.tracks]);

  const view: Project = useMemo(() => {
    if (!suggestion) return project;
    const bars = Math.max(project.lengthBars, Math.ceil(suggestion.result.endBeat / project.beatsPerBar));
    return { ...project, lengthBars: bars, tracks: [...project.tracks, ...previewTracks] };
  }, [project, suggestion, previewTracks]);
  const totalBeats = view.lengthBars * view.beatsPerBar;

  // Refs so the note handlers stay stable while reading fresh state.
  const recordingRef = useRef(false);
  const pending = useRef(new Map<number, { start: number; velocity: number }>());
  const projectRef = useRef(project);
  const viewRef = useRef(view);
  useEffect(() => {
    projectRef.current = project;
    viewRef.current = view;
  });

  // ---- Persist ------------------------------------------------------------
  useEffect(() => saveProject(project), [project]);

  // ---- Keep the audio graph in step with the project ----------------------
  useEffect(() => {
    if (!audioReady) return;
    const ids = new Set(view.tracks.map((t) => t.id));
    for (const id of engine.trackIds()) if (!ids.has(id)) engine.removeTrack(id);
    for (const t of view.tracks) {
      engine.setTrackMix(t.id, t);
      if (engine.instrumentOf(t.id) === t.instrument) continue;
      setLoading((n) => n + 1);
      engine.setTrackInstrument(t.id, t.instrument).then((used) => {
        setLoading((n) => n - 1);
        // Only report a fallback if the user hasn't picked something else meanwhile.
        const current = projectRef.current.tracks.find((x) => x.id === t.id);
        if (used !== t.instrument && current?.instrument === t.instrument) {
          dispatch({ type: 'updateTrack', trackId: t.id, patch: { instrument: used } });
          const from = INSTRUMENTS.find((i) => i.id === t.instrument)?.label;
          const to = INSTRUMENTS.find((i) => i.id === used)?.label;
          setNotice(`Couldn't load ${from} samples, so ${t.name} switched to ${to}.`);
        }
      });
    }
  }, [audioReady, view.tracks]);

  useEffect(() => engine.setLiveTrack(selectedTrack.id), [selectedTrack.id]);
  useEffect(() => engine.setMasterVolume(volume), [volume]);
  useEffect(() => Transport.setMetronome(project.metronome), [project.metronome]);
  useEffect(() => Transport.setBpm(project.bpm), [project.bpm]);
  useEffect(
    () => Transport.setLength(view.lengthBars, view.beatsPerBar, view.loop),
    [view.lengthBars, view.beatsPerBar, view.loop],
  );
  useEffect(() => {
    if (audioReady) Transport.schedule(view.tracks);
  }, [audioReady, view.tracks, project.bpm]);

  const enableAudio = async () => {
    await engine.start();
    setAudioReady(true);
  };

  // ---- Live notes + recording ----------------------------------------------
  const noteOn = useCallback((midi: number, velocity = 0.8) => {
    engine.noteOn(midi, velocity);
    setActive((s) => new Set(s).add(midi));
    if (recordingRef.current) pending.current.set(midi, { start: Transport.position(), velocity });
  }, []);

  const finishPending = useCallback((midi: number, endBeat: number) => {
    const p = pending.current.get(midi);
    if (!p) return;
    pending.current.delete(midi);
    const proj = projectRef.current;
    const loopEnd = proj.lengthBars * proj.beatsPerBar;
    // A note held across the loop point wraps around; end it at the loop.
    const duration = endBeat > p.start ? endBeat - p.start : Math.max(0.05, loopEnd - p.start);
    const note: Note = { id: uid(), midi, start: p.start, duration, velocity: p.velocity };
    dispatch({ type: 'addNotes', trackId: proj.selectedTrackId, notes: quantizeNotes([note], proj.quantize) });
  }, []);

  const noteOff = useCallback(
    (midi: number) => {
      engine.noteOff(midi);
      setActive((s) => {
        const next = new Set(s);
        next.delete(midi);
        return next;
      });
      if (recordingRef.current) finishPending(midi, Transport.position());
    },
    [finishPending],
  );

  const setSustain = useCallback((on: boolean) => {
    engine.setSustain(on);
    setSustainState(on);
  }, []);

  const shiftOctave = useCallback(
    (delta: number) => setBaseMidi((b) => Math.min(MAX_BASE, Math.max(MIN_BASE, b + delta * 12))),
    [],
  );

  // ---- Transport ----------------------------------------------------------
  const stop = useCallback(() => {
    if (recordingRef.current) {
      const end = Transport.position();
      for (const midi of [...pending.current.keys()]) finishPending(midi, end);
    }
    recordingRef.current = false;
    Transport.stop();
    setRecording(false);
    setCountingIn(false);
    setPlaying(false);
  }, [finishPending]);

  const playFrom = useCallback(
    (from: number) => {
      if (!audioReady) return;
      const v = viewRef.current;
      const end = v.lengthBars * v.beatsPerBar;
      Transport.onAutoStop = () => stop();
      Transport.play(from >= end ? 0 : from, end);
      setPlaying(true);
    },
    [audioReady, stop],
  );

  const play = useCallback(() => playFrom(restBeat), [playFrom, restBeat]);

  const record = useCallback(async () => {
    if (!audioReady) return;
    Transport.stop();
    Transport.onAutoStop = null;
    pending.current.clear();
    if (projectRef.current.countIn) {
      setCountingIn(true);
      await Transport.countIn(1);
      setCountingIn(false);
    } else {
      Transport.play(0);
    }
    recordingRef.current = true;
    setRecording(true);
    setPlaying(true);
  }, [audioReady]);

  const togglePlay = useCallback(() => {
    if (playing || recording || countingIn) stop();
    else play();
  }, [playing, recording, countingIn, play, stop]);

  // Enter starts and stops playback.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== 'Enter' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'BUTTON') return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  const seek = (beat: number) => {
    setRestBeat(beat);
    if (playing && !recording) Transport.play(beat, totalBeats);
  };

  // ---- Suggestion actions ----------------------------------------------------
  // The suggestion fills the bars after the tune, up to the song length.
  const runSuggest = (patch: Partial<SuggestSettings> = {}, sourceTrackId = selectedTrack.id, songBars = project.lengthBars) => {
    const s = { ...settings, ...patch };
    const src = project.tracks.find((t) => t.id === sourceTrackId) ?? selectedTrack;
    const bars = songBars - tuneBars(src.notes, project.beatsPerBar);
    if (bars <= 0) {
      setSuggestion(null);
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
    setSuggestion({ result, sourceTrackId: src.id });
  };

  const changeSettings = (patch: Partial<SuggestSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    // Re-run straight away so switching style feels instant.
    if (suggestion) runSuggest(patch, suggestion.sourceTrackId);
  };

  const previewSuggestion = () => {
    if (!suggestion) return;
    const from = Math.max(0, suggestion.result.startBeat - project.beatsPerBar);
    stop();
    setRestBeat(from);
    playFrom(from);
  };

  const acceptSuggestion = () => {
    if (!suggestion) return;
    const { result, sourceTrackId } = suggestion;
    const style = styleById(result.style);
    stop();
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
    setSuggestion(null);
  };

  const newSong = () => {
    if (songEndBeats(project) > 0 && !window.confirm('Start a new song? This clears every track.')) return;
    stop();
    dispatch({ type: 'load', project: emptyProject() });
    setSuggestion(null);
    setRestBeat(0);
  };

  useComputerKeyboard({ baseMidi, onNoteOn: noteOn, onNoteOff: noteOff, onOctave: shiftOctave, onSustain: setSustain });
  const midi = useMidiInput({ onNoteOn: noteOn, onNoteOff: noteOff, onSustain: setSustain });

  const sorted = [...active].sort((a, b) => a - b);
  // Widen the on-screen range if the computer keys move past it.
  const start = Math.min(KEYBOARD_START, baseMidi);
  const topShortcut = baseMidi + 17;
  const end = Math.max(KEYBOARD_END, topShortcut + ((12 - (topShortcut % 12)) % 12));

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>♪</span>
          <h1>MIDIMagic</h1>
        </div>
        <p className="tagline">Play, layer and let it finish your tune.</p>
      </header>

      <TransportBar
        project={project}
        playing={playing}
        recording={recording}
        countingIn={countingIn}
        restBeat={restBeat}
        onPlay={play}
        onStop={stop}
        onRecord={record}
        onRewind={() => seek(0)}
        onSet={(patch) => {
          dispatch({ type: 'set', patch });
          // Changing the song length re-fits a suggestion that's showing.
          if (patch.lengthBars !== undefined && suggestion) runSuggest({}, suggestion.sourceTrackId, patch.lengthBars);
        }}
        onExport={() => downloadMidi(project)}
        onNew={newSong}
      />

      {notice && (
        <div className="notice" role="status">
          {notice}
          <button className="icon-btn" onClick={() => setNotice(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      <TrackList project={view} restBeat={restBeat} dispatch={dispatch} onSeek={seek} />

      <SuggestPanel
        track={project.tracks.find((t) => t.id === suggestion?.sourceTrackId) ?? selectedTrack}
        tuneBars={tuneBars((project.tracks.find((t) => t.id === suggestion?.sourceTrackId) ?? selectedTrack).notes, project.beatsPerBar)}
        songBars={project.lengthBars}
        settings={settings}
        suggestion={suggestion?.result ?? null}
        onChange={changeSettings}
        onSuggest={() => runSuggest({}, suggestion?.sourceTrackId)}
        onPreview={previewSuggestion}
        onAccept={acceptSuggestion}
        onDiscard={() => setSuggestion(null)}
      />

      <PianoRoll
        project={view}
        track={selectedTrack}
        restBeat={restBeat}
        dispatch={dispatch}
        ghostNotes={suggestion?.sourceTrackId === selectedTrack.id ? suggestion.result.melody : undefined}
      />

      <section className="keyboard-panel" aria-label="Keyboard">
        <div className="controls">
          <div className="control">
            <span>Playing into</span>
            <strong className="target" style={{ color: selectedTrack.color }}>
              {selectedTrack.name} · {INSTRUMENTS.find((i) => i.id === selectedTrack.instrument)?.label}
            </strong>
          </div>

          <div className="control">
            <span>Octave</span>
            <div className="stepper">
              <button onClick={() => shiftOctave(-1)} aria-label="Octave down" title="Octave down (Z)">−</button>
              <output>{midiToName(baseMidi)}</output>
              <button onClick={() => shiftOctave(1)} aria-label="Octave up" title="Octave up (X)">+</button>
            </div>
          </div>

          <label>
            <span>Master</span>
            <input type="range" min={-40} max={0} step={1} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
          </label>

          <label className="toggle">
            <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} />
            <span>Note names</span>
          </label>

          <button
            className={`pill${sustain ? ' on' : ''}`}
            onPointerDown={() => setSustain(true)}
            onPointerUp={() => setSustain(false)}
            onPointerLeave={() => sustain && setSustain(false)}
            title="Hold Space for sustain"
          >
            Sustain
          </button>

          {loading > 0 && <span className="muted">Loading sounds…</span>}

          <div className={`midi-status ${midi.status}`} title={midi.devices.join(', ')}>
            <span className="dot" />
            {midi.status === 'unsupported' && 'MIDI not supported in this browser'}
            {midi.status === 'pending' && 'Looking for MIDI devices…'}
            {midi.status === 'denied' && 'MIDI access blocked'}
            {midi.status === 'ready' &&
              (midi.devices.length ? `${midi.devices.length} MIDI device${midi.devices.length > 1 ? 's' : ''}` : 'No MIDI device')}
          </div>
        </div>

        <div className="keyboard-row">
          <ChordDisplay notes={sorted} color={selectedTrack.color} />
          <p className="help">
            Keys <kbd>A</kbd>–<kbd>'</kbd> play white notes, <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> <kbd>O</kbd> <kbd>P</kbd>{' '}
            play black notes. <kbd>Z</kbd>/<kbd>X</kbd> change octave, hold <kbd>Space</kbd> to sustain, <kbd>Enter</kbd> plays or stops. A connected
            MIDI keyboard works too.
          </p>
        </div>
        <Keyboard
          startMidi={start}
          endMidi={end}
          activeNotes={active}
          shortcutBase={baseMidi}
          showLabels={showLabels}
          onNoteOn={noteOn}
          onNoteOff={noteOff}
        />
      </section>

      <footer className="credit">
        Built by Hari · <a href="mailto:cosmic.waves2001@gmail.com">cosmic.waves2001@gmail.com</a>
      </footer>

      {!audioReady && (
        <div className="overlay">
          <button className="start" onClick={enableAudio}>Click to start</button>
          <p>Browsers need a click before they can play sound.</p>
        </div>
      )}
    </div>
  );
}
