import { useEffect, useState } from 'react';
import { X, KeyRound, User, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { fetchSettingsStatus, saveSarvamApiKey } from '../api';
import BrandLogo from './BrandLogo';

export default function SettingsModal({ profile, onSaveProfile, languages, onClose, onNotify }) {
  const [name, setName] = useState(profile?.name || '');
  const [goal, setGoal] = useState(profile?.goal || '');
  const [defaultLang, setDefaultLang] = useState(profile?.defaultLang || 'hi-IN');

  const [apiKey, setApiKey] = useState('');
  const [keyStatus, setKeyStatus] = useState({ has_api_key: false, masked_hint: '' });
  const [savingKey, setSavingKey] = useState(false);
  const [keyErr, setKeyErr] = useState('');

  useEffect(() => {
    fetchSettingsStatus()
      .then((res) => setKeyStatus(res))
      .catch(() => {});
  }, []);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    onSaveProfile({ name: name.trim(), goal: goal.trim(), defaultLang });
  };

  const handleSaveKey = async (e) => {
    e.preventDefault();
    setKeyErr('');
    if (apiKey.trim().length < 8) {
      setKeyErr('Please paste a valid Sarvam API key (at least 8 characters).');
      return;
    }
    setSavingKey(true);
    try {
      const res = await saveSarvamApiKey(apiKey.trim());
      setKeyStatus({ has_api_key: true, masked_hint: res.masked_hint });
      setApiKey('');
      onNotify?.('SARVAM_API_KEY updated in .env and activated live.');
    } catch (err) {
      setKeyErr(err.message || 'Could not save API key.');
    } finally {
      setSavingKey(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings">
      <div className="modal-card wizard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <BrandLogo size={38} />
            <div>
              <h3 className="serif-display" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="brand-vishwaguru" style={{ fontSize: 22 }}>विश्वगुरु</span> Settings
              </h3>
              <div className="studio-sub">Student profile and local Sarvam API key configuration</div>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={16} />
          </button>
        </div>

        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="settings-section">
          <div className="hud-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--ink)' }}>
              <User size={13} /> Student Profile
            </span>
          </div>

          <div className="settings-grid">
            <label className="settings-field">
              <span>Full Name</span>
              <input
                type="text"
                className="light-input"
                placeholder="e.g. Shubham Garad"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <label className="settings-field">
              <span>Learning Goal / Exam</span>
              <input
                type="text"
                className="light-input"
                placeholder="e.g. MPSC 2027 / GATE CS"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </label>

            <label className="settings-field">
              <span>Preferred Language</span>
              <select
                className="light-input"
                value={defaultLang}
                onChange={(e) => setDefaultLang(e.target.value)}
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ marginTop: 12 }}>
            <button type="submit" className="btn-secondary">
              Save Profile
            </button>
          </div>
        </form>

        {/* API Key Form */}
        <form onSubmit={handleSaveKey} className="settings-section" style={{ marginTop: 14 }}>
          <div className="hud-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--ink)' }}>
              <KeyRound size={13} /> Sarvam API Key (.env)
            </span>
            <span className={`tag ${keyStatus.has_api_key ? 'teal' : ''}`}>
              {keyStatus.has_api_key ? (
                <>
                  <CheckCircle2 size={11} /> Active ({keyStatus.masked_hint || 'set'})
                </>
              ) : (
                'Not configured'
              )}
            </span>
          </div>

          {/* <p className="studio-sub" style={{ margin: '0 0 10px', fontSize: 12 }}>
            Updates <code>SARVAM_API_KEY</code> in your local <code>.env</code> and reloads the live Sarvam SDK client immediately. Keys are never echoed back in full or logged.
          </p> */}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="password"
              className="light-input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="Paste new SARVAM_API_KEY (sk_...)"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
            />
            <button type="submit" className="btn-primary" disabled={savingKey}>
              {savingKey ? <Loader2 size={14} className="spin" /> : <ShieldCheck size={14} />}
              Update .env Key
            </button>
          </div>

          {keyErr && <div className="error-banner" style={{ marginTop: 10 }}>{keyErr}</div>}
        </form>
      </div>
    </div>
  );
}
