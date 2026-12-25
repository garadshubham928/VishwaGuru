import { useMemo, useState } from 'react';
import {
  Play,
  Trash2,
  CheckCircle2,
  Clock,
  BookOpen,
  Search,
  LayoutGrid,
  List,
  Award,
  History as HistoryIcon,
} from 'lucide-react';

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${String(r).padStart(2, '0')}s`;
}

export default function PreviousClassesView({ history, onResume, onDelete }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | in_progress | completed
  const [sortBy, setSortBy] = useState('recent'); // recent | progress | title
  const [layout, setLayout] = useState('grid'); // grid | table

  const metrics = useMemo(() => {
    const total = history.length;
    const completed = history.filter((item) => {
      const mods = Math.max(1, item.roadmap?.length || 8);
      return item.status === 'completed' || (item.currentNodeIndex || 0) + 1 >= mods;
    }).length;
    const totalSec = history.reduce((acc, i) => acc + (i.elapsedSec || 0), 0);
    const scored = history.filter((i) => i.latestScores?.understanding);
    const avgScore = scored.length
      ? Math.round(scored.reduce((a, b) => a + b.latestScores.understanding, 0) / scored.length)
      : null;
    return { total, completed, totalSec, avgScore };
  }, [history]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history
      .filter((item) => {
        const mods = Math.max(1, item.roadmap?.length || 8);
        const isComplete = item.status === 'completed' || (item.currentNodeIndex || 0) + 1 >= mods;
        if (statusFilter === 'completed' && !isComplete) return false;
        if (statusFilter === 'in_progress' && isComplete) return false;
        if (!q) return true;
        return (
          (item.session?.subtopicTitle || '').toLowerCase().includes(q) ||
          (item.session?.topicTitle || '').toLowerCase().includes(q) ||
          (item.languageName || '').toLowerCase().includes(q) ||
          (item.voiceName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') {
          return (a.session?.subtopicTitle || '').localeCompare(b.session?.subtopicTitle || '');
        }
        if (sortBy === 'progress') {
          const pa = ((a.currentNodeIndex || 0) + 1) / Math.max(1, a.roadmap?.length || 8);
          const pb = ((b.currentNodeIndex || 0) + 1) / Math.max(1, b.roadmap?.length || 8);
          return pb - pa;
        }
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
  }, [history, query, statusFilter, sortBy]);

  if (!history.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><HistoryIcon size={22} /></div>
        <h3 className="page-title" style={{ fontSize: 22 }}>No Previous Classes Yet</h3>
        <p className="page-subtitle">
          Launch your first live AI class from Setup Path — progress, doubts, scores, and rewatch links appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Previous &amp; Completed Classes</h2>
          <p className="page-subtitle">Search, filter, resume, or review your adaptive live sessions.</p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Sessions</div>
          <div className="kpi-value">{metrics.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Completed</div>
          <div className="kpi-value" style={{ color: 'var(--teal)' }}>{metrics.completed}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Study Time</div>
          <div className="kpi-value">{fmtTime(metrics.totalSec)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Understanding</div>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {metrics.avgScore !== null ? `${metrics.avgScore}%` : '—'}
          </div>
        </div>
      </div>

      {/* Search, Filter, Sort & View Mode Toolbar */}
      <div className="data-toolbar">
        <div className="search-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search topic, subtopic, language, or teacher…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="toolbar-group">
          <div className="segmented" role="group" aria-label="Filter by status">
            {[
              { id: 'all', label: 'All' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`seg-btn ${statusFilter === f.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select className="select-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort classes">
            <option value="recent">Sort: Most Recent</option>
            <option value="progress">Sort: Highest Progress</option>
            <option value="title">Sort: A–Z</option>
          </select>

          <div className="segmented" role="group" aria-label="Toggle layout">
            <button type="button" className={`seg-btn ${layout === 'grid' ? 'active' : ''}`} onClick={() => setLayout('grid')} aria-label="Grid view">
              <LayoutGrid size={14} />
            </button>
            <button type="button" className={`seg-btn ${layout === 'table' ? 'active' : ''}`} onClick={() => setLayout('table')} aria-label="Table view">
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state" style={{ padding: '40px 20px' }}>
          <p className="page-subtitle">No classes match your current search or filter.</p>
        </div>
      ) : layout === 'table' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Language / Teacher</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Duration</th>
                <th>Score</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const total = Math.max(1, item.roadmap?.length || 8);
                const doneSlides = Math.min(total, (item.currentNodeIndex || 0) + 1);
                const isComplete = item.status === 'completed' || doneSlides >= total;
                const pct = Math.round((doneSlides / total) * 100);
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.session?.subtopicTitle}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{item.session?.topicTitle}</div>
                    </td>
                    <td>
                      <div>{item.languageName || item.session?.languageCode}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{item.voiceName || 'AI Professor'}</div>
                    </td>
                    <td>
                      <span className={`tag ${isComplete ? 'teal' : 'primary'}`}>
                        {isComplete ? 'Completed' : 'In Progress'}
                      </span>
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>{doneSlides}/{total} ({pct}%)</div>
                      <div className="meter-track" style={{ height: 5 }}>
                        <div className={`meter-fill ${isComplete ? 'teal' : ''}`} style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {fmtTime(item.elapsedSec)}
                      {item.doubtSec > 0 && <div style={{ fontSize: 11, color: 'var(--indigo)' }}>+{fmtTime(item.doubtSec)} doubt</div>}
                    </td>
                    <td>{item.latestScores?.understanding ? `${item.latestScores.understanding}%` : '—'}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn-primary" style={{ padding: '6px 11px', fontSize: 12, marginRight: 6 }} onClick={() => onResume(item)}>
                        <Play size={12} fill="currentColor" /> {isComplete ? 'Rewatch' : 'Resume'}
                      </button>
                      <button type="button" className="icon-btn" onClick={() => onDelete(item)} aria-label="Remove class">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((item) => {
            const total = Math.max(1, item.roadmap?.length || 8);
            const doneSlides = Math.min(total, (item.currentNodeIndex || 0) + 1);
            const isComplete = item.status === 'completed' || doneSlides >= total;
            const pct = Math.round((doneSlides / total) * 100);

            return (
              <div key={item.id} className="data-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className={`tag ${isComplete ? 'teal' : 'primary'}`}>
                    {isComplete ? (
                      <>
                        <CheckCircle2 size={12} /> Completed
                      </>
                    ) : (
                      `In Progress · ${doneSlides}/${total}`
                    )}
                  </span>
                  <button type="button" className="icon-btn" onClick={() => onDelete(item)} aria-label="Remove class">
                    <Trash2 size={14} />
                  </button>
                </div>

                <div>
                  <div style={{ fontSize: 16.5, fontWeight: 700 }}>{item.session?.subtopicTitle}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    {item.session?.topicTitle} · {item.languageName || item.session?.languageCode} · {item.voiceName || 'AI Professor'}
                  </div>
                </div>

                <div className="meter-track">
                  <div className={`meter-fill ${isComplete ? 'teal' : ''}`} style={{ width: `${pct}%` }} />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={12} /> {fmtTime(item.elapsedSec)}
                    {item.doubtSec > 0 ? ` (+${fmtTime(item.doubtSec)} doubt)` : ''}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <BookOpen size={12} /> {(item.messages || []).length} exchanges
                  </span>
                  {item.latestScores?.understanding ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--teal)' }}>
                      <Award size={12} /> {item.latestScores.understanding}%
                    </span>
                  ) : null}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                  <button type="button" className="btn-primary" style={{ padding: '7px 13px', fontSize: 12.5 }} onClick={() => onResume(item)}>
                    <Play size={12} fill="currentColor" /> {isComplete ? 'Rewatch' : 'Resume'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
