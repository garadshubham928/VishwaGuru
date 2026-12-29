// Netlify Functions v2 handler mirroring 100% of backend/main.py /api/* endpoints.
// Zero extra dependencies — uses Node 20 built-in fetch, FormData, Request, Response.

import DATA from './data.mjs';

export const config = {
  path: '/api/*',
};

const SARVAM_BASE = 'https://api.sarvam.ai';
const {
  languages: LANGUAGES_LIST,
  topics: TOPICS,
  levels: LEVELS,
  clarity_checks: CLARITY_CHECKS,
  clarity_labels: CLARITY_LABELS,
  mic_greetings: MIC_GREETINGS,
  action_greetings: ACTION_GREETINGS,
  default_language: DEFAULT_LANGUAGE,
  default_voice: DEFAULT_VOICE,
  models: MODELS,
} = DATA;

const LANGUAGES = Object.fromEntries(LANGUAGES_LIST.map((l) => [l.code, l]));
const greetingCache = new Map();

function sanitizeKey(raw) {
  const cleaned = String(raw || '').trim().replace(/^["']|["']$/g, '');
  if (!cleaned || /[\r\n\s]/.test(cleaned)) return '';
  return cleaned;
}

function maskKey(key) {
  if (!key) return '';
  return key.length > 10 ? `${key.slice(0, 5)}••••${key.slice(-4)}` : '••••';
}

function getHeaderApiKey(req) {
  return sanitizeKey(req?.headers?.get('x-sarvam-api-key'));
}

function getApiKey(req) {
  return getHeaderApiKey(req) || sanitizeKey(process.env.SARVAM_API_KEY);
}

function requireApiKey(overrideKey = '') {
  const key = sanitizeKey(overrideKey) || sanitizeKey(process.env.SARVAM_API_KEY);
  if (!key) {
    throw new Error('SARVAM_API_KEY is not configured. Add it in Settings or Netlify Environment Variables.');
  }
  return key;
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Sarvam-Api-Key',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      ...extraHeaders,
    },
  });
}

function langMeta(code) {
  return LANGUAGES[code] || LANGUAGES[DEFAULT_LANGUAGE];
}

function pickVoice(languageCode, requestedVoice) {
  const meta = langMeta(languageCode);
  const valid = (meta.voices || []).map((v) => v.id);
  if (requestedVoice && valid.includes(requestedVoice)) return requestedVoice;
  return valid[0] || DEFAULT_VOICE;
}

function styleInstruction(style, meta) {
  if (style === 'codemix' && meta.code !== 'en-IN') {
    return `Write in warm, crystal-clear ${meta.mix_name} — use ${meta.name} script for grammar/flow and keep key technical/scientific terms naturally in English (exactly how top IIT/MPSC teachers explain!).`;
  }
  if (style === 'formal') {
    return `Write in clear, accurate, exam-ready formal ${meta.name} suitable for MPSC/UPSC/University answers. Include precise standard terminology.`;
  }
  if (meta.code === 'en-IN') {
    return 'Write in crisp, friendly, crystal-clear Indian English like an inspiring IIT professor.';
  }
  return `Write in natural, easy-to-understand spoken ${meta.name} that feels warm and approachable.`;
}

function extractJson(raw) {
  let text = String(raw || '').trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  try {
    const p = JSON.parse(text);
    return p && typeof p === 'object' ? p : {};
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        const p = JSON.parse(m[0]);
        return p && typeof p === 'object' ? p : {};
      } catch {
        return {};
      }
    }
    return {};
  }
}

async function sarvamJson(endpoint, payload, timeoutMs = 45000, apiKey = '') {
  const key = requireApiKey(apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SARVAM_BASE}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': key,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      const msg = data?.error?.message || data?.detail || `Sarvam API ${res.status}`;
      throw new Error(msg);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function chatText(model, messages, temperature = 0.55, maxTokens = 1400, jsonMode = false, apiKey = '') {
  const body = { model, messages, temperature, max_tokens: maxTokens };
  if (jsonMode) body.response_format = { type: 'json_object' };
  try {
    const data = await sarvamJson('v2/chat/completions', body, 45000, apiKey);
    return data?.choices?.[0]?.message?.content || '';
  } catch {
    delete body.response_format;
    body.model = model === MODELS.dialogue ? MODELS.dialogue : MODELS.professor;
    const data = await sarvamJson('v1/chat/completions', body, 45000, apiKey);
    return data?.choices?.[0]?.message?.content || '';
  }
}

async function synthesizeSpeech(text, languageCode = DEFAULT_LANGUAGE, voiceId = null, pace = 1.0, apiKey = '') {
  const meta = langMeta(languageCode);
  let speaker = pickVoice(languageCode, voiceId);
  const clampedPace = Math.max(0.7, Math.min(1.3, Number(pace) || 1.0));
  const cleanText = String(text || '').replace(/[#*_`]+/g, '').trim().slice(0, 1200);
  if (!cleanText) return { audio_base64: '', speaker, model: MODELS.tts };

  let data;
  try {
    data = await sarvamJson('text-to-speech', {
      text: cleanText,
      language_code: meta.code,
      speaker,
      model: MODELS.tts,
      pace: clampedPace,
      output_audio_codec: 'mp3',
      enable_preprocessing: true,
    }, 45000, apiKey);
  } catch {
    speaker = 'priya';
    data = await sarvamJson('text-to-speech', {
      text: cleanText,
      language_code: meta.code,
      speaker,
      model: MODELS.tts,
      pace: clampedPace,
      output_audio_codec: 'mp3',
      enable_preprocessing: true,
    }, 45000, apiKey);
  }

  return {
    audio_base64: data?.audios?.[0] || '',
    mime_type: 'audio/mpeg',
    speaker,
    model: MODELS.tts,
    pace: clampedPace,
  };
}

function normalizeMcqs(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3)
    .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length >= 2)
    .map((q) => {
      const opts = q.options.slice(0, 4).map(String);
      return {
        question: String(q.question),
        options: opts,
        correct_index: Math.max(0, Math.min(opts.length - 1, Number(q.correct_index) || 0)),
        explanation: String(q.explanation || ''),
      };
    });
}

function normalizeDiagram(raw, fallbackTitle) {
  if (raw && Array.isArray(raw.steps) && raw.steps.length >= 2) {
    return {
      caption: String(raw.caption || `${fallbackTitle} — Flow Diagram`),
      steps: raw.steps.slice(0, 5).map((s) => String(s).slice(0, 34)),
    };
  }
  return { caption: '', steps: [] };
}

function normalizeWrittenExample(raw) {
  if (raw && Array.isArray(raw.lines) && raw.lines.length >= 1) {
    return {
      title: String(raw.title || 'Worked Real-World Example'),
      lines: raw.lines.slice(0, 4).map((ln) => String(ln).slice(0, 120)),
    };
  }
  return { title: '', lines: [] };
}

function computeAdaptiveDuration(topicTitle, subtopicTitle, level) {
  const lvl = String(level || 'Beginner').toLowerCase();
  const topicLow = `${topicTitle} ${subtopicTitle}`.toLowerCase();
  let mins = 11;
  let mods = 6;
  let lvlNote = 'Focused Beginner pace';
  if (lvl.includes('exam') || lvl.includes('interview')) {
    mins = 22; mods = 9; lvlNote = 'Exam/Interview depth';
  } else if (lvl.includes('inter')) {
    mins = 16; mods = 7; lvlNote = 'Intermediate depth';
  }
  const heavy = [
    'system design', 'dsa', 'data structure', 'algorithm', 'polity', 'constitution',
    'economy', 'history', 'calculus', 'linear algebra', 'ai', 'machine learning',
    'operating system', 'dbms', 'network', 'anatomy', 'criminal', 'geopolitics', 'mpsc', 'upsc',
  ];
  let depthNote = 'core concept topic';
  if (heavy.some((k) => topicLow.includes(k))) {
    mins += 4;
    mods = Math.min(10, mods + 1);
    depthNote = 'deep multi-concept topic';
  } else if (String(subtopicTitle).split(/\s+/).length >= 4) {
    mins += 2;
    depthNote = 'detailed subtopic';
  }
  return [Math.max(8, Math.min(30, mins)), mods, `${lvlNote} • ${depthNote}`];
}

function extractPrismScore(ans, maxIndex = 3.0, fallback = 0.75) {
  if (!ans || typeof ans !== 'object') return fallback;
  const raw = ans.score;
  if (typeof raw === 'number') {
    const denom = ans.legend && Object.keys(ans.legend).length >= 2 ? Object.keys(ans.legend).length - 1 : maxIndex;
    return Math.max(0, Math.min(1, raw / denom));
  }
  return fallback;
}

async function scoreStudentTurn(topic, subtopic, level, userText, currentNode, apiKey = '') {
  try {
    const resp = await sarvamJson('v2/systemone', {
      model: MODELS.decisions,
      state: `Subject: ${topic} > ${subtopic} (${level}). Current lesson module: ${currentNode}. Student's live question or answer: "${userText}"`,
      questions: {
        understanding: {
          type: 'score',
          instructions: 'Rate the student\'s demonstrated conceptual grasp or quality of reasoning (higher is stronger).',
          criteria: ['No grasp or off-topic', 'Basic curiosity / starting out', 'Solid grasp with minor gaps', 'Strong, accurate conceptual clarity'],
        },
        question_depth: {
          type: 'score',
          instructions: 'Rate how thoughtful, specific, and relevant the student\'s message is for mastering this topic.',
          criteria: ['Vague or unrelated', 'Simple clarifying prompt', 'Focused concept question or answer', 'Insightful / exam-level reasoning'],
        },
        ready_to_advance: {
          type: 'noul',
          instructions: 'Does the student explicitly ask to move to the next concept OR show solid readiness to proceed?',
        },
      },
    }, 15000, apiKey);
    const ans = resp?.answers || {};
    const u = extractPrismScore(ans.understanding, 3.0, 0.7);
    const d = extractPrismScore(ans.question_depth, 3.0, 0.72);
    const adv = ans.ready_to_advance?.noul;
    return {
      understanding: Math.round(u * 100),
      depth: Math.round(d * 100),
      ready_to_advance: typeof adv === 'number' && adv >= 0.58,
      scorer: MODELS.decisions,
    };
  } catch {
    return { understanding: 72, depth: 75, ready_to_advance: false, scorer: 'fallback' };
  }
}

function detectIntent(userText, action) {
  if (['doubt', 'reexplain', 'continue'].includes(action)) return action;
  const low = String(userText || '').trim().toLowerCase();
  const pos = /\b(haan|ha|yes|yeah|yep|clear|got it|understood|samajh|samaj|samajlo|samzale|ho|continue|next|aage|agla|pudhe|proceed|move on|resume)\b/.test(low);
  const neg = /\b(nahi|nahin|no|not|didn'?t|don'?t|still|dobara|again|punha|confus|why|how|what|kya|ka)\b/.test(low);
  if (pos && !neg) return 'continue';
  if (/\b(nahi|nahin|no|not clear|didn'?t get|confused|dobara|repeat|again|punha|explain again|simpler|samajh nahi|samjle nahi)\b/.test(low)) return 'reexplain';
  return 'doubt';
}

async function fetchYoutubeVideos(topic, subtopic, languageCode = 'en-IN', limit = 5) {
  const langName = LANGUAGES[languageCode]?.name || 'English';
  const langHint = languageCode === 'en-IN' ? '' : ` ${langName}`;
  const query = `${subtopic} ${topic}${langHint} explained lecture`.trim();
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const videos = [];
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-IN,en;q=0.9' } });
    if (res.ok) {
      const html = await res.text();
      const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
      if (match) {
        const data = JSON.parse(match[1]);
        const seen = new Set();
        const walk = (obj) => {
          if (videos.length >= limit || !obj || typeof obj !== 'object') return;
          if (obj.videoRenderer) {
            const v = obj.videoRenderer;
            const vid = v.videoId;
            const title = (v.title?.runs || []).map((r) => r.text || '').join('');
            const channel = (v.ownerText?.runs || []).map((r) => r.text || '').join('');
            const duration = v.lengthText?.simpleText || 'Video';
            const views = v.shortViewCountText?.simpleText || v.viewCountText?.simpleText || '';
            if (vid && title && !seen.has(vid)) {
              seen.add(vid);
              videos.push({
                id: vid,
                title,
                channel: channel || 'YouTube',
                duration,
                views,
                url: `https://www.youtube.com/watch?v=${vid}`,
                thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              });
            }
          }
          if (Array.isArray(obj)) obj.forEach(walk);
          else Object.values(obj).forEach(walk);
        };
        walk(data);
      }
    }
  } catch {
    // ignore network/parse errors gracefully
  }
  if (videos.length < 2 && languageCode !== 'en-IN') {
    const fb = await fetchYoutubeVideos(topic, subtopic, 'en-IN', limit);
    const seen = new Set(videos.map((v) => v.id));
    for (const v of fb) {
      if (!seen.has(v.id) && videos.length < limit) videos.push(v);
    }
  }
  return videos;
}

async function fetchWikipedia(subtopic, topic) {
  for (const title of [String(subtopic).trim(), `${String(subtopic).trim()} (${String(topic).trim()})`]) {
    try {
      const slug = encodeURIComponent(title.replace(/\s+/g, '_'));
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
        headers: { 'User-Agent': 'VishwaGuruTutor/1.0 (https://sarvam.ai; hackathon-learning-app)' },
      });
      if (res.ok) {
        const d = await res.json();
        const pageUrl = d?.content_urls?.desktop?.page;
        if (pageUrl && d.type !== 'disambiguation') {
          return {
            title: d.title || subtopic,
            extract: String(d.extract || '').slice(0, 360),
            url: pageUrl,
            source: 'Wikipedia',
            type: 'Article',
          };
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

// Minimal, valid zero-dependency binary PDF-1.4 generator for revision notes download
function escapePdfStr(str) {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text, maxChars = 84) {
  const words = escapePdfStr(text).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!w) continue;
    if ((cur + ' ' + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildSimplePdf(req) {
  const langName = LANGUAGES[req.language_code]?.name || 'English';
  const lines = [];
  lines.push({ text: 'VishwaGuru AI Classroom - Revision Study Sheet', size: 10, bold: false });
  lines.push({ text: `${req.subtopic_title || ''} (${req.topic_title || ''})`, size: 18, bold: true });
  lines.push({ text: `Level: ${req.level || 'Beginner'} | Language: ${langName}`, size: 10, bold: false });
  lines.push({ text: '------------------------------------------------------------------------------------', size: 10 });

  if (req.roadmap?.length) {
    lines.push({ text: 'Lesson Roadmap', size: 13, bold: true });
    req.roadmap.forEach((step, i) => {
      wrapLine(`${i + 1}. ${step}`).forEach((l) => lines.push({ text: l, size: 10 }));
    });
    lines.push({ text: '', size: 8 });
  }
  if (req.takeaways?.length) {
    lines.push({ text: 'Key Takeaways', size: 13, bold: true });
    req.takeaways.slice(0, 12).forEach((t) => {
      wrapLine(`- ${t}`).forEach((l) => lines.push({ text: l, size: 10 }));
    });
    lines.push({ text: '', size: 8 });
  }
  if (req.messages?.length) {
    lines.push({ text: 'Session Notes (English / Roman Summary)', size: 13, bold: true });
    req.messages.slice(-14).forEach((m) => {
      const role = m.role === 'assistant' ? 'Teacher' : 'Student';
      const body = m.english || m.roman || m.text || '';
      wrapLine(`${role}: ${body}`).forEach((l) => lines.push({ text: l, size: 9.5 }));
    });
    lines.push({ text: '', size: 8 });
  }
  if (req.youtube_videos?.length) {
    lines.push({ text: 'Recommended YouTube Lectures', size: 13, bold: true });
    req.youtube_videos.slice(0, 5).forEach((v) => {
      wrapLine(`- ${v.title} (${v.channel}): ${v.url}`, 86).forEach((l) => lines.push({ text: l, size: 9 }));
    });
    lines.push({ text: '', size: 8 });
  }
  if (req.references?.length) {
    lines.push({ text: 'Official PDFs & References', size: 13, bold: true });
    req.references.slice(0, 6).forEach((r) => {
      wrapLine(`- ${r.title}: ${r.url}`, 86).forEach((l) => lines.push({ text: l, size: 9 }));
    });
  }

  // Paginate lines into A4 pages (height 842pt, top margin 50pt, bottom margin 45pt)
  const pages = [];
  let curPage = [];
  let y = 790;
  for (const item of lines) {
    const step = (item.size || 10) + 5;
    if (y - step < 50 && curPage.length) {
      pages.push(curPage);
      curPage = [];
      y = 790;
    }
    curPage.push({ ...item, y });
    y -= step;
  }
  if (curPage.length) pages.push(curPage);

  const objects = [];
  const addObj = (content) => {
    objects.push(content);
    return objects.length;
  };
  const catalogId = addObj('');
  const pagesId = addObj('');
  const f1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  for (const pg of pages) {
    const streamCmds = pg
      .filter((i) => i.text)
      .map((i) => `BT /${i.bold ? 'F2' : 'F1'} ${i.size} Tf 48 ${i.y} Td (${escapePdfStr(i.text)}) Tj ET`)
      .join('\n');
    const streamId = addObj(`<< /Length ${Buffer.byteLength(streamCmds, 'utf8')} >>\nstream\n${streamCmds}\nendstream`);
    const pid = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >> >> /Contents ${streamId} 0 R >>`
    );
    pageIds.push(pid);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintHtml(req) {
  const langName = LANGUAGES[req.language_code]?.name || 'English';
  const roadmapHtml = (req.roadmap || []).map((r) => `<li>${escapeHtml(r)}</li>`).join('');
  const takeawaysHtml = (req.takeaways || []).slice(0, 14).map((t) => `<li>${escapeHtml(t)}</li>`).join('');
  const qaHtml = (req.messages || [])
    .map((m) => {
      const isAi = m.role === 'assistant';
      const body = escapeHtml(m.text || '');
      const en = escapeHtml(m.english || '');
      return `<div class='qa ${isAi ? 'ai' : 'user'}'><div class='qa-role'>${isAi ? 'AI Professor' : 'Your Question'}</div><div class='qa-text'>${body}</div>${en && en !== body ? `<div class='qa-en'>${en}</div>` : ''}</div>`;
    })
    .join('');
  const ytHtml = (req.youtube_videos || []).slice(0, 6).map((v) => `<li><a href='${escapeHtml(v.url)}' target='_blank'>${escapeHtml(v.title)}</a> — ${escapeHtml(v.channel)} (${escapeHtml(v.duration)})</li>`).join('');
  const refHtml = (req.references || []).slice(0, 6).map((r) => `<li><a href='${escapeHtml(r.url)}' target='_blank'>${escapeHtml(r.title)}</a> (${escapeHtml(r.source)})</li>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>विश्वगुरु Notes — ${escapeHtml(req.subtopic_title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Sans+Gurmukhi:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&family=Plus+Jakarta+Sans:wght@400;600;700&family=Rozha+One&display=swap" rel="stylesheet" />
<style>
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Bengali', 'Noto Sans Gujarati', 'Noto Sans Gurmukhi', 'Noto Sans Malayalam', 'Noto Sans Oriya', sans-serif; max-width: 820px; margin: 28px auto; padding: 0 20px; color: #1c1926; line-height: 1.6; }
  .head { border-bottom: 3px solid #d95704; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: start; gap: 12px; }
  .vg { font-family: 'Rozha One', 'Noto Sans Devanagari', serif; font-size: 22px; color: #d95704; }
  .btn { background: #d95704; color: #fff; border: 0; padding: 9px 16px; border-radius: 99px; font-weight: 700; cursor: pointer; }
  h1 { margin: 0 0 4px; font-size: 26px; }
  h2 { color: #d95704; font-size: 16px; margin-top: 22px; border-bottom: 1px solid #e6ddd0; padding-bottom: 4px; }
  .meta { font-size: 13px; color: #5c566b; }
  .qa { padding: 12px 14px; border-radius: 10px; margin: 10px 0; border: 1px solid #e6ddd0; }
  .qa.ai { background: #fbf7f0; }
  .qa.user { background: #eaf6f5; }
  .qa-role { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #0f766e; margin-bottom: 4px; }
  .qa.user .qa-role { color: #d95704; }
  .qa-text { white-space: pre-wrap; }
  .qa-en { font-size: 12.5px; color: #5c566b; margin-top: 6px; font-style: italic; }
  a { color: #0f766e; text-decoration: none; }
  @media print { .no-print { display: none; } body { margin: 0; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="meta"><span class="vg">विश्वगुरु</span> · Built with Sarvam AI</div>
      <h1>${escapeHtml(req.subtopic_title)} (${escapeHtml(req.topic_title)})</h1>
      <div class="meta">Level: ${escapeHtml(req.level)} · Language: ${escapeHtml(langName)}</div>
    </div>
    <button class="btn no-print" onclick="window.print()">Print / Save PDF</button>
  </div>
  <h2>Lesson Roadmap</h2><ol>${roadmapHtml}</ol>
  <h2>Key Takeaways</h2><ul>${takeawaysHtml}</ul>
  <h2>Runtime Lesson &amp; Q&amp;A Notes</h2>${qaHtml}
  <h2>Recommended YouTube Lectures</h2><ul>${ytHtml}</ul>
  <h2>Official PDFs &amp; Reference Links</h2><ul>${refHtml}</ul>
</body>
</html>`;
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, X-Sarvam-Api-Key',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      },
    });
  }

  const url = new URL(req.url);
  // Normalize both /.netlify/functions/api/... and /api/... paths cleanly
  const route = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '') || '/';

  const activeKey = getApiKey(req);

  try {
    if (req.method === 'GET' && route === '/health') {
      return jsonResponse({ status: 'ok', app: 'विश्वगुरु (VishwaGuru)', version: '2.0.0-netlify', models: MODELS });
    }

    if (req.method === 'GET' && route === '/config') {
      return jsonResponse({ languages: LANGUAGES_LIST, topics: TOPICS, levels: LEVELS, models: MODELS });
    }

    if (req.method === 'GET' && route === '/settings/status') {
      const headerKey = getHeaderApiKey(req);
      const key = headerKey || sanitizeKey(process.env.SARVAM_API_KEY);
      return jsonResponse({
        has_api_key: Boolean(key),
        masked_hint: maskKey(key),
        env_file_exists: false,
        platform: 'netlify',
        key_source: headerKey ? 'browser' : (key ? 'env' : 'none'),
      });
    }

    if (req.method === 'POST' && route === '/settings/api-key') {
      const body = await req.json().catch(() => ({}));
      const raw = String(body?.api_key || '').trim().replace(/^["']|["']$/g, '');
      if (!raw || /[\r\n\s]/.test(raw) || raw.length < 8) {
        return jsonResponse({ detail: 'Please paste a valid Sarvam API key (at least 8 characters, no spaces).' }, 400);
      }
      return jsonResponse({
        status: 'saved',
        mode: 'browser',
        platform: 'netlify',
        key_source: 'browser',
        has_api_key: true,
        masked_hint: maskKey(raw),
      });
    }

    if (req.method === 'POST' && route === '/topics/custom') {
      const { prompt, language_code = DEFAULT_LANGUAGE } = await req.json();
      const meta = langMeta(language_code);
      const raw = await chatText(
        MODELS.coach,
        [
          {
            role: 'system',
            content: `You are a senior curriculum designer at IIT. Convert the learner's requirement into a structured learning topic with 5 progressive subtopics. Learner language context: ${meta.name}. Write titles/hints concisely in clear English. Return ONLY valid JSON: {"title":"2-4 word title","tagline":"1-line promise","recommended_level":"Beginner|Intermediate|Exam / Interview Ready","subtopics":[{"id":"slug","title":"short subtopic","hint":"3-6 key concepts"}]}`,
          },
          { role: 'user', content: String(prompt || '').trim() },
        ],
        0.5,
        1200,
        true,
        activeKey
      );
      const d = extractJson(raw);
      const subtopics = (d.subtopics || []).slice(0, 6).map((s, i) => ({
        id: String(s.id || s.title || `sub-${i}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) || `sub-${i}`,
        title: String(s.title || `Module ${i + 1}`),
        hint: String(s.hint || 'Core concepts and applications'),
      }));
      const title = String(d.title || String(prompt || 'Custom Topic').slice(0, 36));
      return jsonResponse({
        id: `custom-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'topic'}`,
        title,
        icon: 'sparkles',
        tagline: String(d.tagline || prompt),
        accent: 'saffron',
        recommended_level: String(d.recommended_level || 'Beginner'),
        subtopics: subtopics.length ? subtopics : [{ id: 'foundations', title: 'Core Foundations', hint: 'Key concepts' }],
        is_custom: true,
      });
    }

    if (req.method === 'GET' && route === '/classroom/mic-greeting') {
      const lang = url.searchParams.get('language_code') || DEFAULT_LANGUAGE;
      const voiceId = url.searchParams.get('voice_id') || null;
      const pace = Number(url.searchParams.get('pace') || 1.0);
      const event = ['mic', 'cam', 'hand'].includes(url.searchParams.get('event')) ? url.searchParams.get('event') : 'mic';
      const rawName = String(url.searchParams.get('student_name') || '').replace(/[^A-Za-z0-9\s\u0900-\u0DFF-]/g, '').trim().slice(0, 24);
      const firstName = rawName ? rawName.split(/\s+/)[0] : '';
      const meta = langMeta(lang);
      const fallbackName = ['hi-IN', 'mr-IN'].includes(meta.code) ? 'Dost' : 'friend';
      let text = '';
      if (firstName) {
        text = (ACTION_GREETINGS[meta.code]?.[event] || ACTION_GREETINGS['en-IN'].mic).replace('{name}', firstName);
      } else if (event === 'mic') {
        text = MIC_GREETINGS[meta.code] || MIC_GREETINGS['en-IN'];
      } else {
        text = (ACTION_GREETINGS[meta.code]?.[event] || ACTION_GREETINGS['en-IN'].mic).replace('{name}', fallbackName);
      }
      const speaker = pickVoice(meta.code, voiceId);
      const ck = `${meta.code}|${speaker}|${pace.toFixed(2)}|${text}`;
      if (!getHeaderApiKey(req) && greetingCache.has(ck)) return jsonResponse(greetingCache.get(ck));
      const audio = await synthesizeSpeech(text, meta.code, speaker, pace, activeKey);
      const res = { text, language_code: meta.code, speaker: audio.speaker, audio_base64: audio.audio_base64, mime_type: 'audio/mpeg' };
      if (!getHeaderApiKey(req)) greetingCache.set(ck, res);
      return jsonResponse(res);
    }

    if (req.method === 'POST' && route === '/tutor/start') {
      const b = await req.json();
      const meta = langMeta(b.language_code || DEFAULT_LANGUAGE);
      const [autoMins, slideCount, durationReason] = computeAdaptiveDuration(b.topic_title, b.subtopic_title, b.level);
      const targetMins = b.duration_minutes ? Math.max(8, Math.min(30, Number(b.duration_minutes))) : autoMins;
      const sysPrompt = `You are an extraordinary IIT professor teaching a LIVE 1-on-1 ADAPTIVE VIDEO CLASS (~${targetMins} min based on ${durationReason}) on ${b.topic_title} -> ${b.subtopic_title} (Level: ${b.level}). ${b.custom_goal ? `Goal: ${b.custom_goal}.` : ''}\n${styleInstruction(b.teaching_style, meta)}\nDesign a ${slideCount}-module sequential syllabus. Keep every field concise so JSON completes cleanly. Return ONLY valid JSON: {"roadmap":["${slideCount} concise module titles"],"slide_title":"heading","board_bullets":["3 short chalkboard lines"],"formula_or_term":"1 highlight","diagram":{"caption":"title","steps":["3-4 short connected labels"]},"written_example":{"title":"Real-World Worked Example","lines":["2-3 short notebook steps"]},"slide_mcqs":[{"question":"MCQ 1","options":["A","B","C","D"],"correct_index":0,"explanation":"1-line why"},{"question":"MCQ 2","options":["A","B","C","D"],"correct_index":1,"explanation":"1-line why"}],"lesson_text":"4-6 crisp conversational sentences","spoken_summary":"natural 4-6 sentence TTS script without markdown","english_summary":"short English summary","analogy":"1 Indian real-world analogy","key_takeaways":["3-4 concise points in English"],"check_question":"1 quick check question","suggested_questions":["3 short follow-ups"]}`;
      const raw = await chatText(MODELS.professor, [{ role: 'system', content: sysPrompt }, { role: 'user', content: `Begin the live class on ${b.subtopic_title} now!` }], 0.45, 3600, true, activeKey);
      const d = extractJson(raw);
      const roadmap = Array.isArray(d.roadmap) && d.roadmap.length >= 4 ? d.roadmap.slice(0, slideCount).map(String) : [
        `Big Picture of ${b.subtopic_title}`, 'Core Foundations', 'How It Works', 'Key Terms & Laws', 'Real-World Examples', 'Summary & Recap',
      ].slice(0, slideCount);
      const rawTrim = String(raw || '').trim();
      const lessonText = String(d.lesson_text || (rawTrim.startsWith('{') ? `Welcome! Today we will learn ${b.subtopic_title} step by step at your own pace.` : rawTrim.slice(0, 800)));
      const spokenSummary = String(d.spoken_summary || lessonText.slice(0, 900));
      const lesson = {
        roadmap,
        duration_minutes: targetMins,
        duration_reason: durationReason,
        current_node_index: 0,
        classroom_state: 'teaching',
        smartboard: {
          slide_title: String(d.slide_title || roadmap[0]),
          bullets: (d.board_bullets || d.key_takeaways || []).slice(0, 4).map(String),
          formula_or_term: String(d.formula_or_term || ''),
          analogy: String(d.analogy || ''),
          diagram: normalizeDiagram(d.diagram, String(d.slide_title || roadmap[0])),
          written_example: normalizeWrittenExample(d.written_example),
        },
        slide_mcqs: normalizeMcqs(d.slide_mcqs),
        lesson_text: lessonText,
        spoken_summary: spokenSummary,
        english_summary: String(d.english_summary || lessonText.slice(0, 300)),
        analogy: String(d.analogy || ''),
        key_takeaways: (d.key_takeaways || []).slice(0, 5).map(String),
        check_question: String(d.check_question || ''),
        suggested_questions: (d.suggested_questions || []).slice(0, 3).map(String),
        clarity_labels: CLARITY_LABELS[meta.code] || CLARITY_LABELS['en-IN'],
        mic_greeting: MIC_GREETINGS[meta.code] || MIC_GREETINGS['en-IN'],
        model: MODELS.professor,
      };
      let audio = null;
      if (b.include_audio !== false && spokenSummary) {
        try { audio = await synthesizeSpeech(spokenSummary, meta.code, b.voice_id, b.pace || 1.0, activeKey); } catch { audio = null; }
      }
      return jsonResponse({ lesson, audio });
    }

    if (req.method === 'POST' && route === '/tutor/ask') {
      const b = await req.json();
      const meta = langMeta(b.language_code || DEFAULT_LANGUAGE);
      const roadmap = Array.isArray(b.roadmap) ? b.roadmap : [];
      const safeIdx = roadmap.length ? Math.max(0, Math.min(roadmap.length - 1, Number(b.current_node_index) || 0)) : 0;
      const action = detectIntent(b.user_text, b.action || 'auto');
      const nextIdx = action === 'continue' && roadmap.length ? Math.min(roadmap.length - 1, safeIdx + 1) : safeIdx;
      const targetNode = roadmap[nextIdx] || b.subtopic_title;
      const isFinal = action === 'continue' && roadmap.length > 0 && safeIdx >= roadmap.length - 1;
      const clarityLine = CLARITY_CHECKS[meta.code] || CLARITY_CHECKS['en-IN'];
      const clarityLabels = CLARITY_LABELS[meta.code] || CLARITY_LABELS['en-IN'];

      const modeInst = action === 'continue'
        ? `Student understood! Warmly acknowledge and ${isFinal ? 'wrap up with encouragement to take the Quiz & download notes.' : `continue smoothly on Slide ${nextIdx + 1}: "${targetNode}".`}`
        : action === 'reexplain'
          ? `Student did NOT fully understand! Re-explain simply with a NEW everyday Indian analogy. End spoken_summary & clarity_check with: "${clarityLine}"`
          : `Student raised their hand MID-CLASS to ask ANY doubt! Pause the slide, answer clearly with a crisp example, and DO NOT stop without asking: "${clarityLine}"`;

      const convo = [
        {
          role: 'system',
          content: `You are an IIT professor teaching LIVE on ${b.topic_title} -> ${b.subtopic_title} (${b.level}). Roadmap: ${roadmap.map((r, i) => `${i + 1}. ${r}`).join(', ')}. Current slide: ${nextIdx + 1}. ${targetNode}.\n${styleInstruction(b.teaching_style, meta)}\n${modeInst}\nReturn ONLY valid JSON: {"slide_title":"heading","board_bullets":["3 lines"],"formula_or_term":"highlight","diagram":{"caption":"title","steps":["3-4 labels"]},"written_example":{"title":"Worked Example","lines":["2-3 steps"]},"slide_mcqs":[{"question":"MCQ","options":["A","B","C","D"],"correct_index":0,"explanation":"why"}],"answer_text":"4-6 short sentences","spoken_summary":"TTS script without markdown","english_summary":"short English summary","analogy":"1 analogy","clarity_check":"clarity question or empty","check_question":"","suggested_questions":["3 follow-ups"]}`,
        },
        ...(b.history || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 900) })),
        { role: 'user', content: b.user_text },
      ];

      const [profRaw, coachRaw, prism] = await Promise.all([
        chatText(MODELS.professor, convo, 0.45, 2800, true, activeKey),
        chatText(
          MODELS.coach,
          [
            { role: 'system', content: `Extract 2 concise English revision takeaways and 1 exam tip for ${b.topic_title} -> ${b.subtopic_title}. Return ONLY JSON: {"takeaways":["2 facts"],"exam_tip":"1 short tip"}` },
            { role: 'user', content: `Slide: ${targetNode}\nStudent: ${b.user_text}` },
          ],
          0.35,
          800,
          true,
          activeKey
        ),
        scoreStudentTurn(b.topic_title, b.subtopic_title, b.level, b.user_text, targetNode, activeKey),
      ]);

      const prof = extractJson(profRaw);
      const coach = extractJson(coachRaw);
      const profTrim = String(profRaw || '').trim();
      let answerText = String(prof.answer_text || (profTrim.startsWith('{') ? `Let's break down "${b.user_text}" clearly step by step.` : profTrim.slice(0, 800)));
      let spokenSummary = String(prof.spoken_summary || answerText.slice(0, 450));
      let returnedClarity = '';
      let classroomState = isFinal ? 'completed' : 'teaching';

      if (action === 'doubt' || action === 'reexplain') {
        returnedClarity = String(prof.clarity_check || clarityLine);
        if (!/clear|समझ|समज|புரி|అర్థ|ಅರ್ಥ|বুঝ|સમજ|ਸਮਝ|മനസ്സില|ବୁଝି|\?/i.test(spokenSummary.slice(-160))) {
          spokenSummary = `${spokenSummary.trim()} ${returnedClarity}`;
        }
        if (!/clear|समझ|समज|புரி|అర్థ|ಅರ್ಥ|বুঝ|સમજ|ਸਮਝ|മനസ്സില|ବୁଝି|\?/i.test(answerText.slice(-160))) {
          answerText = `${answerText.trim()}\n\n${returnedClarity}`;
        }
        classroomState = 'clarity_check';
      }

      const deltaSec = action === 'doubt' || action === 'reexplain' || prism.understanding < 55
        ? 120
        : action === 'continue' && prism.understanding >= 82
          ? -30
          : 0;
      const pacingNote = deltaSec > 0 ? '+2m added for deeper clarity' : deltaSec < 0 ? 'Fast-tracking — great grasp!' : 'Right on adaptive pace';

      let audio = null;
      if (b.include_audio !== false && spokenSummary) {
        try { audio = await synthesizeSpeech(spokenSummary, meta.code, b.voice_id, b.pace || 1.0, activeKey); } catch { audio = null; }
      }

      return jsonResponse({
        answer_text: answerText,
        duration_delta_sec: deltaSec,
        pacing_note: pacingNote,
        spoken_summary: spokenSummary,
        english_summary: String(prof.english_summary || answerText.slice(0, 280)),
        analogy: String(prof.analogy || ''),
        check_question: String(prof.check_question || ''),
        clarity_check: returnedClarity,
        clarity_labels: clarityLabels,
        classroom_state: classroomState,
        resolved_action: action,
        smartboard: {
          slide_title: String(prof.slide_title || targetNode),
          bullets: (prof.board_bullets || coach.takeaways || []).slice(0, 4).map(String),
          formula_or_term: String(prof.formula_or_term || ''),
          analogy: String(prof.analogy || ''),
          diagram: normalizeDiagram(prof.diagram, String(prof.slide_title || targetNode)),
          written_example: normalizeWrittenExample(prof.written_example),
        },
        slide_mcqs: action === 'continue' ? normalizeMcqs(prof.slide_mcqs) : [],
        suggested_questions: (prof.suggested_questions || []).slice(0, 3).map(String),
        takeaways: (coach.takeaways || []).slice(0, 3).map(String),
        exam_tip: String(coach.exam_tip || 'Write down the key concept in one line from memory right after class.'),
        scores: { understanding: prism.understanding, depth: prism.depth, scorer: prism.scorer },
        current_node_index: nextIdx,
        advanced: nextIdx > safeIdx,
        audio,
        models_used: { professor: MODELS.professor, coach: MODELS.coach, rubric: prism.scorer },
      });
    }

    if (req.method === 'POST' && route === '/tutor/quiz') {
      const b = await req.json();
      const meta = langMeta(b.language_code || DEFAULT_LANGUAGE);
      const raw = await chatText(
        MODELS.coach,
        [
          { role: 'system', content: `Create a 3-MCQ diagnostic quiz on ${b.topic_title} -> ${b.subtopic_title} (${b.level}). ${styleInstruction(b.teaching_style, meta)} Return ONLY JSON: {"questions":[{"question":"...","options":["A","B","C","D"],"correct_index":0,"explanation":"why"}]}` },
          { role: 'user', content: 'Generate the 3 MCQs now.' },
        ],
        0.45,
        1800,
        true,
        activeKey
      );
      return jsonResponse({
        topic: b.topic_title,
        subtopic: b.subtopic_title,
        questions: normalizeMcqs(extractJson(raw).questions),
        model: MODELS.coach,
      });
    }

    if (req.method === 'POST' && route === '/materials') {
      const b = await req.json();
      const langName = LANGUAGES[b.language_code]?.name || 'English';
      const [videos, wiki] = await Promise.all([
        fetchYoutubeVideos(b.topic_title, b.subtopic_title, b.language_code || 'en-IN', 5),
        fetchWikipedia(b.subtopic_title, b.topic_title),
      ]);
      const topicObj = TOPICS.find((t) => t.id === b.topic_id);
      const references = [];
      if (wiki) references.push(wiki);
      if (topicObj?.reference_links) references.push(...topicObj.reference_links);
      else references.push(
        { title: 'NCERT Official Textbooks (PDF)', source: 'NCERT', url: 'https://ncert.nic.in/textbook.php', type: 'PDF Portal' },
        { title: 'NPTEL IIT Courses & Notes', source: 'NPTEL', url: 'https://nptel.ac.in/courses', type: 'IIT Notes' }
      );
      references.push({
        title: `Find Free PDF Notes: ${b.subtopic_title}`,
        source: 'PDF Search',
        url: `https://www.google.com/search?q=${encodeURIComponent(`${b.subtopic_title} ${b.topic_title} notes filetype:pdf`)}`,
        type: 'PDF Search',
      });
      return jsonResponse({
        topic: b.topic_title,
        subtopic: b.subtopic_title,
        language_name: langName,
        youtube_videos: videos,
        youtube_search_url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${b.subtopic_title} ${b.topic_title} ${langName} lecture`)}`,
        references,
      });
    }

    if (req.method === 'POST' && route === '/materials/pdf') {
      const b = await req.json();
      const pdfBuf = buildSimplePdf(b);
      const slug = String(b.subtopic_title || 'study-notes').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'study-notes';
      return new Response(pdfBuf, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="vishwaguru-${slug}.pdf"`,
        },
      });
    }

    if (req.method === 'POST' && route === '/materials/print-sheet') {
      const b = await req.json();
      return new Response(buildPrintHtml(b), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (req.method === 'POST' && route === '/stt') {
      const key = requireApiKey(activeKey);
      const form = await req.formData();
      const file = form.get('file');
      if (!file) return jsonResponse({ detail: 'Empty audio upload.' }, 400);
      const rawLang = String(form.get('language_code') || 'unknown');
      const rawMode = String(form.get('mode') || 'codemix');
      const baseCt = String(file.type || 'audio/webm').split(';')[0].trim().toLowerCase() || 'audio/webm';
      const ext = baseCt.includes('wav') ? 'wav' : baseCt.includes('ogg') ? 'ogg' : baseCt.includes('mp4') ? 'm4a' : baseCt.includes('mpeg') || baseCt.includes('mp3') ? 'mp3' : 'webm';
      const cleanBlob = new Blob([await file.arrayBuffer()], { type: baseCt });

      const outForm = new FormData();
      outForm.append('file', cleanBlob, `speech.${ext}`);
      outForm.append('model', MODELS.stt);
      outForm.append('mode', ['transcribe', 'translate', 'verbatim', 'translit', 'codemix'].includes(rawMode) ? rawMode : 'codemix');
      outForm.append('language_code', LANGUAGES[rawLang] ? rawLang : 'unknown');

      const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
        method: 'POST',
        headers: { 'api-subscription-key': key },
        body: outForm,
      });
      const data = await res.json();
      if (!res.ok) return jsonResponse({ detail: data?.error?.message || 'Transcription failed' }, res.status);
      return jsonResponse({
        transcript: data.transcript || '',
        language_code: data.language_code || rawLang,
        language_probability: data.language_probability ?? null,
        model: MODELS.stt,
        mode: rawMode,
      });
    }

    if (req.method === 'POST' && route === '/tts') {
      const b = await req.json();
      return jsonResponse(await synthesizeSpeech(b.text, b.language_code || DEFAULT_LANGUAGE, b.voice_id, b.pace || 1.0, activeKey));
    }

    if (req.method === 'POST' && route === '/xray') {
      const b = await req.json();
      const clean = String(b.text || '').trim().slice(0, 500);
      const target = langMeta(b.target_language_code || DEFAULT_LANGUAGE).code;
      let anchorEn = clean;
      if ((b.source_language_code || 'en-IN') !== 'en-IN') {
        try {
          const enResp = await sarvamJson('translate', {
            input: clean,
            source_language_code: b.source_language_code,
            target_language_code: 'en-IN',
            mode: 'modern-colloquial',
            model: MODELS.translate,
          }, 45000, activeKey);
          if (enResp?.translated_text) anchorEn = enResp.translated_text;
        } catch {
          anchorEn = clean;
        }
      }
      const modes = [
        ['code-mixed', 'Easy Code-Mix', 'Best for fast intuition with English tech terms'],
        ['modern-colloquial', 'Natural Spoken', 'Warm everyday explanation in native language'],
        ['formal', 'Exam Formal', 'Polished textbook wording for written exams'],
      ];
      const variants = await Promise.all(
        modes.map(async ([modeId, label, desc]) => {
          let native = '';
          let roman = '';
          try {
            const tr = await sarvamJson('translate', {
              input: anchorEn,
              source_language_code: 'en-IN',
              target_language_code: target,
              mode: modeId,
              model: MODELS.translate,
              output_script: modeId !== 'formal' ? 'spoken-form-in-native' : 'fully-native',
            }, 45000, activeKey);
            native = tr?.translated_text || '';
          } catch {
            native = '';
          }
          if (native && target !== 'en-IN') {
            try {
              const tl = await sarvamJson('transliterate', {
                input: native,
                source_language_code: target,
                target_language_code: 'en-IN',
              }, 45000, activeKey);
              roman = tl?.transliterated_text || '';
            } catch {
              roman = '';
            }
          }
          return { mode: modeId, label, description: desc, native, roman };
        })
      );
      return jsonResponse({
        english: anchorEn,
        language_code: target,
        language_name: langMeta(target).name,
        variants,
        model: MODELS.translate,
      });
    }

    return jsonResponse({ detail: `Unknown endpoint: ${req.method} ${route}` }, 404);
  } catch (err) {
    return jsonResponse({ detail: err?.message || 'Internal serverless error' }, 500);
  }
}
