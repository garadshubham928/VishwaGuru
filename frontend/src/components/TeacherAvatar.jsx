import { useEffect, useState } from 'react';
import { getAvatarById } from '../data/avatars';

function getTopicProp(topicTitle = '') {
  const t = topicTitle.toLowerCase();
  if (t.includes('science') || t.includes('bio') || t.includes('phys') || t.includes('chem')) {
    return { label: '⚛', color: '#5eead4' };
  }
  if (t.includes('eng') || t.includes('code') || t.includes('system') || t.includes('ai') || t.includes('ml')) {
    return { label: '{ }', color: '#38bdf8' };
  }
  if (t.includes('mpsc') || t.includes('upsc') || t.includes('politic') || t.includes('law')) {
    return { label: '⚖', color: '#fbbf24' };
  }
  if (t.includes('math')) {
    return { label: '∑ π', color: '#a78bfa' };
  }
  if (t.includes('finance') || t.includes('business')) {
    return { label: '↗', color: '#34d399' };
  }
  if (t.includes('health') || t.includes('med')) {
    return { label: '♥', color: '#fb7185' };
  }
  return { label: '✦', color: '#fbbf24' };
}

/**
 * Full Multi-Character Animated Live Teacher Engine.
 * - 6 unique expressive anime characters (Ananya, Arjun, Meera Didi, Kabir Bhaiya, Acharya Vikram, Aria AI)
 * - 2 dual-keyframe photorealistic lip-sync studio portraits
 * - Live lip-sync, eye gaze shifts, blinking, head nod, moving teaching hands & topic-reactive floating props!
 */
export default function TeacherAvatar({
  avatarId = 'anime-prof-f',
  gender = 'Female',
  topicTitle = '',
  speaking = false,
  listening = false,
  amplitude = 0,
  state = 'teaching',
  mini = false,
}) {
  const cfg = getAvatarById(avatarId);
  const [blink, setBlink] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (mini) return undefined;
    const id = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 150);
    }, 2900 + Math.random() * 1400);
    return () => clearInterval(id);
  }, [mini]);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      setPhase((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const badgeText = listening
    ? 'LISTENING TO YOU'
    : state === 'clarity_check' && !speaking
      ? 'WAITING FOR YOU'
      : speaking
        ? 'TEACHING LIVE'
        : 'LIVE CAM';

  const badgeClass = listening
    ? 'cam-badge listening'
    : speaking
      ? 'cam-badge speaking'
      : state === 'clarity_check'
        ? 'cam-badge waiting'
        : 'cam-badge';

  // Photorealistic dual-keyframe lip-sync option
  if (cfg.type === 'photo-lipsync') {
    const syll = 0.5 + 0.5 * Math.sin(phase * 13.5) * Math.cos(phase * 5.2);
    const speakOpacity = speaking
      ? Math.max(0, Math.min(1, Math.pow(Math.max(amplitude, 0.22), 0.72) * (0.45 + 0.85 * syll)))
      : 0;
    return (
      <div className={`portrait-frame ${speaking ? 'speaking' : ''} ${listening ? 'listening' : ''}`}>
        <div className={`portrait-motion-layer ${listening ? 'listening' : speaking ? 'speaking' : ''}`}>
          <img src={cfg.src} alt={cfg.name} className="portrait-img-base" draggable={false} />
          <img
            src={cfg.speakSrc}
            alt=""
            aria-hidden="true"
            className="portrait-img-speak"
            style={{ opacity: speakOpacity }}
            draggable={false}
          />
        </div>
        {!mini && (
          <>
            <div className="portrait-vignette" />
            <span className={badgeClass}>
              <span className="cam-badge-dot" />
              {badgeText}
            </span>
          </>
        )}
      </div>
    );
  }

  // ===== Live Animated Character Rig =====
  const isFemale = cfg.gender === 'Female';
  const breathY = Math.sin(phase * 2.0) * (mini ? 1.4 : 2.3);
  const headRot = listening
    ? Math.sin(phase * 1.5) * 1.6 - 2.3
    : speaking
      ? Math.sin(phase * 3.8) * (1.8 + amplitude * 3.4)
      : state === 'clarity_check'
        ? 3.4 + Math.sin(phase * 2.2) * 1.2
        : Math.sin(phase * 1.4) * 1.0;

  const pupilOffsetX = listening ? 0 : speaking ? -1.6 + Math.sin(phase * 1.4) * 1.0 : 0;
  const pupilOffsetY = listening ? -0.3 : state === 'clarity_check' ? -0.6 : 0;

  const syll = 0.5 + 0.5 * Math.sin(phase * 13.5) * Math.cos(phase * 5.2);
  const mouthEnergy = speaking ? Math.min(1, Math.max(0.14, amplitude * 1.5) * (0.45 + 0.9 * syll)) : 0;

  // Dynamic teaching hand gestures react to lecture state
  const rightArmRot = listening
    ? -16 + Math.sin(phase * 6.5) * 11
    : speaking
      ? -30 + Math.sin(phase * 4.4) * (11 + amplitude * 15)
      : state === 'clarity_check'
        ? -24 + Math.sin(phase * 2.8) * 5
        : 4 + Math.sin(phase * 2.0) * 3.2;

  const leftArmRot = speaking
    ? 12 + Math.sin(phase * 3.5 + 1.1) * (8 + amplitude * 10)
    : listening
      ? 5
      : -4 + Math.sin(phase * 1.8) * 2.0;

  const browLift = state === 'clarity_check' ? -4.2 : listening ? -3 : speaking ? -1.8 * mouthEnergy : 0;
  const topicProp = getTopicProp(topicTitle);
  const propFloatY = Math.sin(phase * 2.6) * 6;
  const gradId = `av-${cfg.id}-${mini ? 'm' : 'f'}`;

  return (
    <div className={`portrait-frame anime-stage ${speaking ? 'speaking' : ''} ${listening ? 'listening' : ''}`}>
      <svg viewBox="0 0 320 260" className="anime-svg" role="img" aria-label={cfg.name}>
        <defs>
          <linearGradient id={`${gradId}-wall`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={cfg.jacketDark} />
            <stop offset="55%" stopColor="#1b2634" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>
          <radialGradient id={`${gradId}-aura`} cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor={listening ? '#10b981' : cfg.accent} stopOpacity={listening ? 0.38 : speaking ? 0.28 : 0.1} />
            <stop offset="100%" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${gradId}-hair`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={cfg.hairHi} />
            <stop offset="40%" stopColor={cfg.hair} />
            <stop offset="100%" stopColor="#0f0c14" />
          </linearGradient>
          <linearGradient id={`${gradId}-eye`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={cfg.eyeTop} />
            <stop offset="65%" stopColor={cfg.eyeMid} />
            <stop offset="100%" stopColor={cfg.accent} />
          </linearGradient>
        </defs>

        <rect width="320" height="260" fill={`url(#${gradId}-wall)`} />
        <circle cx="160" cy="126" r="126" fill={`url(#${gradId}-aura)`} />

        {/* Subtle bookshelf / cyber grid background */}
        {cfg.style === 'cyber' ? (
          <g opacity="0.26" stroke="#22d3ee" strokeWidth="1.2" fill="none">
            <circle cx="160" cy="118" r={82 + Math.sin(phase * 2) * 5} strokeDasharray="8 6" />
            <circle cx="160" cy="118" r={104 - Math.sin(phase * 1.5) * 4} strokeDasharray="3 8" />
          </g>
        ) : (
          <g opacity="0.65">
            <rect x="18" y="34" width="60" height="118" rx="5" fill="#111827" />
            <rect x="24" y="50" width="8" height="26" rx="1" fill="#e85d04" />
            <rect x="35" y="56" width="9" height="20" rx="1" fill="#0f766e" />
            <rect x="47" y="48" width="10" height="28" rx="1" fill="#6366f1" />
            <rect x="60" y="58" width="8" height="18" rx="1" fill="#fbbf24" />
          </g>
        )}

        {/* Topic-reactive floating classroom prop */}
        {!mini && topicTitle && (
          <g transform={`translate(56 ${(54 + propFloatY).toFixed(1)})`}>
            <circle cx="0" cy="0" r="21" fill="rgba(15,23,42,0.72)" stroke={topicProp.color} strokeWidth="2" opacity="0.92" />
            <text x="0" y="6" textAnchor="middle" fill={topicProp.color} fontSize="16" fontWeight="800">
              {topicProp.label}
            </text>
          </g>
        )}

        {/* Character Body with Breathing */}
        <g transform={`translate(0 ${breathY.toFixed(2)})`}>
          {/* Back hair variations */}
          {cfg.hairStyle === 'long' && (
            <path
              d="M96 108 C88 54, 120 28, 160 28 C200 28, 232 54, 224 108 L234 198 C214 210, 198 194, 196 168 L124 168 C122 194, 106 210, 86 198 Z"
              fill={`url(#${gradId}-hair)`}
            />
          )}
          {cfg.hairStyle === 'ponytail' && (
            <path
              d="M198 78 Q250 76 246 168 Q228 156 206 118 Z"
              fill={`url(#${gradId}-hair)`}
            />
          )}
          {cfg.hairStyle === 'bob' && (
            <path
              d="M98 106 C92 52, 122 30, 160 30 C198 30, 228 52, 222 106 L224 166 L96 166 Z"
              fill={`url(#${gradId}-hair)`}
            />
          )}

          {/* Left Arm */}
          <g transform={`rotate(${leftArmRot.toFixed(2)} 104 198)`}>
            <path d="M98 188 Q74 215 80 258 L112 258 Q116 220 120 192 Z" fill={cfg.jacketDark} />
            <ellipse cx="88" cy={speaking ? 208 : 244} rx="13" ry="14" fill={cfg.skin} style={{ transition: 'cy 0.16s ease' }} />
          </g>

          {/* Torso */}
          <path d="M84 260 C86 196, 118 176, 160 176 C202 176, 234 196, 236 260 Z" fill={cfg.jacket} />
          <path d="M134 176 L160 226 L186 176 Z" fill={cfg.inner} />

          {/* Outfit accents */}
          {cfg.tie && <path d="M156 188 L164 188 L167 232 L160 242 L153 232 Z" fill={cfg.accent} />}
          {cfg.stole && (
            <path d="M114 182 Q160 224 206 182 L198 258 L174 258 L160 228 L146 258 L122 258 Z" fill={cfg.accent} opacity="0.88" />
          )}
          {!cfg.stole && !cfg.tie && isFemale && (
            <path d="M126 180 Q160 212 194 180" stroke={cfg.accent} strokeWidth="7" fill="none" strokeLinecap="round" />
          )}
          {cfg.headphones && (
            <path d="M122 182 Q160 202 198 182" stroke="#14b8a6" strokeWidth="8" fill="none" strokeLinecap="round" />
          )}
          {cfg.style === 'cyber' && (
            <circle cx="160" cy="212" r={6 + (speaking ? amplitude * 4 : 0)} fill="#22d3ee" opacity="0.9" />
          )}

          {/* Right Expressive Teaching Arm & Hand */}
          <g transform={`rotate(${rightArmRot.toFixed(2)} 218 202)`}>
            <path d="M210 190 Q242 212 246 258 L272 258 Q266 208 234 186 Z" fill={cfg.jacket} />
            <rect x="234" y="160" width="22" height="10" rx="5" fill={cfg.inner} opacity="0.92" />
            <g transform="translate(245 148)">
              <ellipse cx="0" cy="4" rx="13" ry="15" fill={cfg.skin} stroke={cfg.skinShade} strokeWidth="1.2" />
              <ellipse cx="-12" cy="1" rx="5" ry="9" transform="rotate(-32 -12 1)" fill={cfg.skin} />
              {speaking ? (
                <>
                  <rect x="-3" y="-26" width="7" height="24" rx="3.5" fill={cfg.skin} />
                  <circle cx="0.5" cy="-25" r="2.8" fill={cfg.accent} opacity="0.9" />
                  <ellipse cx="7" cy="-5" rx="4.5" ry="7" fill={cfg.skinShade} opacity="0.8" />
                </>
              ) : (
                <>
                  <rect x="-8" y="-20" width="5.5" height="18" rx="2.7" fill={cfg.skin} />
                  <rect x="-1.5" y="-23" width="5.5" height="21" rx="2.7" fill={cfg.skin} />
                  <rect x="5" y="-20" width="5.2" height="18" rx="2.6" fill={cfg.skin} />
                  <rect x="10.5" y="-15" width="4.5" height="14" rx="2.2" fill={cfg.skin} />
                </>
              )}
            </g>
          </g>

          {/* Neck */}
          <rect x="144" y="146" width="32" height="36" rx="12" fill={cfg.skinShade} />

          {/* Articulated Head */}
          <g transform={`rotate(${headRot.toFixed(2)} 160 148)`}>
            <ellipse cx="107" cy="112" rx="8" ry="12" fill={cfg.skinShade} />
            <ellipse cx="213" cy="112" rx="8" ry="12" fill={cfg.skinShade} />

            <path
              d="M110 92 C110 52, 134 40, 160 40 C186 40, 210 52, 210 92 C210 132, 184 158, 160 160 C136 158, 110 132, 110 92 Z"
              fill={cfg.skin}
            />

            {/* Scholar beard */}
            {cfg.beard && (
              <path
                d="M116 122 C118 158, 140 168, 160 170 C180 168, 202 158, 204 122 C192 138, 178 148, 160 148 C142 148, 128 138, 116 122 Z"
                fill={cfg.hair}
                opacity="0.88"
              />
            )}

            <ellipse cx="128" cy="121" rx="11" ry="5.5" fill="#fb7185" opacity={speaking || listening ? 0.34 : 0.2} />
            <ellipse cx="192" cy="121" rx="11" ry="5.5" fill="#fb7185" opacity={speaking || listening ? 0.34 : 0.2} />

            {cfg.bindi && <circle cx="160" cy="84" r="2.6" fill="#e85d04" />}

            {/* Eyebrows */}
            <path
              d={`M124 ${(88 + browLift).toFixed(1)} Q136 ${(81 + browLift).toFixed(1)} 148 ${(86 + browLift).toFixed(1)}`}
              stroke={cfg.hair}
              strokeWidth="3.4"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d={`M172 ${(86 + browLift).toFixed(1)} Q184 ${(81 + browLift).toFixed(1)} 196 ${(88 + browLift).toFixed(1)}`}
              stroke={cfg.hair}
              strokeWidth="3.4"
              fill="none"
              strokeLinecap="round"
            />

            {/* Eyes */}
            {blink ? (
              <>
                <path d="M124 106 Q137 112 150 105" stroke={cfg.hair} strokeWidth="3.6" fill="none" strokeLinecap="round" />
                <path d="M170 105 Q183 112 196 106" stroke={cfg.hair} strokeWidth="3.6" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <g transform="translate(137 105)">
                  <ellipse cx="0" cy="0" rx="12.5" ry="11.5" fill="#fff" />
                  <ellipse cx={pupilOffsetX} cy={pupilOffsetY + 0.5} rx="8.2" ry="9.2" fill={`url(#${gradId}-eye)`} />
                  <circle cx={pupilOffsetX} cy={pupilOffsetY + 1} r="4.2" fill="#0f0c14" />
                  <circle cx={pupilOffsetX - 3.2} cy={pupilOffsetY - 3.2} r="3.1" fill="#fff" />
                  <circle cx={pupilOffsetX + 2.8} cy={pupilOffsetY + 3.4} r="1.5" fill="#fff" />
                  <path d="M-13 -4 Q0 -14 13 -3" stroke={cfg.hair} strokeWidth="4" fill="none" strokeLinecap="round" />
                </g>
                <g transform="translate(183 105)">
                  <ellipse cx="0" cy="0" rx="12.5" ry="11.5" fill="#fff" />
                  <ellipse cx={pupilOffsetX} cy={pupilOffsetY + 0.5} rx="8.2" ry="9.2" fill={`url(#${gradId}-eye)`} />
                  <circle cx={pupilOffsetX} cy={pupilOffsetY + 1} r="4.2" fill="#0f0c14" />
                  <circle cx={pupilOffsetX - 3.2} cy={pupilOffsetY - 3.2} r="3.1" fill="#fff" />
                  <circle cx={pupilOffsetX + 2.8} cy={pupilOffsetY + 3.4} r="1.5" fill="#fff" />
                  <path d="M-13 -3 Q0 -14 13 -4" stroke={cfg.hair} strokeWidth="4" fill="none" strokeLinecap="round" />
                </g>
              </>
            )}

            {/* Glasses or Cyber Visor */}
            {cfg.glasses && (
              <>
                <rect x="120" y="92" width="33" height="25" rx="8" fill="none" stroke="#fbbf24" strokeWidth="2.1" opacity="0.88" />
                <rect x="167" y="92" width="33" height="25" rx="8" fill="none" stroke="#fbbf24" strokeWidth="2.1" opacity="0.88" />
                <line x1="153" y1="104" x2="167" y2="104" stroke="#fbbf24" strokeWidth="2.1" />
              </>
            )}
            {cfg.visor && (
              <rect x="115" y="93" width="90" height="22" rx="10" fill="#22d3ee" opacity="0.22" stroke="#22d3ee" strokeWidth="2" />
            )}

            <path d="M160 116 L158 124 L162 125" stroke={cfg.skinShade} strokeWidth="2" fill="none" strokeLinecap="round" />

            {/* Multi-shape Lip-Sync Mouth */}
            {mouthEnergy > 0.14 ? (
              <g transform="translate(160 139)">
                <ellipse
                  cx="0"
                  cy="0"
                  rx={7.2 + mouthEnergy * 6.5}
                  ry={2.8 + mouthEnergy * 8.2}
                  fill="#8b1e2e"
                  stroke="#5f121e"
                  strokeWidth="1.2"
                />
                {mouthEnergy > 0.45 && (
                  <rect x={-(5.5 + mouthEnergy * 3.5)} y={-(1.5 + mouthEnergy * 5.2)} width={11 + mouthEnergy * 7} height="3.6" rx="1.6" fill="#fff" />
                )}
                {mouthEnergy > 0.35 && (
                  <ellipse cx="0" cy={2.5 + mouthEnergy * 3.2} rx={4.5 + mouthEnergy * 2.5} ry={2.4 + mouthEnergy * 1.8} fill="#fb7185" />
                )}
              </g>
            ) : (
              <path
                d={listening ? 'M149 138 Q160 146 171 138' : 'M148 139 Q160 147 172 139'}
                stroke="#9f1239"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
            )}

            {/* Hair Crown */}
            {cfg.hairStyle === 'spiky' ? (
              <path
                d="M104 98 C100 50, 128 28, 160 22 L172 36 L192 26 L198 46 C214 54, 222 72, 216 98 C206 68, 188 54, 170 60 L158 46 L142 64 C126 56, 114 70, 104 98 Z"
                fill={`url(#${gradId}-hair)`}
              />
            ) : (
              <path
                d="M104 94 C100 44, 130 24, 160 24 C190 24, 220 44, 216 94 C206 66, 188 54, 168 58 L160 76 L150 56 C130 52, 114 66, 104 94 Z"
                fill={`url(#${gradId}-hair)`}
              />
            )}
            <path d="M126 48 Q160 36 194 48" stroke={cfg.hairHi} strokeWidth="3.2" fill="none" strokeLinecap="round" opacity="0.55" />
          </g>
        </g>
      </svg>

      {!mini && (
        <>
          <div className="portrait-vignette" />
          <span className={badgeClass}>
            <span className="cam-badge-dot" />
            {badgeText}
          </span>
        </>
      )}
    </div>
  );
}
