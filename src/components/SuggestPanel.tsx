import type { Suggestion } from '../suggest/generate';
import { STYLES, type StyleId } from '../suggest/styles';
import { keyName } from '../suggest/theory';
import type { Track } from '../model/types';
import './SuggestPanel.css';

export interface SuggestSettings {
  style: StyleId;
  melody: boolean;
  chords: boolean;
  bass: boolean;
  harmonize: boolean;
}

interface Props {
  track: Track;
  /** Bars the tune already uses, and bars in the song. */
  tuneBars: number;
  songBars: number;
  settings: SuggestSettings;
  suggestion: Suggestion | null;
  onChange: (patch: Partial<SuggestSettings>) => void;
  onSuggest: () => void;
  onPreview: () => void;
  onAccept: () => void;
  onDiscard: () => void;
}

export function SuggestPanel({ track, tuneBars, songBars, settings, suggestion, onChange, onSuggest, onPreview, onAccept, onDiscard }: Props) {
  const empty = track.notes.length === 0;
  const nothingOn = !settings.melody && !settings.chords && !settings.bass;
  const remaining = songBars - tuneBars;
  const full = remaining <= 0;
  return (
    <section className="suggest" aria-label="Complete my tune">
      <div className="suggest-head">
        <div>
          <h2>✨ Complete my tune</h2>
          <p className="muted">
            {empty
              ? `${track.name} is empty, so MIDIMagic will write an idea from scratch.`
              : `Continues ${track.name} (${track.notes.length} notes) in the style you pick.`}
          </p>
        </div>
        {suggestion && (
          <div className="key-badge" title="Detected from your notes">
            Key <strong>{keyName(suggestion.key)}</strong>
            {!empty && (
              <span className="conf">
                {suggestion.confidence > 0.8 ? 'clear' : suggestion.confidence > 0.5 ? 'likely' : 'best guess'}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="styles" role="radiogroup" aria-label="Style">
        {STYLES.map((s) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={settings.style === s.id}
            className={`style-card${settings.style === s.id ? ' on' : ''}`}
            onClick={() => onChange({ style: s.id })}
          >
            <strong>{s.label}</strong>
            <span>{s.blurb}</span>
          </button>
        ))}
      </div>

      <div className="suggest-options">
        <div className={`fill-info${full ? ' full' : ''}`}>
          {full
            ? `No bars left: your tune already fills all ${songBars} bars. Raise Bars in the transport to make room.`
            : `Fills ${remaining === 1 ? `bar ${tuneBars + 1}` : `bars ${tuneBars + 1}–${songBars}`} (${remaining} bar${remaining === 1 ? '' : 's'} left of ${songBars}).`}
        </div>
        <div className="parts">
          {(['melody', 'chords', 'bass'] as const).map((part) => (
            <label key={part} className="toggle">
              <input type="checkbox" checked={settings[part]} onChange={(e) => onChange({ [part]: e.target.checked })} />
              <span>{part[0].toUpperCase() + part.slice(1)}</span>
            </label>
          ))}
          <label className="toggle" title="Also write chords and bass under the bars you already played">
            <input
              type="checkbox"
              checked={settings.harmonize}
              disabled={empty}
              onChange={(e) => onChange({ harmonize: e.target.checked })}
            />
            <span>Accompany my bars too</span>
          </label>
        </div>
      </div>

      {suggestion && (
        <div className="chart" aria-label="Chord chart">
          {suggestion.chart.map((c, i) => (
            <span key={i} className={`chord${c.continuation ? ' new' : ''}`} title={c.chord.roman}>
              <strong>{c.name}</strong>
              <small>{c.chord.roman}</small>
            </span>
          ))}
        </div>
      )}

      <div className="suggest-actions">
        {suggestion ? (
          <>
            <button className="pill primary" onClick={onPreview}>▶ Hear it</button>
            <button className="pill" onClick={onSuggest} disabled={full} title="Try another idea in the same style">↻ Another idea</button>
            <button className="pill accept" onClick={onAccept}>✓ Keep it</button>
            <button className="pill ghost" onClick={onDiscard}>Discard</button>
            <span className="muted small">
              Keeping adds the melody to {track.name} and the chords and bass as new tracks.
            </span>
          </>
        ) : (
          <button className="pill primary" onClick={onSuggest} disabled={nothingOn || full}>
            {empty ? '✨ Inspire me' : '✨ Suggest an ending'}
          </button>
        )}
      </div>
    </section>
  );
}
