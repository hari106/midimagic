import { useRef } from 'react';
import { isBlackKey, midiToName, shortcutFor } from '../../shared/music/notes';
import './Keyboard.css';

interface Props {
  startMidi: number;
  endMidi: number;
  activeNotes: Set<number>;
  shortcutBase: number;
  showLabels: boolean;
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

/**
 * On-screen piano. Pointer events cover mouse, touch and pen,
 * and you can glide across keys while holding the button down.
 */
export function Keyboard({ startMidi, endMidi, activeNotes, shortcutBase, showLabels, onNoteOn, onNoteOff }: Props) {
  const pointerNotes = useRef(new Map<number, number>());

  const whites: number[] = [];
  for (let m = startMidi; m <= endMidi; m++) if (!isBlackKey(m)) whites.push(m);
  const whiteWidth = 100 / whites.length;

  const press = (pointerId: number, midi: number, velocity: number) => {
    const prev = pointerNotes.current.get(pointerId);
    if (prev === midi) return;
    if (prev !== undefined) onNoteOff(prev);
    pointerNotes.current.set(pointerId, midi);
    onNoteOn(midi, velocity);
  };

  const release = (pointerId: number) => {
    const prev = pointerNotes.current.get(pointerId);
    if (prev === undefined) return;
    pointerNotes.current.delete(pointerId);
    onNoteOff(prev);
  };

  // Lower on the key = louder, like striking a real key harder.
  const velocityFrom = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height;
    return Math.min(1, Math.max(0.3, 0.35 + y * 0.65));
  };

  const keyProps = (midi: number) => ({
    'data-midi': midi,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.currentTarget.releasePointerCapture(e.pointerId);
      press(e.pointerId, midi, velocityFrom(e));
    },
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      if (e.buttons & 1 && pointerNotes.current.has(e.pointerId)) press(e.pointerId, midi, velocityFrom(e));
    },
  });

  const renderLabel = (midi: number) => {
    const shortcut = shortcutFor(midi, shortcutBase);
    return (
      <span className="key-label">
        {shortcut && <kbd>{shortcut.toUpperCase()}</kbd>}
        {showLabels && <span className="note-name">{midiToName(midi)}</span>}
      </span>
    );
  };

  return (
    <div
      className="keyboard"
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onPointerLeave={(e) => release(e.pointerId)}
      role="group"
      aria-label="Piano keyboard"
    >
      {whites.map((midi) => (
        <div
          key={midi}
          className={`key white${activeNotes.has(midi) ? ' active' : ''}${midi % 12 === 0 ? ' c' : ''}`}
          style={{ width: `${whiteWidth}%` }}
          {...keyProps(midi)}
        >
          {renderLabel(midi)}
        </div>
      ))}
      {Array.from({ length: endMidi - startMidi + 1 }, (_, i) => startMidi + i)
        .filter(isBlackKey)
        .map((midi) => {
          const whiteIndex = whites.indexOf(midi - 1);
          return (
            <div
              key={midi}
              className={`key black${activeNotes.has(midi) ? ' active' : ''}`}
              style={{ left: `${(whiteIndex + 1) * whiteWidth - whiteWidth * 0.3}%`, width: `${whiteWidth * 0.6}%` }}
              {...keyProps(midi)}
            >
              {renderLabel(midi)}
            </div>
          );
        })}
    </div>
  );
}
