import { useCallback, useEffect, useState } from 'react';
import { engine } from './audio/engine';
import { INSTRUMENTS, type InstrumentId } from './audio/instruments';
import { Keyboard } from './components/Keyboard';
import { useComputerKeyboard } from './hooks/useComputerKeyboard';
import { useMidiInput } from './hooks/useMidiInput';
import { midiToName } from './lib/notes';
import './App.css';

const KEYBOARD_START = 48; // C3
const KEYBOARD_END = 84; // C6
const MIN_BASE = 24;
const MAX_BASE = 96;

export default function App() {
  const [audioReady, setAudioReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [instrument, setInstrument] = useState<InstrumentId>('piano');
  const [volume, setVolume] = useState(-6);
  const [baseMidi, setBaseMidi] = useState(60); // computer keys start at C4
  const [showLabels, setShowLabels] = useState(true);
  const [sustain, setSustainState] = useState(false);
  const [active, setActive] = useState<Set<number>>(new Set());

  const [notice, setNotice] = useState<string | null>(null);

  const loadInstrument = async (id: InstrumentId) => {
    setInstrument(id);
    setLoading(true);
    const used = await engine.setInstrument(id);
    setLoading(false);
    if (used !== id) {
      setInstrument(used);
      setNotice("Couldn't load the piano samples, so we switched to Electric Piano.");
    } else {
      setNotice(null);
    }
  };

  const enableAudio = async () => {
    await engine.start();
    setAudioReady(true);
    await loadInstrument(instrument);
  };

  const changeInstrument = async (id: InstrumentId) => {
    if (!engine.isRunning) return setInstrument(id);
    await loadInstrument(id);
  };

  useEffect(() => engine.setVolume(volume), [volume]);

  const noteOn = useCallback((midi: number, velocity = 0.8) => {
    engine.noteOn(midi, velocity);
    setActive((s) => new Set(s).add(midi));
  }, []);

  const noteOff = useCallback((midi: number) => {
    engine.noteOff(midi);
    setActive((s) => {
      const next = new Set(s);
      next.delete(midi);
      return next;
    });
  }, []);

  const setSustain = useCallback((on: boolean) => {
    engine.setSustain(on);
    setSustainState(on);
  }, []);

  const shiftOctave = useCallback(
    (delta: number) => setBaseMidi((b) => Math.min(MAX_BASE, Math.max(MIN_BASE, b + delta * 12))),
    [],
  );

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

      <section className="controls" aria-label="Sound controls">
        <label>
          <span>Instrument</span>
          <select value={instrument} onChange={(e) => changeInstrument(e.target.value as InstrumentId)}>
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>
        </label>

        <div className="control">
          <span>Octave</span>
          <div className="stepper">
            <button onClick={() => shiftOctave(-1)} aria-label="Octave down" title="Octave down (Z)">−</button>
            <output>{midiToName(baseMidi)}</output>
            <button onClick={() => shiftOctave(1)} aria-label="Octave up" title="Octave up (X)">+</button>
          </div>
        </div>

        <label>
          <span>Volume</span>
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

        <div className={`midi-status ${midi.status}`} title={midi.devices.join(', ')}>
          <span className="dot" />
          {midi.status === 'unsupported' && 'MIDI not supported in this browser'}
          {midi.status === 'pending' && 'Looking for MIDI devices…'}
          {midi.status === 'denied' && 'MIDI access blocked'}
          {midi.status === 'ready' &&
            (midi.devices.length ? `${midi.devices.length} MIDI device${midi.devices.length > 1 ? 's' : ''}` : 'No MIDI device')}
        </div>
      </section>

      <section className="now-playing" aria-live="polite">
        {sorted.length ? sorted.map((n) => <span key={n} className="chip">{midiToName(n)}</span>) : <span className="hint">Play something…</span>}
        {loading && <span className="loading">Loading sounds…</span>}
        {!loading && notice && <span className="loading">{notice}</span>}
      </section>

      <main className="stage">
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
          black notes. <kbd>Z</kbd>/<kbd>X</kbd> change octave, hold <kbd>Space</kbd> to sustain. A connected MIDI keyboard works too.
        </p>
      </main>

      {!audioReady && (
        <div className="overlay">
          <button className="start" onClick={enableAudio}>Click to start</button>
          <p>Browsers need a click before they can play sound.</p>
        </div>
      )}
    </div>
  );
}
