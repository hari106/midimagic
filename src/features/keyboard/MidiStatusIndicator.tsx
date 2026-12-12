import { MidiStatus } from './midiStatus';

const LABELS: Record<Exclude<MidiStatus, typeof MidiStatus.Ready>, string> = {
  [MidiStatus.Unsupported]: 'MIDI not supported in this browser',
  [MidiStatus.Pending]: 'Looking for MIDI devices…',
  [MidiStatus.Denied]: 'MIDI access blocked',
};

function label(status: MidiStatus, devices: string[]) {
  if (status !== MidiStatus.Ready) return LABELS[status];
  return devices.length ? `${devices.length} MIDI device${devices.length > 1 ? 's' : ''}` : 'No MIDI device';
}

/** A dot and label showing whether hardware MIDI input is available. */
export function MidiStatusIndicator({ status, devices }: { status: MidiStatus; devices: string[] }) {
  return (
    <div className={`midi-status ${status}`} title={devices.join(', ')}>
      <span className="dot" />
      {label(status, devices)}
    </div>
  );
}
