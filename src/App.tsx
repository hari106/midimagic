import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { engine } from './audio/engine';
import { INSTRUMENTS } from './audio/instruments';
import { Transport } from './audio/transport';
import { Keyboard } from './components/Keyboard';
import { PianoRoll } from './components/PianoRoll';
import { TrackList } from './components/TrackList';
import { TransportBar } from './components/TransportBar';
import { useComputerKeyboard } from './hooks/useComputerKeyboard';
import { useMidiInput } from './hooks/useMidiInput';
import { downloadMidi } from './lib/midiExport';
import { midiToName } from './lib/notes';
import { emptyProject, loadProject, quantizeNotes, reducer, saveProject, songEndBeats } from './model/project';
import { uid, type Note } from './model/types';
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
  const totalBeats = project.lengthBars * project.beatsPerBar;

  // Refs so the note handlers stay stable while reading fresh state.
  const recordingRef = useRef(false);
  const pending = useRef(new Map<number, { start: number; velocity: number }>());
  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  });

  // ---- Persist ------------------------------------------------------------
  useEffect(() => saveProject(project), [project]);

  // ---- Keep the audio graph in step with the project ----------------------
  useEffect(() => {
    if (!audioReady) return;
    const ids = new Set(project.tracks.map((t) => t.id));
    for (const id of engine.trackIds()) if (!ids.has(id)) engine.removeTrack(id);
    for (const t of project.tracks) {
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
  }, [audioReady, project.tracks]);

  useEffect(() => engine.setLiveTrack(selectedTrack.id), [selectedTrack.id]);
  useEffect(() => engine.setMasterVolume(volume), [volume]);
  useEffect(() => Transport.setMetronome(project.metronome), [project.metronome]);
  useEffect(() => Transport.setBpm(project.bpm), [project.bpm]);
  useEffect(
    () => Transport.setLength(project.lengthBars, project.beatsPerBar, project.loop),
    [project.lengthBars, project.beatsPerBar, project.loop],
  );
  useEffect(() => {
    if (audioReady) Transport.schedule(project.tracks);
  }, [audioReady, project.tracks, project.bpm]);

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

  const play = useCallback(async () => {
    if (!audioReady) return;
    const p = projectRef.current;
    const end = p.lengthBars * p.beatsPerBar;
    Transport.onAutoStop = () => stop();
    Transport.play(restBeat >= end ? 0 : restBeat, end);
    setPlaying(true);
  }, [audioReady, restBeat, stop]);

  const record = useCallback(async () => {
    if (!audioReady) return;
    Transport.stop();
    Transport.onAutoStop = null;
    pending.current.clear();
    if (projectRef.current.metronome) {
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

  const newSong = () => {
    if (songEndBeats(project) > 0 && !window.confirm('Start a new song? This clears every track.')) return;
    stop();
    dispatch({ type: 'load', project: emptyProject() });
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
        onSet={(patch) => dispatch({ type: 'set', patch })}
        onExport={() => downloadMidi(project)}
        onNew={newSong}
      />

      {notice && (
        <div className="notice" role="status">
          {notice}
          <button className="icon-btn" onClick={() => setNotice(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      <TrackList project={project} restBeat={restBeat} dispatch={dispatch} onSeek={seek} />

      <PianoRoll project={project} track={selectedTrack} restBeat={restBeat} dispatch={dispatch} />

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

          <div className="now-playing" aria-live="polite">
            {sorted.map((n) => <span key={n} className="chip" style={{ background: selectedTrack.color }}>{midiToName(n)}</span>)}
            {loading > 0 && <span className="muted">Loading sounds…</span>}
          </div>

          <div className={`midi-status ${midi.status}`} title={midi.devices.join(', ')}>
            <span className="dot" />
            {midi.status === 'unsupported' && 'MIDI not supported in this browser'}
            {midi.status === 'pending' && 'Looking for MIDI devices…'}
            {midi.status === 'denied' && 'MIDI access blocked'}
            {midi.status === 'ready' &&
              (midi.devices.length ? `${midi.devices.length} MIDI device${midi.devices.length > 1 ? 's' : ''}` : 'No MIDI device')}
          </div>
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
        <p className="help">
          Keys <kbd>A</kbd>–<kbd>'</kbd> play white notes, <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> <kbd>O</kbd> <kbd>P</kbd> play
          black notes. <kbd>Z</kbd>/<kbd>X</kbd> change octave, hold <kbd>Space</kbd> to sustain, <kbd>Enter</kbd> plays or stops. A connected MIDI
          keyboard works too.
        </p>
      </section>

      {!audioReady && (
        <div className="overlay">
          <button className="start" onClick={enableAudio}>Click to start</button>
          <p>Browsers need a click before they can play sound.</p>
        </div>
      )}
    </div>
  );
}
