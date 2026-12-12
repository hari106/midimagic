import { useEffect, useState } from 'react';
import { engine } from '@core/audio/engine';
import { INSTRUMENTS } from '@core/audio/instruments';
import type { Track } from '@core/project/types';
import { COMPUTER_KEY_SPAN, MIDDLE_C, midiToName, SEMITONES_PER_OCTAVE } from '@shared/music/notes';
import { ChordDisplay } from './ChordDisplay';
import { Keyboard } from './Keyboard';
import { MidiStatusIndicator } from './MidiStatusIndicator';
import { useComputerKeyboard } from './useComputerKeyboard';
import type { LiveNotes } from './useLiveNotes';
import { useMidiInput } from './useMidiInput';
import { useOctave } from './useOctave';
import './KeyboardPanel.css';

const KEYBOARD_START = 48; // C3
const KEYBOARD_END = 84; // C6
/** Where the computer-keyboard shortcuts start. */
const DEFAULT_SHORTCUT_BASE = MIDDLE_C;
/** Master volume range and starting level, in dB. */
const MASTER_MIN_DB = -40;
const MASTER_MAX_DB = 0;
const DEFAULT_MASTER_DB = -6;

interface Props {
  /** The track live notes play into. */
  track: Track;
  live: LiveNotes;
  /** True while instrument samples are loading. */
  loading: boolean;
}

/** The on-screen piano with its controls, plus computer-keyboard and MIDI input. */
export function KeyboardPanel({ track, live, loading }: Props) {
  const { active, sustain, noteOn, noteOff, setSustain } = live;
  const { baseMidi, shiftOctave } = useOctave(DEFAULT_SHORTCUT_BASE);
  const [volume, setVolume] = useState(DEFAULT_MASTER_DB);
  const [showLabels, setShowLabels] = useState(true);

  useEffect(() => engine.setMasterVolume(volume), [volume]);

  useComputerKeyboard({ baseMidi, onNoteOn: noteOn, onNoteOff: noteOff, onOctave: shiftOctave, onSustain: setSustain });
  const midi = useMidiInput({ onNoteOn: noteOn, onNoteOff: noteOff, onSustain: setSustain });

  // Widen the on-screen range if the computer keys move past it.
  const start = Math.min(KEYBOARD_START, baseMidi);
  const topShortcut = baseMidi + COMPUTER_KEY_SPAN;
  const end = Math.max(KEYBOARD_END, topShortcut + ((SEMITONES_PER_OCTAVE - (topShortcut % SEMITONES_PER_OCTAVE)) % SEMITONES_PER_OCTAVE));

  return (
    <section className="keyboard-panel" aria-label="Keyboard">
      <div className="controls">
        <div className="control">
          <span>Playing into</span>
          <strong className="target" style={{ color: track.color }}>
            {track.name} · {INSTRUMENTS.find((i) => i.id === track.instrument)?.label}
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
          <input type="range" min={MASTER_MIN_DB} max={MASTER_MAX_DB} step={1} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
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

        {loading && <span className="muted">Loading sounds…</span>}

        <MidiStatusIndicator status={midi.status} devices={midi.devices} />
      </div>

      <div className="keyboard-row">
        <ChordDisplay notes={[...active]} color={track.color} />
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
  );
}
