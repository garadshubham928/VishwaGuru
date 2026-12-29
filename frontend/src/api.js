const JSON_HEADERS = { 'Content-Type': 'application/json' };
const CUSTOM_KEY_STORAGE = 'vishwaguru_api_key_v1';

export function getStoredApiKey() {
  try {
    return (localStorage.getItem(CUSTOM_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function clearStoredApiKey() {
  try {
    localStorage.removeItem(CUSTOM_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

function apiHeaders(extra = {}) {
  const customKey = getStoredApiKey();
  return customKey ? { ...extra, 'X-Sarvam-Api-Key': customKey } : extra;
}

async function handleResponse(res) {
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || data.error || msg;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(msg);
  }
  return res.json();
}

export async function fetchConfig() {
  const res = await fetch('/api/config', { headers: apiHeaders() });
  return handleResponse(res);
}

export async function fetchSettingsStatus() {
  const res = await fetch('/api/settings/status', { headers: apiHeaders() });
  return handleResponse(res);
}

export async function saveSarvamApiKey(apiKey) {
  const cleaned = String(apiKey || '').trim().replace(/^["']|["']$/g, '');
  const res = await fetch('/api/settings/api-key', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify({ api_key: cleaned }),
  });
  const data = await handleResponse(res);
  if (data.mode === 'browser' || data.platform === 'netlify') {
    try {
      localStorage.setItem(CUSTOM_KEY_STORAGE, cleaned);
    } catch {
      // ignore storage errors
    }
  }
  return data;
}

export async function createCustomTopic(prompt, languageCode) {
  const res = await fetch('/api/topics/custom', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify({ prompt, language_code: languageCode }),
  });
  return handleResponse(res);
}

export async function startTutorSession(payload) {
  const res = await fetch('/api/tutor/start', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function askTutorQuestion(payload) {
  const res = await fetch('/api/tutor/ask', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function fetchQuickQuiz(payload) {
  const res = await fetch('/api/tutor/quiz', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function fetchStudyMaterials(payload) {
  const res = await fetch('/api/materials', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function downloadStudyPdf(payload) {
  const res = await fetch('/api/materials/pdf', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Could not generate PDF.');
  return res.blob();
}

export async function openMultilingualPrintSheet(payload) {
  const res = await fetch('/api/materials/print-sheet', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Could not open print sheet.');
  return res.text();
}

export async function transcribeAudioBlob(blob, languageCode = 'unknown', mode = 'codemix') {
  const form = new FormData();
  const baseType = (blob.type || 'audio/webm').split(';')[0].trim().toLowerCase() || 'audio/webm';
  const ext = baseType.includes('wav') ? 'wav' : baseType.includes('ogg') ? 'ogg' : baseType.includes('mp4') ? 'm4a' : 'webm';
  const cleanBlob = new Blob([blob], { type: baseType });
  form.append('file', cleanBlob, `speech.${ext}`);
  form.append('language_code', languageCode);
  form.append('mode', mode);
  const res = await fetch('/api/stt', { method: 'POST', headers: apiHeaders(), body: form });
  return handleResponse(res);
}

export async function fetchMicGreeting(languageCode, voiceId, pace = 1.0, event = 'mic', studentName = '') {
  const qs = new URLSearchParams({
    language_code: languageCode,
    voice_id: voiceId || '',
    pace: String(pace),
    event,
    student_name: studentName || '',
  });
  const res = await fetch(`/api/classroom/mic-greeting?${qs.toString()}`, { headers: apiHeaders() });
  return handleResponse(res);
}

export async function synthesizeSpeech({ text, languageCode, voiceId, pace = 1.0 }) {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify({
      text,
      language_code: languageCode,
      voice_id: voiceId,
      pace,
    }),
  });
  return handleResponse(res);
}

export async function fetchRegisterXRay({ text, targetLanguageCode, sourceLanguageCode = 'en-IN' }) {
  const res = await fetch('/api/xray', {
    method: 'POST',
    headers: apiHeaders(JSON_HEADERS),
    body: JSON.stringify({
      text,
      target_language_code: targetLanguageCode,
      source_language_code: sourceLanguageCode,
    }),
  });
  return handleResponse(res);
}
