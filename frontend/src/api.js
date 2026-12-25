const JSON_HEADERS = { 'Content-Type': 'application/json' };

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
  const res = await fetch('/api/config');
  return handleResponse(res);
}

export async function fetchSettingsStatus() {
  const res = await fetch('/api/settings/status');
  return handleResponse(res);
}

export async function saveSarvamApiKey(apiKey) {
  const res = await fetch('/api/settings/api-key', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ api_key: apiKey }),
  });
  return handleResponse(res);
}

export async function createCustomTopic(prompt, languageCode) {
  const res = await fetch('/api/topics/custom', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ prompt, language_code: languageCode }),
  });
  return handleResponse(res);
}

export async function startTutorSession(payload) {
  const res = await fetch('/api/tutor/start', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function askTutorQuestion(payload) {
  const res = await fetch('/api/tutor/ask', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function fetchQuickQuiz(payload) {
  const res = await fetch('/api/tutor/quiz', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function fetchStudyMaterials(payload) {
  const res = await fetch('/api/materials', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function downloadStudyPdf(payload) {
  const res = await fetch('/api/materials/pdf', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Could not generate PDF.');
  return res.blob();
}

export async function openMultilingualPrintSheet(payload) {
  const res = await fetch('/api/materials/print-sheet', {
    method: 'POST',
    headers: JSON_HEADERS,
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
  const res = await fetch('/api/stt', { method: 'POST', body: form });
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
  const res = await fetch(`/api/classroom/mic-greeting?${qs.toString()}`);
  return handleResponse(res);
}

export async function synthesizeSpeech({ text, languageCode, voiceId, pace = 1.0 }) {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: JSON_HEADERS,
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
    headers: JSON_HEADERS,
    body: JSON.stringify({
      text,
      target_language_code: targetLanguageCode,
      source_language_code: sourceLanguageCode,
    }),
  });
  return handleResponse(res);
}
