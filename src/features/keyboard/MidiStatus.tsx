import type { MidiStatus as Status } from './useMidiInput';

/** A dot and label showing whether hardware MIDI input is available. */
export function MidiStatus({ status, devices }: { status: Status; devices: string[] }) {
  return (
    <div className={`midi-status ${status}`} title={devices.join(', ')}>
      <span className="dot" />
      {status === 'unsupported' && 'MIDI not supported in this browser'}
      {status === 'pending' && 'Looking for MIDI devices…'}
      {status === 'denied' && 'MIDI access blocked'}
      {status === 'ready' && (devices.length ? `${devices.length} MIDI device${devices.length > 1 ? 's' : ''}` : 'No MIDI device')}
    </div>
  );
}
