import type { Grid, Project } from '../../core/project/types';
import { PositionReadout } from './PositionReadout';
import './TransportBar.css';

interface Props {
  project: Project;
  playing: boolean;
  recording: boolean;
  countingIn: boolean;
  restBeat: number;
  onPlay: () => void;
  onStop: () => void;
  onRecord: () => void;
  onRewind: () => void;
  onSet: (patch: Partial<Pick<Project, 'bpm' | 'lengthBars' | 'quantize' | 'loop' | 'metronome' | 'countIn'>>) => void;
  onExport: () => void;
  onNew: () => void;
}

const GRIDS: { value: Grid; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 1, label: '1/4' },
  { value: 0.5, label: '1/8' },
  { value: 0.25, label: '1/16' },
];

export function TransportBar(p: Props) {
  const { project } = p;
  return (
    <section className="transport" aria-label="Transport">
      <div className="transport-buttons">
        <button className="tbtn" onClick={p.onRewind} title="Back to start" aria-label="Back to start">⏮</button>
        {p.playing || p.recording || p.countingIn ? (
          <button className="tbtn" onClick={p.onStop} title="Stop (Enter)" aria-label="Stop">■</button>
        ) : (
          <button className="tbtn play" onClick={p.onPlay} title="Play (Enter)" aria-label="Play">▶</button>
        )}
        <button
          className={`tbtn rec${p.recording ? ' on' : ''}${p.countingIn ? ' counting' : ''}`}
          onClick={p.recording || p.countingIn ? p.onStop : p.onRecord}
          title="Record into the selected track"
          aria-label="Record"
        >
          ●
        </button>
        <PositionReadout beatsPerBar={project.beatsPerBar} restBeat={p.restBeat} />
        {p.countingIn && <span className="badge">Count-in…</span>}
        {p.recording && <span className="badge rec">Recording</span>}
      </div>

      <div className="transport-settings">
        <label>
          <span>BPM</span>
          <input
            type="number"
            min={40}
            max={240}
            value={project.bpm}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 40 && v <= 240) p.onSet({ bpm: v });
            }}
          />
        </label>
        <label>
          <span>Bars</span>
          <input
            type="number"
            min={1}
            max={64}
            value={project.lengthBars}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 1 && v <= 64) p.onSet({ lengthBars: v });
            }}
          />
        </label>
        <label>
          <span>Quantize</span>
          <select value={project.quantize} onChange={(e) => p.onSet({ quantize: Number(e.target.value) as Grid })}>
            {GRIDS.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
        </label>
        <button className={`pill${project.loop ? ' on' : ''}`} onClick={() => p.onSet({ loop: !project.loop })} title="Loop the song">
          Loop
        </button>
        <button
          className={`pill switch${project.metronome ? ' on' : ''}`}
          role="switch"
          aria-checked={project.metronome}
          onClick={() => p.onSet({ metronome: !project.metronome })}
          title="Metronome click while playing and recording"
        >
          <span className="knob" aria-hidden />
          Metronome {project.metronome ? 'on' : 'off'}
        </button>
        <button
          className={`pill switch${project.countIn ? ' on' : ''}`}
          role="switch"
          aria-checked={project.countIn}
          onClick={() => p.onSet({ countIn: !project.countIn })}
          title="One bar of clicks before recording starts"
        >
          <span className="knob" aria-hidden />
          Count-in {project.countIn ? 'on' : 'off'}
        </button>
        <button className="pill" onClick={p.onExport} title="Download all tracks as a .mid file">Export .mid</button>
        <button className="pill ghost" onClick={p.onNew} title="Start a new song">New</button>
      </div>
    </section>
  );
}
