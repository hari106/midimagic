import { useTrackChannels } from '../core/audio/useTrackChannels';
import { useTransportSync } from '../core/audio/useTransportSync';
import { emptyProject, songEndBeats } from '../core/project/project';
import { downloadMidi } from '../core/project/midiExport';
import { useProject } from '../core/project/useProject';
import { KeyboardPanel, useLiveNotes } from '../features/keyboard';
import { PianoRoll } from '../features/piano-roll';
import { SuggestPanel, useSuggestion } from '../features/suggest';
import { TrackList } from '../features/tracks';
import { TransportBar, useRecorder, useTransport } from '../features/transport';
import { useAudioStart } from './useAudioStart';
import './App.css';

export default function App() {
  const [project, dispatch] = useProject();
  const audio = useAudioStart();
  const selectedTrack = project.tracks.find((t) => t.id === project.selectedTrackId) ?? project.tracks[0];

  const suggestion = useSuggestion(project, selectedTrack, dispatch);
  const { view } = suggestion;

  const recorder = useRecorder(project, dispatch);
  const live = useLiveNotes({ onNoteStart: recorder.noteStarted, onNoteEnd: recorder.noteEnded });
  const transport = useTransport({ audioReady: audio.ready, view, countIn: project.countIn, recorder });
  const { loading, notice, dismissNotice } = useTrackChannels({
    audioReady: audio.ready,
    tracks: view.tracks,
    project,
    liveTrackId: selectedTrack.id,
    dispatch,
  });
  useTransportSync(audio.ready, view);

  const previewSuggestion = () => {
    const from = suggestion.previewStart();
    if (from === null) return;
    transport.stop();
    transport.setRestBeat(from);
    transport.playFrom(from);
  };

  const acceptSuggestion = () => {
    transport.stop();
    suggestion.accept();
  };

  const newSong = () => {
    if (songEndBeats(project) > 0 && !window.confirm('Start a new song? This clears every track.')) return;
    transport.stop();
    dispatch({ type: 'load', project: emptyProject() });
    suggestion.discard();
    transport.setRestBeat(0);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>♪</span>
          <h1>MIDIMagic</h1>
        </div>
        <p className="tagline">Play, layer and let it finish your tune.</p>
      </header>

      <TransportBar
        project={project}
        playing={transport.playing}
        recording={transport.recording}
        countingIn={transport.countingIn}
        restBeat={transport.restBeat}
        onPlay={transport.play}
        onStop={transport.stop}
        onRecord={transport.record}
        onRewind={() => transport.seek(0)}
        onSet={(patch) => {
          dispatch({ type: 'set', patch });
          // Changing the song length re-fits a suggestion that's showing.
          if (patch.lengthBars !== undefined) suggestion.refit(patch.lengthBars);
        }}
        onExport={() => downloadMidi(project)}
        onNew={newSong}
      />

      {notice && (
        <div className="notice" role="status">
          {notice}
          <button className="icon-btn" onClick={dismissNotice} aria-label="Dismiss">✕</button>
        </div>
      )}

      <TrackList project={view} restBeat={transport.restBeat} dispatch={dispatch} onSeek={transport.seek} />

      <SuggestPanel
        track={suggestion.sourceTrack}
        tuneBars={suggestion.tuneBars}
        songBars={project.lengthBars}
        settings={suggestion.settings}
        suggestion={suggestion.suggestion}
        onChange={suggestion.changeSettings}
        onSuggest={suggestion.generate}
        onPreview={previewSuggestion}
        onAccept={acceptSuggestion}
        onDiscard={suggestion.discard}
      />

      <PianoRoll
        project={view}
        track={selectedTrack}
        restBeat={transport.restBeat}
        dispatch={dispatch}
        ghostNotes={suggestion.ghostNotesFor(selectedTrack.id)}
      />

      <KeyboardPanel track={selectedTrack} live={live} loading={loading} />

      <footer className="credit">
        Built by Hari · <a href="mailto:cosmic.waves2001@gmail.com">cosmic.waves2001@gmail.com</a>
      </footer>

      {!audio.ready && (
        <div className="overlay">
          <button className="start" onClick={audio.start}>Click to start</button>
          <p>Browsers need a click before they can play sound.</p>
        </div>
      )}
    </div>
  );
}
