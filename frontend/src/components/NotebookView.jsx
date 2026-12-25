import { useMemo, useState } from 'react';
import { Volume2, Trash2, Layers, Search, Copy, Check, Bookmark } from 'lucide-react';

export default function NotebookView({ notes, onDelete, onPlayAudio, onOpenXRay, onCopy }) {
  const [query, setQuery] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [copiedId, setCopiedId] = useState('');

  const topics = useMemo(() => {
    const uniq = Array.from(new Set(notes.map((n) => n.topic).filter(Boolean)));
    return uniq;
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (topicFilter !== 'all' && n.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        (n.text || '').toLowerCase().includes(q) ||
        (n.english || '').toLowerCase().includes(q) ||
        (n.topic || '').toLowerCase().includes(q) ||
        (n.subtopic || '').toLowerCase().includes(q)
      );
    });
  }, [notes, query, topicFilter]);

  const handleCopy = async (n) => {
    try {
      await navigator.clipboard.writeText(n.text || n.english || '');
      setCopiedId(n.id);
      onCopy?.();
      setTimeout(() => setCopiedId(''), 1500);
    } catch {}
  };

  if (!notes.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><Bookmark size={22} /></div>
        <h3 className="page-title" style={{ fontSize: 22 }}>Your Study Notebook is Empty</h3>
        <p className="page-subtitle">
          Save any professor explanation inside the Live Classroom to build a searchable, audio-playable revision library.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Saved Study Notebook</h2>
          <p className="page-subtitle">{notes.length} bookmarked explanation{notes.length > 1 ? 's' : ''} ready for audio revision.</p>
        </div>
      </div>

      <div className="data-toolbar">
        <div className="search-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search saved notes or subtopics…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="toolbar-group">
          <div className="segmented" role="group" aria-label="Filter notes by topic">
            <button
              type="button"
              className={`seg-btn ${topicFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTopicFilter('all')}
            >
              All ({notes.length})
            </button>
            {topics.slice(0, 5).map((t) => (
              <button
                key={t}
                type="button"
                className={`seg-btn ${topicFilter === t ? 'active' : ''}`}
                onClick={() => setTopicFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state" style={{ padding: '40px 20px' }}>
          <p className="page-subtitle">No saved notes match your search.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((n) => (
            <div key={n.id} className="data-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="tag indigo">{n.topic} · {n.subtopic}</span>
                <button type="button" className="icon-btn" onClick={() => onDelete(n)} aria-label="Delete note">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="lesson-text" style={{ fontSize: 13.5 }}>{n.text}</div>
              {n.english && n.english !== n.text && (
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontStyle: 'italic' }}>{n.english}</div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onPlayAudio(n.spokenSummary || n.text, 0.9, n.languageCode, n.voiceId)}
                >
                  <Volume2 size={13} /> Listen
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onOpenXRay({ native: n.text, english: n.english || n.text, languageCode: n.languageCode })}
                >
                  <Layers size={13} /> Switch Style
                </button>
                <button type="button" className="btn-ghost" onClick={() => handleCopy(n)}>
                  {copiedId === n.id ? <Check size={13} /> : <Copy size={13} />}
                  {copiedId === n.id ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
