import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  GraduationCap,
  Bookmark,
  History,
  Settings,
  Loader2,
  Menu,
  X,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  fetchConfig,
  createCustomTopic,
  startTutorSession,
  askTutorQuestion,
  fetchStudyMaterials,
  synthesizeSpeech,
} from './api';
import LearningWizard from './components/LearningWizard';
import LiveClassroom from './components/LiveClassroom';
import NotebookView from './components/NotebookView';
import PreviousClassesView from './components/PreviousClassesView';
import SettingsModal from './components/SettingsModal';
import PhraseXRay from './components/PhraseXRay';
import BrandLogo from './components/BrandLogo';
import ToastHost from './components/ToastHost';
import ConfirmModal from './components/ConfirmModal';

const NOTES_KEY = 'boloflow_notes_v2';
const HISTORY_KEY = 'boloflow_history_v1';
const PROFILE_KEY = 'boloflow_profile_v1';

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const VIEW_META = {
  wizard: { label: 'Setup Path', crumb: 'Choose Topic' },
  studio: { label: 'Live Classroom', crumb: 'Active Session' },
  notebook: { label: 'Study Notebook', crumb: 'Saved Notes' },
  history: { label: 'Previous Classes', crumb: 'Session History' },
};

export default function App() {
  const [view, setView] = useState('wizard'); // wizard | studio | notebook | history
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Toasts & destructive confirmation dialog
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState({ open: false });

  const pushToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [topics, setTopics] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [levels, setLevels] = useState(['Beginner', 'Intermediate', 'Exam / Interview Ready']);
  const [models, setModels] = useState({});

  // Persisted student profile, history & notes (exact existing keys preserved!)
  const [profile, setProfile] = useState(() => loadJson(PROFILE_KEY, { name: '', goal: '', defaultLang: 'hi-IN' }));
  const [history, setHistory] = useState(() => loadJson(HISTORY_KEY, []));
  const [notes, setNotes] = useState(() => loadJson(NOTES_KEY, []));

  // Wizard selections — intentionally NO defaults pre-selected!
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState(null);
  const [customSubtopic, setCustomSubtopic] = useState('');
  const [level, setLevel] = useState('');
  const [selectedLang, setSelectedLang] = useState('');
  const [teachingStyle, setTeachingStyle] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [pace, setPace] = useState(null);
  const [wizardKey, setWizardKey] = useState(0);
  const [previewingVoiceId, setPreviewingVoiceId] = useState('');
  const [isStarting, setIsStarting] = useState(false);

  // Active Live Classroom state
  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [roadmap, setRoadmap] = useState([]);
  const [estimatedMinutes, setEstimatedMinutes] = useState(16);
  const [durationReason, setDurationReason] = useState('');
  const [adaptiveDeltaSec, setAdaptiveDeltaSec] = useState(0);
  const [pacingNote, setPacingNote] = useState('');
  const [currentNodeIndex, setCurrentNodeIndex] = useState(0);
  const [smartboard, setSmartboard] = useState(null);
  const [slideMcqs, setSlideMcqs] = useState([]);
  const [slideAudioDone, setSlideAudioDone] = useState(false);
  const [classroomState, setClassroomState] = useState('teaching');
  const [clarityCheck, setClarityCheck] = useState('');
  const [clarityLabels, setClarityLabels] = useState(null);
  const [micGreetingText, setMicGreetingText] = useState('');
  const [takeaways, setTakeaways] = useState([]);
  const [latestExamTip, setLatestExamTip] = useState('');
  const [latestScores, setLatestScores] = useState(null);
  const [materials, setMaterials] = useState(null);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [resumeElapsed, setResumeElapsed] = useState(0);
  const [resumeDoubtSec, setResumeDoubtSec] = useState(0);

  // Live audio player + amplitude sync
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [amplitude, setAmplitude] = useState(0);
  const [activeCaptionText, setActiveCaptionText] = useState('');
  const [xrayPhrase, setXrayPhrase] = useState(null);

  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    fetchConfig()
      .then((data) => {
        setTopics(data.topics || []);
        setLanguages(data.languages || []);
        if (data.levels?.length) setLevels(data.levels);
        setModels(data.models || {});
      })
      .catch((err) => setGlobalError(err.message || 'Could not reach backend API.'))
      .finally(() => setLoading(false));

    return () => {
      cancelAnimationFrame(rafRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch {}
  }, [notes]);

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch {}
  }, [history]);

  useEffect(() => {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {}
  }, [profile]);

  // Global Escape handler for Settings & Phrase X-Ray modals
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (xrayPhrase) setXrayPhrase(null);
        else if (showSettings) setShowSettings(false);
        else if (mobileNavOpen) setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [xrayPhrase, showSettings, mobileNavOpen]);

  const activeLangObj = languages.find((l) => l.code === selectedLang) || languages[0];
  const activeVoiceObj = activeLangObj?.voices?.find((v) => v.id === selectedVoice) || activeLangObj?.voices?.[0];

  const upsertHistory = useCallback((id, patch) => {
    if (!id) return;
    setHistory((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      const now = Date.now();
      if (idx === -1) return [{ id, updatedAt: now, ...patch }, ...prev].slice(0, 30);
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch, updatedAt: now };
      return next;
    });
  }, []);

  const handleSessionTick = useCallback(
    (elapsedSec, doubtSec) => {
      if (activeHistoryId) upsertHistory(activeHistoryId, { elapsedSec, doubtSec });
    },
    [activeHistoryId, upsertHistory]
  );

  const stopMeterLoop = () => {
    cancelAnimationFrame(rafRef.current);
    setAmplitude(0);
  };

  const stopAudio = () => {
    stopMeterLoop();
    if (audioRef.current) audioRef.current.pause();
    setIsPlaying(false);
  };

  const resumeAudio = () => {
    if (audioRef.current && audioRef.current.paused && !audioRef.current.ended) {
      audioRef.current.play().catch(() => {});
    }
  };

  const startMeterLoop = (audioEl) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const src = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
    } catch {
      analyserRef.current = null;
    }

    const freqData = new Uint8Array(64);
    const tick = () => {
      let amp = 0;
      if (analyserRef.current) {
        analyserRef.current.getByteTimeDomainData(freqData);
        let sq = 0;
        for (let i = 0; i < freqData.length; i++) {
          const v = (freqData[i] - 128) / 128;
          sq += v * v;
        }
        amp = Math.min(1, Math.sqrt(sq / freqData.length) * 5.2);
      }
      if (amp < 0.04 && audioRef.current && !audioRef.current.paused) {
        const t = performance.now();
        amp = 0.25 + 0.55 * Math.max(0, Math.sin(t / 75) * Math.sin(t / 190));
      }
      setAmplitude(amp);
      rafRef.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  };

  const playBase64 = (b64, mime = 'audio/mpeg', captionText = '') => {
    if (!b64) return;
    stopMeterLoop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (captionText) setActiveCaptionText(captionText);
    const audio = new Audio(`data:${mime};base64,${b64}`);
    audio.playbackRate = 1.0;
    audioRef.current = audio;

    audio.onloadedmetadata = () => setAudioDuration(audio.duration || 0);
    audio.ontimeupdate = () => {
      const dur = audio.duration || 0;
      setAudioCurrentTime(audio.currentTime || 0);
      setAudioDuration(dur);
      setAudioProgress(dur > 0 ? audio.currentTime / dur : 0);
    };
    audio.onplay = () => {
      setIsPlaying(true);
      startMeterLoop(audio);
    };
    audio.onpause = () => {
      setIsPlaying(false);
      stopMeterLoop();
    };
    audio.onended = () => {
      setIsPlaying(false);
      setAudioProgress(1);
      setSlideAudioDone(true);
      stopMeterLoop();
    };
    audio.onerror = () => {
      setIsPlaying(false);
      stopMeterLoop();
    };
    audio.play().catch(() => setIsPlaying(false));
  };

  const handleTogglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (audio.ended || (audio.duration && audio.currentTime >= audio.duration - 0.1)) audio.currentTime = 0;
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const handleReplayAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  };

  const handleSeekAudio = (pct) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    audio.currentTime = pct * audio.duration;
    setAudioProgress(pct);
  };

  const handleChangeLivePace = (nextPace) => {
    setPace(nextPace);
    if (session) setSession((prev) => ({ ...prev, pace: nextPace }));
    if (audioRef.current) audioRef.current.playbackRate = nextPace / (session?.pace || 1.0);
  };

  const resetWizardSelections = () => {
    setSelectedTopic(null);
    setSelectedSubtopic(null);
    setCustomSubtopic('');
    setLevel('');
    setSelectedLang('');
    setTeachingStyle('');
    setSelectedVoice('');
    setSelectedAvatar('');
    setPace(null);
    setWizardKey((k) => k + 1);
  };

  const navigateTo = (nextView) => {
    setMobileNavOpen(false);
    if (nextView === 'wizard') resetWizardSelections();
    setView(nextView);
  };

  const handleSelectLanguage = (code) => {
    setSelectedLang(code);
    setSelectedVoice('');
  };

  const handleSelectTopic = (t) => {
    setSelectedTopic(t);
    setCustomSubtopic('');
    setSelectedSubtopic(null);
  };

  const handlePreviewVoice = async (voice) => {
    setPreviewingVoiceId(voice.id);
    setSelectedVoice(voice.id);
    try {
      const sample = activeLangObj?.sample_text || 'Hello! Ready to learn together?';
      const res = await synthesizeSpeech({
        text: sample,
        languageCode: selectedLang,
        voiceId: voice.id,
        pace: pace || 1.0,
      });
      if (res.audio_base64) playBase64(res.audio_base64, res.mime_type || 'audio/mpeg', sample);
    } catch (err) {
      pushToast(err.message || 'Could not preview voice.', 'error');
    } finally {
      setPreviewingVoiceId('');
    }
  };

  const handleCreateCustomTopic = async (prompt) => {
    setGlobalError('');
    try {
      const custom = await createCustomTopic(prompt, selectedLang || 'hi-IN');
      setTopics((prev) => [custom, ...prev]);
      setSelectedTopic(custom);
      setCustomSubtopic('');
      setSelectedSubtopic(null);
      setLevel('');
      pushToast(`Created custom topic: ${custom.title}`);
    } catch (err) {
      pushToast(err.message || 'Could not create custom topic.', 'error');
      throw err;
    }
  };

  const loadMaterialsFor = async (topicId, topicTitle, subtopicTitle, langCode) => {
    setLoadingMaterials(true);
    try {
      const res = await fetchStudyMaterials({
        topic_id: topicId,
        topic_title: topicTitle,
        subtopic_title: subtopicTitle,
        language_code: langCode,
      });
      setMaterials(res);
    } catch {
      setMaterials(null);
    } finally {
      setLoadingMaterials(false);
    }
  };

  const handleStartClass = async () => {
    const subTitle = customSubtopic.trim() || selectedSubtopic?.title;
    if (!selectedTopic || !subTitle) return;
    setIsStarting(true);
    setGlobalError('');
    stopAudio();

    const sessMeta = {
      topicId: selectedTopic.is_custom ? null : selectedTopic.id,
      topicTitle: selectedTopic.title,
      subtopicTitle: subTitle,
      level,
      languageCode: selectedLang,
      teachingStyle,
      voiceId: activeVoiceObj?.id || selectedVoice,
      avatarId: selectedAvatar || 'anime-prof-f',
      pace: pace || 1.0,
      customGoal: profile.goal || (selectedTopic.is_custom ? selectedTopic.tagline : ''),
    };

    try {
      setMaterials(null);
      loadMaterialsFor(sessMeta.topicId, sessMeta.topicTitle, sessMeta.subtopicTitle, sessMeta.languageCode);

      const data = await startTutorSession({
        topic_id: sessMeta.topicId,
        topic_title: sessMeta.topicTitle,
        subtopic_title: sessMeta.subtopicTitle,
        level: sessMeta.level,
        language_code: sessMeta.languageCode,
        teaching_style: sessMeta.teachingStyle,
        voice_id: sessMeta.voiceId,
        pace: sessMeta.pace,
        duration_minutes: null,
        custom_goal: sessMeta.customGoal,
        include_audio: true,
      });

      const lesson = data.lesson;
      const newId = `cls-${Date.now()}`;
      const initMessages = [
        {
          role: 'assistant',
          text: lesson.lesson_text,
          spokenSummary: lesson.spoken_summary,
          english: lesson.english_summary,
        },
      ];
      const initBoard = lesson.smartboard || {
        slide_title: lesson.roadmap?.[0] || subTitle,
        bullets: lesson.key_takeaways || [],
        formula_or_term: '',
        analogy: lesson.analogy || '',
      };

      setActiveHistoryId(newId);
      setSession(sessMeta);
      setRoadmap(lesson.roadmap || []);
      setEstimatedMinutes(lesson.duration_minutes || 16);
      setDurationReason(lesson.duration_reason || '');
      setAdaptiveDeltaSec(0);
      setPacingNote('');
      setCurrentNodeIndex(lesson.current_node_index || 0);
      setSmartboard(initBoard);
      setSlideMcqs(lesson.slide_mcqs || []);
      setSlideAudioDone(false);
      setClassroomState(lesson.classroom_state || 'teaching');
      setClarityCheck('');
      setClarityLabels(lesson.clarity_labels || null);
      setMicGreetingText(lesson.mic_greeting || '');
      setMessages(initMessages);
      setTakeaways(lesson.key_takeaways || []);
      setLatestExamTip('');
      setLatestScores(null);
      setResumeElapsed(0);
      setResumeDoubtSec(0);
      setActiveCaptionText(lesson.spoken_summary || lesson.lesson_text);
      setAudioProgress(0);
      setAudioCurrentTime(0);

      upsertHistory(newId, {
        session: sessMeta,
        languageName: activeLangObj?.name,
        voiceName: activeVoiceObj?.name,
        roadmap: lesson.roadmap || [],
        currentNodeIndex: 0,
        smartboard: initBoard,
        messages: initMessages,
        takeaways: lesson.key_takeaways || [],
        status: 'in_progress',
        elapsedSec: 0,
        doubtSec: 0,
      });

      setView('studio');
      resetWizardSelections();
      if (data.audio?.audio_base64) {
        playBase64(data.audio.audio_base64, data.audio.mime_type || 'audio/mpeg', lesson.spoken_summary || lesson.lesson_text);
      }
    } catch (err) {
      pushToast(err.message || 'Could not start AI class.', 'error');
    } finally {
      setIsStarting(false);
    }
  };

  const handleResumeHistory = (item) => {
    stopAudio();
    setActiveHistoryId(item.id);
    setSession(item.session);
    setRoadmap(item.roadmap || []);
    setCurrentNodeIndex(item.currentNodeIndex || 0);
    setSmartboard(item.smartboard || null);
    setMessages(item.messages || []);
    setTakeaways(item.takeaways || []);
    setLatestScores(item.latestScores || null);
    setLatestExamTip(item.latestExamTip || '');
    setClassroomState(item.status === 'completed' ? 'completed' : 'teaching');
    setClarityCheck('');
    setResumeElapsed(item.elapsedSec || 0);
    setResumeDoubtSec(item.doubtSec || 0);
    const lastAi = [...(item.messages || [])].reverse().find((m) => m.role === 'assistant');
    setActiveCaptionText(lastAi?.spokenSummary || lastAi?.text || '');
    loadMaterialsFor(item.session.topicId, item.session.topicTitle, item.session.subtopicTitle, item.session.languageCode);
    setView('studio');
  };

  const handleAsk = async (userText, meta = {}) => {
    if (!session || isSending) return;
    stopAudio();
    const historyForApi = messages.map((m) => ({ role: m.role, content: m.text }));
    const nextUserMsgs = [...messages, { role: 'user', text: userText, viaVoice: meta.viaVoice, detectedLang: meta.detectedLang }];
    setMessages(nextUserMsgs);
    setIsSending(true);

    try {
      const res = await askTutorQuestion({
        topic_title: session.topicTitle,
        subtopic_title: session.subtopicTitle,
        level: session.level,
        language_code: session.languageCode,
        teaching_style: session.teachingStyle,
        voice_id: session.voiceId,
        pace: session.pace,
        custom_goal: session.customGoal,
        roadmap,
        current_node_index: currentNodeIndex,
        history: historyForApi,
        user_text: userText,
        action: meta.action || 'auto',
        include_audio: true,
      });

      const finalMessages = [
        ...nextUserMsgs,
        {
          role: 'assistant',
          text: res.answer_text,
          spokenSummary: res.spoken_summary,
          english: res.english_summary,
        },
      ];
      setMessages(finalMessages);
      const nextIdx = res.current_node_index ?? currentNodeIndex;
      setCurrentNodeIndex(nextIdx);
      if (res.smartboard) setSmartboard(res.smartboard);
      if (res.resolved_action === 'continue') {
        setSlideMcqs(res.slide_mcqs || []);
        setSlideAudioDone(false);
      }
      const nextState = res.classroom_state || 'teaching';
      setClassroomState(nextState);
      setClarityCheck(res.clarity_check || '');
      if (res.clarity_labels) setClarityLabels(res.clarity_labels);
      setActiveCaptionText(res.spoken_summary || res.answer_text);
      setAudioProgress(0);
      setAudioCurrentTime(0);

      let nextTakeaways = takeaways;
      if (res.takeaways?.length) {
        nextTakeaways = [...takeaways];
        for (const t of res.takeaways) {
          if (!nextTakeaways.includes(t)) nextTakeaways.push(t);
        }
        setTakeaways(nextTakeaways);
      }
      if (res.exam_tip) setLatestExamTip(res.exam_tip);
      if (res.scores) setLatestScores(res.scores);
      if (typeof res.duration_delta_sec === 'number' && res.duration_delta_sec !== 0) {
        setAdaptiveDeltaSec((d) => Math.max(-240, Math.min(900, d + res.duration_delta_sec)));
      }
      if (res.pacing_note) setPacingNote(res.pacing_note);

      upsertHistory(activeHistoryId, {
        currentNodeIndex: nextIdx,
        smartboard: res.smartboard || smartboard,
        messages: finalMessages,
        takeaways: nextTakeaways,
        latestScores: res.scores || latestScores,
        latestExamTip: res.exam_tip || latestExamTip,
        status: nextState === 'completed' || (roadmap.length && nextIdx >= roadmap.length - 1) ? 'completed' : 'in_progress',
      });

      if (res.audio?.audio_base64) {
        playBase64(res.audio.audio_base64, res.audio.mime_type || 'audio/mpeg', res.spoken_summary || res.answer_text);
      }
    } catch (err) {
      pushToast(err.message || 'Could not answer your question.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handlePlayText = async (text, playPace = pace, langOverride, voiceOverride) => {
    if (!text) return;
    try {
      const res = await synthesizeSpeech({
        text,
        languageCode: langOverride || session?.languageCode || selectedLang,
        voiceId: voiceOverride || session?.voiceId || selectedVoice,
        pace: playPace || 1.0,
      });
      if (res.audio_base64) playBase64(res.audio_base64, res.mime_type || 'audio/mpeg', text);
    } catch {
      stopAudio();
    }
  };

  const handleSaveNote = (note) => {
    setNotes((prev) => {
      if (prev.some((n) => n.text === note.text)) {
        pushToast('Note is already in your Notebook.', 'info');
        return prev;
      }
      pushToast('Saved to your Study Notebook.');
      return [{ ...note, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }, ...prev];
    });
  };

  const requestDeleteNote = (note) => {
    setConfirmState({
      open: true,
      title: 'Delete saved note?',
      description: `Remove this note from "${note.subtopic || note.topic}"? This cannot be undone.`,
      confirmLabel: 'Delete Note',
      onConfirm: () => {
        setNotes((prev) => prev.filter((n) => n.id !== note.id));
        setConfirmState({ open: false });
        pushToast('Note deleted.', 'info');
      },
    });
  };

  const requestDeleteHistory = (item) => {
    setConfirmState({
      open: true,
      title: 'Remove class from history?',
      description: `Delete "${item.session?.subtopicTitle}" from Previous Classes? Your saved notebook notes will stay safe.`,
      confirmLabel: 'Remove Class',
      onConfirm: () => {
        setHistory((prev) => prev.filter((h) => h.id !== item.id));
        if (activeHistoryId === item.id) {
          setActiveHistoryId(null);
          setSession(null);
        }
        setConfirmState({ open: false });
        pushToast('Class removed from history.', 'info');
      },
    });
  };

  if (view === 'studio' && session) {
    return (
      <>
        <LiveClassroom
          key={activeHistoryId || 'live'}
          session={session}
          language={languages.find((l) => l.code === session.languageCode) || activeLangObj}
          voiceObj={
            (languages.find((l) => l.code === session.languageCode)?.voices || []).find((v) => v.id === session.voiceId) ||
            activeVoiceObj
          }
          studentName={profile.name}
          pace={session.pace}
          onChangePace={handleChangeLivePace}
          messages={messages}
          roadmap={roadmap}
          currentNodeIndex={currentNodeIndex}
          smartboard={smartboard}
          slideMcqs={slideMcqs}
          slideAudioDone={slideAudioDone}
          classroomState={classroomState}
          clarityCheck={clarityCheck}
          clarityLabels={clarityLabels}
          micGreetingText={micGreetingText}
          estimatedMinutes={estimatedMinutes}
          durationReason={durationReason}
          pacingNote={pacingNote}
          adaptiveDeltaSec={adaptiveDeltaSec}
          initialElapsed={resumeElapsed}
          initialDoubtSeconds={resumeDoubtSec}
          takeaways={takeaways}
          latestExamTip={latestExamTip}
          latestScores={latestScores}
          materials={materials}
          loadingMaterials={loadingMaterials}
          isSending={isSending}
          isPlaying={isPlaying}
          audioProgress={audioProgress}
          audioCurrentTime={audioCurrentTime}
          audioDuration={audioDuration}
          amplitude={amplitude}
          activeCaptionText={activeCaptionText}
          onTogglePlayPause={handleTogglePlayPause}
          onResumeLecture={resumeAudio}
          onReplayAudio={handleReplayAudio}
          onSeekAudio={handleSeekAudio}
          onPauseForDoubt={stopAudio}
          onAsk={handleAsk}
          onPlayText={(txt, p) => handlePlayText(txt, p)}
          onOpenXRay={(msg) => setXrayPhrase(msg)}
          onSaveNote={handleSaveNote}
          onRefreshMaterials={() =>
            loadMaterialsFor(session.topicId, session.topicTitle, session.subtopicTitle, session.languageCode)
          }
          onSessionTick={handleSessionTick}
          onGoHome={() => {
            stopAudio();
            resetWizardSelections();
            setView('wizard');
            pushToast('Class paused — click Rejoin Class anytime.', 'info');
          }}
          onLeaveClass={() => {
            stopAudio();
            resetWizardSelections();
            setView('wizard');
            pushToast('Class saved to Previous Classes.', 'info');
          }}
        />
        {xrayPhrase && (
          <PhraseXRay
            phrase={xrayPhrase}
            languageCode={xrayPhrase.languageCode || session.languageCode}
            onClose={() => setXrayPhrase(null)}
            onPlayAudio={(txt, _style, p) => handlePlayText(txt, p)}
            onSavePhrase={(ph) =>
              handleSaveNote({
                topic: session.topicTitle,
                subtopic: ph.tag || session.subtopicTitle,
                languageCode: ph.languageCode,
                voiceId: session.voiceId,
                text: ph.native,
                english: ph.english,
                spokenSummary: ph.native,
              })
            }
          />
        )}
        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const meta = VIEW_META[view] || VIEW_META.wizard;

  return (
    <div className={`saas-shell ${view === 'wizard' ? 'fit-viewport' : ''}`}>
      {mobileNavOpen && <div className="sidebar-scrim" onClick={() => setMobileNavOpen(false)} />}

      {/* Enterprise Left Sidebar */}
      <aside className={`sidebar ${mobileNavOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand-row">
          <button type="button" className="sidebar-brand" onClick={() => navigateTo('wizard')} title="विश्वगुरु Home">
            <div className="brand-mark-wrap">
              <BrandLogo size={36} />
            </div>
            <div className="sidebar-brand-text">
              <div className="brand-vishwaguru">विश्वगुरु</div>
              <div className="brand-sub-vg">Live AI Classroom</div>
            </div>
          </button>

          {/* Desktop collapse/expand toggle INSIDE sidebar */}
          <button
            type="button"
            className="icon-btn sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>

          {/* Mobile close button INSIDE sidebar drawer */}
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        <div>
          <div className="sidebar-section-label">Workspace</div>
          <nav className="sidebar-nav">
            <button
              type="button"
              className={`side-item ${view === 'wizard' ? 'active' : ''}`}
              onClick={() => navigateTo('wizard')}
              title="Setup Path"
            >
              <Compass size={17} />
              <span className="side-item-label">Setup Path</span>
            </button>

            <button
              type="button"
              className={`side-item ${session ? 'rejoin-live' : ''}`}
              onClick={() => session && navigateTo('studio')}
              disabled={!session}
              title="Rejoin Class"
            >
              <GraduationCap size={17} />
              <span className="side-item-label">Rejoin Class</span>
              {session && <span className="dot-live" />}
            </button>

            <button
              type="button"
              className={`side-item ${view === 'notebook' ? 'active' : ''}`}
              onClick={() => navigateTo('notebook')}
              title="Notebook"
            >
              <Bookmark size={17} />
              <span className="side-item-label">Notebook</span>
              {notes.length > 0 && <span className="side-badge">{notes.length}</span>}
            </button>

            <button
              type="button"
              className={`side-item ${view === 'history' ? 'active' : ''}`}
              onClick={() => navigateTo('history')}
              title="Previous Classes"
            >
              <History size={17} />
              <span className="side-item-label">Previous Classes</span>
              {history.length > 0 && <span className="side-badge">{history.length}</span>}
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-status-card">
            <div className="status-row">
              <span className="dot-live" /> <span className="sidebar-status-text">Sarvam AI Connected</span>
            </div>
            <div className="sidebar-status-sub">
              105B · GLM 5.3 · Saaras v4 · Bulbul v4
            </div>
          </div>

          <button
            type="button"
            className="profile-btn"
            title={profile.name || 'Student Profile & Settings'}
            onClick={() => {
              setMobileNavOpen(false);
              setShowSettings(true);
            }}
          >
            <div className="profile-avatar">
              {(profile.name || 'S')[0].toUpperCase()}
            </div>
            <div className="profile-meta" style={{ minWidth: 0, flex: 1 }}>
              <div className="profile-name">{profile.name || 'Student Profile'}</div>
              <div className="profile-goal">{profile.goal || 'Settings & API Key'}</div>
            </div>
            <Settings size={15} color="var(--ink-muted)" className="profile-gear" />
          </button>
        </div>
      </aside>

      {/* Right Main Workspace */}
      <div className="saas-main">
        <header className="saas-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={17} />
            </button>
            <div className="breadcrumb">
              <span>विश्वगुरु</span>
              <ChevronRight size={14} />
              <strong>{meta.label}</strong>
              {view === 'wizard' && selectedTopic && (
                <>
                  <ChevronRight size={14} />
                  <span>{selectedTopic.title}</span>
                </>
              )}
            </div>
          </div>

          <div className="topbar-right">
            <span className="sarvam-pill">
              <span className="dot-live" /> Live AI Stack
            </span>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '7px 12px' }}
              onClick={() => setShowSettings(true)}
            >
              <Settings size={14} /> Settings
            </button>
          </div>
        </header>

        <main className="saas-content">
          {globalError && <div className="error-banner" style={{ marginBottom: 12 }}>{globalError}</div>}

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '80px 0', color: 'var(--ink-muted)' }}>
              <Loader2 size={20} className="spin" /> Loading विश्वगुरु Live Classroom…
            </div>
          ) : view === 'wizard' ? (
            <LearningWizard
              key={wizardKey}
              topics={topics}
              languages={languages}
              levels={levels}
              selectedTopic={selectedTopic}
              onSelectTopic={handleSelectTopic}
              selectedSubtopic={selectedSubtopic}
              onSelectSubtopic={setSelectedSubtopic}
              customSubtopic={customSubtopic}
              onChangeCustomSubtopic={setCustomSubtopic}
              level={level}
              onSelectLevel={setLevel}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLanguage}
              teachingStyle={teachingStyle}
              onSelectStyle={setTeachingStyle}
              selectedVoice={selectedVoice}
              onSelectVoice={setSelectedVoice}
              selectedAvatar={selectedAvatar}
              onSelectAvatar={setSelectedAvatar}
              pace={pace}
              onSelectPace={setPace}
              onCreateCustomTopic={handleCreateCustomTopic}
              onPreviewVoice={handlePreviewVoice}
              previewingVoiceId={previewingVoiceId}
              onStartClass={handleStartClass}
              isStarting={isStarting}
              models={models}
              studentName={profile.name}
              stats={{
                classes: history.length,
                notes: notes.length,
                languages: languages.length || 11,
              }}
            />
          ) : view === 'history' ? (
            <PreviousClassesView
              history={history}
              onResume={handleResumeHistory}
              onDelete={requestDeleteHistory}
            />
          ) : (
            <NotebookView
              notes={notes}
              onDelete={requestDeleteNote}
              onPlayAudio={(txt, p, lang, vId) => handlePlayText(txt, p, lang, vId)}
              onOpenXRay={(p) => setXrayPhrase(p)}
              onCopy={() => pushToast('Note copied to clipboard.')}
            />
          )}
        </main>
      </div>

      {showSettings && (
        <SettingsModal
          profile={profile}
          onSaveProfile={(p) => {
            setProfile(p);
            pushToast('Profile saved.');
          }}
          languages={languages}
          onClose={() => setShowSettings(false)}
          onNotify={pushToast}
        />
      )}

      {xrayPhrase && (
        <PhraseXRay
          phrase={xrayPhrase}
          languageCode={xrayPhrase.languageCode || selectedLang || 'hi-IN'}
          onClose={() => setXrayPhrase(null)}
          onPlayAudio={(txt, _style, p) => handlePlayText(txt, p)}
          onSavePhrase={(ph) =>
            handleSaveNote({
              topic: session?.topicTitle || 'Style X-Ray',
              subtopic: ph.tag || session?.subtopicTitle || 'Saved',
              languageCode: ph.languageCode,
              voiceId: session?.voiceId || selectedVoice,
              text: ph.native,
              english: ph.english,
              spokenSummary: ph.native,
            })
          }
        />
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
