import { useEffect, useState } from 'react';
import {
  FlaskConical,
  Cpu,
  Landmark,
  Scale,
  Sigma,
  TrendingUp,
  BookOpen,
  HeartPulse,
  Sparkles,
  Volume2,
  Loader2,
  ArrowRight,
  ArrowLeft,
  X,
  Check,
  GraduationCap,
  Clock,
  Globe,
  Bookmark,
  History,
} from 'lucide-react';
import { TEACHER_AVATARS } from '../data/avatars';
import TeacherAvatar from './TeacherAvatar';

const ICON_MAP = {
  flask: FlaskConical,
  cpu: Cpu,
  landmark: Landmark,
  scale: Scale,
  sigma: Sigma,
  trending: TrendingUp,
  book: BookOpen,
  heart: HeartPulse,
  sparkles: Sparkles,
};

const STYLES = [
  { id: 'codemix', label: 'Easy Code-Mix' },
  { id: 'spoken', label: 'Native Spoken' },
  { id: 'formal', label: 'Exam Formal' },
];

export default function LearningWizard({
  topics,
  languages,
  levels,
  selectedTopic,
  onSelectTopic,
  selectedSubtopic,
  onSelectSubtopic,
  customSubtopic,
  onChangeCustomSubtopic,
  level,
  onSelectLevel,
  selectedLang,
  onSelectLang,
  teachingStyle,
  onSelectStyle,
  selectedVoice,
  onSelectVoice,
  selectedAvatar,
  onSelectAvatar,
  pace,
  onSelectPace,
  onCreateCustomTopic,
  onPreviewVoice,
  previewingVoiceId,
  onStartClass,
  isStarting,
  studentName,
  stats = { classes: 0, notes: 0, languages: 11 },
}) {
  const [modalStep, setModalStep] = useState(''); // '' | 'subtopic' | 'voice'
  const [customReq, setCustomReq] = useState('');
  const [buildingTopic, setBuildingTopic] = useState(false);

  // Escape closes setup modals cleanly
  useEffect(() => {
    if (!modalStep || isStarting) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setModalStep('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalStep, isStarting]);

  const langObj = languages.find((l) => l.code === selectedLang) || null;
  const voices = langObj?.voices || [];
  const activeVoiceObj = voices.find((v) => v.id === selectedVoice) || null;
  const effectiveSubtopic = customSubtopic.trim() || selectedSubtopic?.title || '';
  const canGoStep2 = Boolean(effectiveSubtopic && level);
  const canLaunch = Boolean(selectedLang && teachingStyle && selectedVoice && pace && selectedAvatar);

  const openTopicModal = (topic) => {
    onSelectTopic(topic);
    setModalStep('subtopic');
  };

  const handleBuildCustom = async (e) => {
    e.preventDefault();
    if (customReq.trim().length < 3 || buildingTopic) return;
    setBuildingTopic(true);
    try {
      await onCreateCustomTopic(customReq.trim());
      setCustomReq('');
      setModalStep('subtopic');
    } catch {
      // toast handled in parent
    } finally {
      setBuildingTopic(false);
    }
  };

  const handleLaunch = async () => {
    await onStartClass();
    setModalStep('');
  };

  return (
    <div className="setup-fit">
      {/* Clean Header + Compact Live KPI Strip */}
      <div className="setup-top-row">
        <div>
          <span className="hero-eyebrow">
            <GraduationCap size={13} />
            {studentName ? `Welcome back, ${studentName}` : 'विश्वगुरु · Live AI Classroom'}
          </span>
          <h1 className="serif-display setup-fit-title">
            Choose what to learn <em>today</em>
          </h1>
          <p className="setup-fit-sub">
            Select a domain to configure your adaptive live class, language, voice, and animated professor.
          </p>
        </div>

        <div className="setup-kpis" aria-label="Workspace summary">
          <div className="kpi-card compact">
            <div className="kpi-icon primary"><History size={16} /></div>
            <div>
              <div className="kpi-value">{stats.classes}</div>
              <div className="kpi-label">Classes</div>
            </div>
          </div>
          <div className="kpi-card compact">
            <div className="kpi-icon teal"><Bookmark size={16} /></div>
            <div>
              <div className="kpi-value">{stats.notes}</div>
              <div className="kpi-label">Notes</div>
            </div>
          </div>
          <div className="kpi-card compact">
            <div className="kpi-icon indigo"><Globe size={16} /></div>
            <div>
              <div className="kpi-value">{stats.languages}</div>
              <div className="kpi-label">Languages</div>
            </div>
          </div>
        </div>
      </div>

      {/* Non-Scrollable 4x2 Topic Grid */}
      <section className="setup-topic-grid" aria-label="Learning topics">
        {topics.slice(0, 8).map((t) => {
          const Icon = ICON_MAP[t.icon] || Sparkles;
          const isActive = selectedTopic?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`setup-topic-card ${isActive ? 'active' : ''}`}
              onClick={() => openTopicModal(t)}
            >
              <div className="setup-topic-top">
                <div className={`topic-icon ${t.accent || ''}`}>
                  <Icon size={18} />
                </div>
                <span className="tag">{(t.subtopics || []).length} subtopics</span>
              </div>
              <h3>{t.title}</h3>
              <p>{t.tagline}</p>
              <span className="setup-topic-cta">
                Configure class <ArrowRight size={13} />
              </span>
            </button>
          );
        })}
      </section>

      {/* Clean Custom Topic Bar */}
      <form className="custom-topic-bar" onSubmit={handleBuildCustom}>
        <div className="custom-bar-label">
          <Sparkles size={15} color="var(--primary)" />
          <span>Custom topic</span>
        </div>
        <input
          type="text"
          className="custom-topic-input"
          placeholder='Describe any topic or exam goal (e.g. "MPSC Polity in Marathi" or "Docker & Kubernetes")'
          value={customReq}
          onChange={(e) => setCustomReq(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={buildingTopic || customReq.trim().length < 3}>
          {buildingTopic ? (
            <>
              <Loader2 size={14} className="spin" /> Creating…
            </>
          ) : (
            <>
              Generate <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      {/* MODAL 1 — Subtopic & Level Selection */}
      {modalStep === 'subtopic' && selectedTopic && (
        <div className="modal-backdrop" onClick={() => setModalStep('')} role="dialog" aria-modal="true">
          <div className="modal-card wizard-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-stepper">
                  <span className="modal-step-pill active">1 · Subtopic &amp; Level</span>
                  <span className="modal-step-line" />
                  <span className="modal-step-pill">2 · Language, Voice &amp; Avatar</span>
                </div>
                <h3 className="serif-display">{selectedTopic.title} — Pick a Subtopic</h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => setModalStep('')} aria-label="Close modal">
                <X size={16} />
              </button>
            </div>

            <div className="subtopic-grid">
              {(selectedTopic.subtopics || []).map((st) => {
                const isActive = !customSubtopic.trim() && selectedSubtopic?.id === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`subtopic-chip ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onChangeCustomSubtopic('');
                      onSelectSubtopic(st);
                    }}
                  >
                    <strong>{st.title}</strong>
                    <span>{st.hint}</span>
                  </button>
                );
              })}
            </div>

            <form
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (customSubtopic.trim()) {
                  onSelectSubtopic(null);
                  if (level) setModalStep('voice');
                }
              }}
            >
              <label className="settings-field">
                <span>Or enter a specific chapter</span>
                <div className="chapter-input-row">
                  <input
                    type="text"
                    className="light-input"
                    placeholder={`e.g. "Photosynthesis light reaction" or "Fundamental Rights"`}
                    value={customSubtopic}
                    onChange={(e) => {
                      onChangeCustomSubtopic(e.target.value);
                      if (e.target.value.trim()) onSelectSubtopic(null);
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-primary chapter-send-btn"
                    disabled={!customSubtopic.trim()}
                    aria-label="Use entered chapter"
                  >
                    {customSubtopic.trim() && level ? (
                      <>
                        Next <ArrowRight size={14} />
                      </>
                    ) : (
                      <>
                        <Check size={14} /> Set
                      </>
                    )}
                  </button>
                </div>
              </label>
            </form>

            <div className="modal-footer-row">
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Difficulty Level <span className="field-req">*</span>
                </div>
                <div className="segmented" role="group" aria-label="Difficulty level">
                  {levels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`seg-btn ${level === lvl ? 'active' : ''}`}
                      onClick={() => onSelectLevel(lvl)}
                    >
                      {lvl === 'Exam / Interview Ready' ? 'Exam Ready' : lvl}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="btn-primary"
                disabled={!canGoStep2}
                onClick={() => setModalStep('voice')}
              >
                Next: Language &amp; Voice <ArrowRight size={14} />
              </button>
            </div>
            {!canGoStep2 && (
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 8, textAlign: 'right' }}>
                Select both a <strong>subtopic</strong> and a <strong>level</strong> to continue.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2 — Language, Voice, Pace & Animated Teacher Character */}
      {modalStep === 'voice' && selectedTopic && (
        <div className="modal-backdrop" onClick={() => !isStarting && setModalStep('')} role="dialog" aria-modal="true">
          <div className="modal-card wizard-modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-stepper">
                  <span className="modal-step-pill done"><Check size={12} /> {effectiveSubtopic}</span>
                  <span className="modal-step-line" />
                  <span className="modal-step-pill active">2 · Language, Voice &amp; Avatar</span>
                </div>
                <h3 className="serif-display">Customize Your Live Teacher</h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => !isStarting && setModalStep('')} aria-label="Close modal">
                <X size={16} />
              </button>
            </div>

            {/* Language & Style */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                <span className="hud-title" style={{ margin: 0 }}>
                  Teaching Language <span className="field-req">*</span>
                </span>
                <div className="segmented" role="group" aria-label="Teaching style">
                  {STYLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`seg-btn ${teachingStyle === s.id ? 'active' : ''}`}
                      onClick={() => onSelectStyle(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lang-strip">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    className={`lang-chip ${selectedLang === l.code ? 'active' : ''}`}
                    onClick={() => onSelectLang(l.code)}
                  >
                    <span>{l.name}</span>
                    <span className="native">{l.native}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Voice & Pace */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                <span className="hud-title" style={{ margin: 0 }}>
                  Teacher Voice {langObj ? `(${langObj.name})` : ''} <span className="field-req">*</span>
                </span>
                <div className="segmented" role="group" aria-label="Speech pace">
                  {[0.85, 1.0, 1.15].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`seg-btn ${pace === p ? 'active' : ''}`}
                      onClick={() => onSelectPace(p)}
                    >
                      {p}×
                    </button>
                  ))}
                </div>
              </div>

              {!langObj ? (
                <div className="selection-placeholder">
                  Select a <strong>teaching language</strong> above to preview available Sarvam voices.
                </div>
              ) : (
                <div className="voice-grid">
                  {voices.map((v) => {
                    const isActive = activeVoiceObj?.id === v.id;
                    const isPreviewing = previewingVoiceId === v.id;
                    return (
                      <div
                        key={v.id}
                        role="button"
                        tabIndex={0}
                        className={`voice-card ${isActive ? 'active' : ''}`}
                        onClick={() => onSelectVoice(v.id)}
                        onKeyDown={(e) => e.key === 'Enter' && onSelectVoice(v.id)}
                      >
                        <div className="voice-card-top">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="voice-avatar">{v.name[0]}</div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13 }}>{v.name}</div>
                              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                                {v.style} · {v.gender}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: 11 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewVoice(v);
                            }}
                            disabled={isPreviewing}
                          >
                            {isPreviewing ? <Loader2 size={12} className="spin" /> : <Volume2 size={12} />}
                            Preview
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Animated Teacher Character Picker */}
            <div>
              <div className="hud-title" style={{ marginBottom: 8 }}>
                Live Animated Teacher Character <span className="field-req">*</span>
              </div>
              <div className="avatar-picker-grid">
                {TEACHER_AVATARS.map((av) => {
                  const isActive = selectedAvatar === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      className={`avatar-option ${isActive ? 'active' : ''}`}
                      onClick={() => onSelectAvatar(av.id)}
                    >
                      <div className="avatar-thumb" style={{ pointerEvents: 'none' }}>
                        <TeacherAvatar
                          avatarId={av.id}
                          gender={av.gender}
                          topicTitle={selectedTopic?.title || ''}
                          speaking={isActive}
                          amplitude={isActive ? 0.6 : 0}
                          mini
                        />
                      </div>
                      <span className="avatar-opt-name">{av.name}</span>
                      <span className="avatar-opt-tag">{av.tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="modal-footer-row">
              <button type="button" className="btn-secondary" onClick={() => setModalStep('subtopic')} disabled={isStarting}>
                <ArrowLeft size={14} /> Back
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                  <Clock size={13} color="var(--teal)" /> Adaptive pacing
                </span>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '10px 20px', fontSize: 13.5 }}
                  disabled={!canLaunch || isStarting}
                  onClick={handleLaunch}
                >
                  {isStarting ? (
                    <>
                      <Loader2 size={14} className="spin" /> Starting Class…
                    </>
                  ) : (
                    <>
                      Start Live AI Class <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>
            {!canLaunch && (
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 6, textAlign: 'right' }}>
                Select <strong>Language</strong>, <strong>Style</strong>, <strong>Voice</strong>, <strong>Pace</strong>, and <strong>Character</strong> to start.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
