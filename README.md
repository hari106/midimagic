# MIDIMagic

Play a visual keyboard in the browser, record and layer tracks on a timeline, and let MIDIMagic suggest how to finish your tune in a style you pick.

## Status

- [x] **Step 1: Keyboard and sound.** On-screen piano (mouse, touch, computer keyboard), six instruments, sustain, octave shift, hardware MIDI input.
- [x] **Step 2: Timeline and tracks.** Multi-track recording with count-in and metronome, loop, quantize, piano-roll editing, mute/solo/volume, .mid export, autosave.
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
| Play / stop | `Enter` |

## Making a song

1. Pick the selected track's instrument, then press **●** to record. You get one bar of count-in clicks first (turn **Click** off to skip it).
2. Play with your keyboard. With **Loop** on, recording keeps cycling so you can overdub.
3. Press **■**, then **+ Add track** to layer another part in sync.
4. Fix things in the piano roll: click to add a note, drag to move it, drag its right edge to resize, double-click or press Delete to remove it.
5. **Export .mid** downloads every track as a standard MIDI file. Your song is also saved in the browser automatically.

A USB or Bluetooth MIDI keyboard works too in browsers with Web MIDI (Chrome, Edge, Firefox).

## Stack

React + TypeScript (Vite), [Tone.js](https://tonejs.github.io/) for synthesis, Salamander Grand Piano samples via the Tone.js CDN.
