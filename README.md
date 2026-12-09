# MIDIMagic

Play a visual keyboard in the browser, record and layer tracks on a timeline, and let MIDIMagic suggest how to finish your tune in a style you pick.

## Status

- [x] **Step 1: Keyboard and sound.** On-screen piano (mouse, touch, computer keyboard), six instruments, sustain, octave shift, hardware MIDI input.
- [ ] **Step 2: Timeline and tracks.** Record, piano roll, multi-track playback, quantize, .mid export.
- [ ] **Step 3: "Complete my tune".** Key detection and rules-based, style-aware continuation.
- [ ] **Step 4: Polish and ship.** Demo song, deploy, portfolio README.

## Run it

```bash
npm install
npm run dev
```

Then open the printed URL and click **Click to start** (browsers need a click before playing audio).

## Controls

| Action | Keys |
| --- | --- |
| White keys | `A S D F G H J K L ; '` |
| Black keys | `W E T Y U O P` |
| Octave down / up | `Z` / `X` |
| Sustain | hold `Space` |

A USB or Bluetooth MIDI keyboard works too in browsers with Web MIDI (Chrome, Edge, Firefox).

## Stack

React + TypeScript (Vite), [Tone.js](https://tonejs.github.io/) for synthesis, Salamander Grand Piano samples via the Tone.js CDN.
