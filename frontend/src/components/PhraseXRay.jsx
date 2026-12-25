import { useEffect, useState } from 'react';
import { Volume2, X, Loader2, Layers, BookmarkPlus, Check } from 'lucide-react';
import { fetchRegisterXRay } from '../api';

export default function PhraseXRay({ phrase, languageCode, onClose, onPlayAudio, onSavePhrase }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [savedMode, setSavedMode] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchRegisterXRay({
      text: phrase.english || phrase.native || phrase.roman,
      targetLanguageCode: languageCode,
      sourceLanguageCode: phrase.english ? 'en-IN' : languageCode,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load register comparison.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [phrase, languageCode]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Style X-Ray">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="hero-eyebrow" style={{ marginBottom: 8 }}>
              <Layers size={12} /> Style X-Ray · Mayura v1
            </span>
            <h3 className="serif-display">Code-Mix vs Colloquial vs Formal</h3>
            <p className="studio-sub" style={{ margin: '4px 0 0' }}>
              “{phrase.english || phrase.roman || phrase.native}”
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '32px 0', justifyContent: 'center', color: 'var(--ink-muted)' }}>
            <Loader2 size={18} className="spin" />
            Comparing registers with Sarvam Mayura v1…
          </div>
        )}

        {error && <div className="error-banner">{error}</div>}

        {!loading && data && (
          <div className="xray-variants">
            {data.variants?.map((v) => (
              <div className="xray-card" key={v.mode}>
                <div className="xray-card-head">
                  <div>
                    <span className={`tag ${v.mode === 'code-mixed' ? 'primary' : ''}`}>
                      {v.label}
                    </span>
                    <span className="studio-sub" style={{ marginLeft: 8, fontSize: 12 }}>
                      {v.description}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => onPlayAudio(v.native, v.mode === 'code-mixed' ? 'codemix' : 'native', 0.85)}
                      title="Listen slowly (0.85×)"
                    >
                      <Volume2 size={13} /> Slow
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => onPlayAudio(v.native, v.mode === 'code-mixed' ? 'codemix' : 'native', 1.0)}
                      title="Listen normal speed"
                    >
                      <Volume2 size={13} /> Play
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        onSavePhrase({
                          native: v.native,
                          roman: v.roman,
                          english: data.english,
                          languageCode,
                          tag: v.label,
                        });
                        setSavedMode(v.mode);
                      }}
                    >
                      {savedMode === v.mode ? <Check size={13} /> : <BookmarkPlus size={13} />}
                    </button>
                  </div>
                </div>
                <div className="xray-native">{v.native || '—'}</div>
                {v.roman && <div className="xray-roman">{v.roman}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
