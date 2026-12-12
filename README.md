# MIDIMagic

Play a visual keyboard in the browser, record and layer tracks on a timeline, and let MIDIMagic suggest how to finish your tune in a style you pick.

## Status

- [x] **Step 1: Keyboard and sound.** On-screen piano (mouse, touch, computer keyboard), six instruments, sustain, octave shift, hardware MIDI input.
- [x] **Step 2: Timeline and tracks.** Multi-track recording with count-in and metronome, loop, quantize, piano-roll editing, mute/solo/volume, .mid export, autosave.
- [x] **Step 3: "Complete my tune".** Key detection and a rules-based, style-aware continuation with melody, chords and bass.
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

1. Pick the selected track's instrument, then press **●** to record. You get one bar of count-in clicks first. **Metronome** and **Count-in** each have their own on/off switch.
2. Play with your keyboard. With **Loop** on, recording keeps cycling so you can overdub.
3. Press **■**, then **+ Add track** to layer another part in sync.
4. Fix things in the piano roll: click to add a note, click a selected note again (or press Delete) to remove it, drag to move it, drag its right edge to resize.
5. **Export .mid** downloads every track as a standard MIDI file. Your song is also saved in the browser automatically.

Hold three or more notes and MIDIMagic names the chord (for example `Cmaj7/E`, "C major 7th, 1st inversion").

A USB or Bluetooth MIDI keyboard works too in browsers with Web MIDI (Chrome, Edge, Firefox).

## Complete my tune

Pick a track with a melody, choose a style and press **✨ Suggest an ending**. The suggestion fills the bars left between the end of your tune and the song length set in **Bars**. If your tune already fills the song, raise **Bars** to make room. MIDIMagic:

1. **Detects the key** by matching your notes against the Krumhansl–Kessler key profiles.
2. **Harmonizes your bars**, choosing for each bar the style chord that best fits the notes you played.
3. **Writes new bars** from one of the style's progressions, ending on the style's cadence (for example ii–V–I in jazz).
4. **Continues your melody**, often reusing the rhythm and contour of your last bar (call and response), with chord tones on strong beats, mostly stepwise motion, and a final note on the tonic.
5. **Adds accompaniment** in the style: pop pulse chords and eighth-note bass, jazz Charleston comping and walking bass, classical Alberti bass, blues shuffle and boogie bass, lo-fi ninth chords with lazy swing. Chords are voiced for smooth voice leading.

The suggestion previews as dashed tracks. **▶ Hear it** plays from the bar before it, **↻ Another idea** rerolls, and **✓ Keep it** adds the melody to your track and the chords and bass as new tracks. With an empty track, **✨ Inspire me** writes an idea from scratch.

| Style | Progressions | Melody scale | Feel |
| --- | --- | --- | --- |
| Pop | I–V–vi–IV and friends | major / natural minor | straight, syncopated |
| Jazz | ii7–V7–Imaj7, iii–vi–ii–V | major / dorian | swing |
| Classical | I–IV–V–I, ii–V7–I | major / harmonic minor | straight, stepwise |
| Blues | I7–IV7–V7 | blues scale | shuffle |
| Lo-fi | IVmaj7–iii7–ii7–Imaj7, ninth chords | pentatonic | light swing |

## Project structure

Code is grouped by feature. Each feature folder holds its components, hooks, logic and CSS together, and exposes what the rest of the app uses through its `index.ts`.

```
src/
  app/            App shell, page layout and audio start
  core/audio/     Tone.js engine, instruments, transport, and hooks that keep them in step with the song
  core/project/   Song model, reducer, persistence, MIDI export
  features/
    keyboard/     On-screen piano, chord display, computer-keyboard and MIDI input
    transport/    Transport bar, playhead, play/record hooks
    tracks/       Multi-track timeline
    piano-roll/   Note editor, with selection and drag hooks
    suggest/      "Complete my tune" generator, panel and hook
  shared/         Reusable hooks, note helpers, global styles and UI primitives
```

Imports across folders use path aliases: `@app/*`, `@core/*`, `@features/*` and `@shared/*` (set in `tsconfig.app.json` and `vite.config.ts`). Files in the same folder import each other with `./`. Other features are imported through their `index.ts`, e.g. `import { Playhead } from '@features/transport'`.

## Tests

```bash
npm test
```

Covers key detection, chord spelling, voice leading, and checks every style over many random seeds (notes stay in the scale or chord, the phrase ends on the tonic, and so on).

## Stack

React + TypeScript (Vite), [Tone.js](https://tonejs.github.io/) for synthesis, Salamander Grand Piano samples via the Tone.js CDN.

## License

MIDIMagic's code is released under the [MIT License](LICENSE). Copyright (c) 2026 Hari.

## Credits and third-party licenses

| What | Used for | License |
| --- | --- | --- |
| [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander) samples by Alexander Holm | Grand Piano sound | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Tone.js](https://github.com/Tonejs/Tone.js) | Synthesis, sampling and timing | MIT |
| [@tonejs/midi](https://github.com/Tonejs/Midi) | .mid export | MIT |
| [React](https://react.dev) | UI | MIT |
| Krumhansl–Kessler key profiles (Krumhansl, *Cognitive Foundations of Musical Pitch*, 1990) | Key detection | Published research values |

The piano samples are not included in this repository. The app loads them at runtime from the Tone.js sample host (`tonejs.github.io/audio/salamander/`). They are © Alexander Holm under CC BY 3.0, which allows use in this MIT-licensed project with the credit above. If you bundle the samples yourself, keep this credit and a link to the license.

The other instruments are synthesized in code, so they have no extra licensing. Build-time tools (Vite, TypeScript, oxlint, Vitest and their dependencies) are not shipped in the app. One of them, Lightning CSS, is MPL-2.0, which doesn't affect the MIT license of this code.
