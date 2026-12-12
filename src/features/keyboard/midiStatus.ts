/**
 * Whether hardware MIDI input is available. Written as a const object rather
 * than a TS `enum` because the project compiles with `erasableSyntaxOnly`;
 * it is used the same way (`MidiStatus.Ready`). The values double as CSS
 * modifier classes on the status indicator.
 */
export const MidiStatus = {
  /** The browser has no Web MIDI API. */
  Unsupported: 'unsupported',
  /** Waiting for the user or browser to grant MIDI access. */
  Pending: 'pending',
  /** MIDI access was refused. */
  Denied: 'denied',
  /** Listening to connected devices. */
  Ready: 'ready',
} as const;

export type MidiStatus = (typeof MidiStatus)[keyof typeof MidiStatus];
