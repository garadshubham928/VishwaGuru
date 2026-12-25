import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Hand,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Play,
  Pause,
  RotateCcw,
  Captions,
  BookOpen,
  MessageSquare,
  HelpCircle,
  PhoneOff,
  Send,
  X,
  Check,
  RefreshCw,
  FileDown,
  Printer,
  Youtube,
  ExternalLink,
  Loader2,
  BookmarkPlus,
  Layers,
  Volume2,
  Lightbulb,
  SkipForward,
  Monitor,
  Home,
} from 'lucide-react';
import TeacherAvatar from './TeacherAvatar';
import BrandLogo from './BrandLogo';
import {
  transcribeAudioBlob,
  fetchQuickQuiz,
  downloadStudyPdf,
  openMultilingualPrintSheet,
  fetchMicGreeting,
} from '../api';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function LiveClassroom({
  session,
  language,
  voiceObj,
  studentName,
  pace,
  onChangePace,
  messages,
  roadmap,
  currentNodeIndex,
  smartboard,
  slideMcqs = [],
  slideAudioDone = false,
  classroomState,
  clarityCheck,
  clarityLabels,
  micGreetingText,
  estimatedMinutes = 16,
  durationReason = '',
  pacingNote = '',
  adaptiveDeltaSec = 0,
  initialElapsed = 0,
  initialDoubtSeconds = 0,
  takeaways,
  latestExamTip,
  latestScores,
  materials,
  loadingMaterials,
  isSending,
  isPlaying,
  audioProgress,
  audioCurrentTime,
  audioDuration,
  amplitude,
  activeCaptionText,
  onTogglePlayPause,
  onResumeLecture,
  onReplayAudio,
  onSeekAudio,
  onPauseForDoubt,
  onAsk,
  onPlayText,
  onOpenXRay,
  onSaveNote,
  onRefreshMaterials,
  onSessionTick,
  onGoHome,
  onLeaveClass,
}) {
  const [elapsed, setElapsed] = useState(initialElapsed);
  const [doubtSeconds, setDoubtSeconds] = useState(initialDoubtSeconds);
  const [showCaptions, setShowCaptions] = useState(true);
  const [drawer, setDrawer] = useState(''); // '' | transcript | materials | quiz
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [doubtInput, setDoubtInput] = useState('');
  const [micState, setMicState] = useState('idle'); // idle | greeting | recording | processing
  const [silenceCountdown, setSilenceCountdown] = useState(5);
  const [studentLevel, setStudentLevel] = useState(0);
  const [camOn, setCamOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedIds, setSavedIds] = useState({});

  const greetingCacheRef = useRef({});
  const greetingAudioRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  // Inline post-slide checkpoint MCQ state
  const [showSlideQuiz, setShowSlideQuiz] = useState(false);
  const [slideQuizPicks, setSlideQuizPicks] = useState({});
  const [slideQuizSubmitted, setSlideQuizSubmitted] = useState(false);

  const [quiz, setQuiz] = useState(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [exportingPdf, setExportingPdf] = useState(false);

  const videoRef = useRef(null);
  const camStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const micStreamRef = useRef(null);
  const micCtxRef = useRef(null);
  const micRafRef = useRef(null);
  const chunksRef = useRef([]);
  const spokeRef = useRef(false);
  const cancelledNoSpeechRef = useRef(false);
  const activeWordRef = useRef(null);

  const inDoubtMode =
    micState === 'greeting' ||
    micState === 'recording' ||
    micState === 'processing' ||
    doubtOpen ||
    classroomState === 'clarity_check';

  // Dynamic adaptive duration (based on topic depth + level + student understanding + doubt time!)
  const totalTargetSec = Math.max(480, Math.round((estimatedMinutes || 16) * 60) + adaptiveDeltaSec + doubtSeconds);

  // Class clock + dynamic doubt-time tracker
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed((t) => t + 1);
      if (inDoubtMode) {
        setDoubtSeconds((d) => d + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [inDoubtMode]);

  // Persist progress upward every 5 seconds for Previous Classes
  useEffect(() => {
    if (onSessionTick && elapsed % 5 === 0) {
      onSessionTick(elapsed, doubtSeconds);
    }
  }, [elapsed, doubtSeconds, onSessionTick]);

  // Reset inline MCQ state when moving to a new slide
  useEffect(() => {
    setShowSlideQuiz(false);
    setSlideQuizPicks({});
    setSlideQuizSubmitted(false);
  }, [currentNodeIndex]);

  // Escape closes side drawer or doubt bar inside Live Classroom
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (drawer) setDrawer('');
        else if (doubtOpen) setDoubtOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, doubtOpen]);

  // Automatically display checkpoint MCQs when slide narration finishes inside the 15-min lecture
  useEffect(() => {
    if (
      slideAudioDone &&
      classroomState === 'teaching' &&
      !isSending &&
      micState === 'idle' &&
      slideMcqs &&
      slideMcqs.length > 0
    ) {
      setShowSlideQuiz(true);
    }
  }, [slideAudioDone, classroomState, isSending, micState, slideMcqs]);

  // Pre-warm personalized greetings for mic, cam & hand raise!
  useEffect(() => {
    let active = true;
    ['mic', 'cam', 'hand'].forEach((ev) => {
      fetchMicGreeting(session.languageCode, session.voiceId, session.pace, ev, studentName)
        .then((res) => {
          if (active && res?.audio_base64) greetingCacheRef.current[ev] = res;
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [session.languageCode, session.voiceId, session.pace, studentName]);

  const playEventGreeting = async (eventType, onDone) => {
    try {
      let greet = greetingCacheRef.current[eventType];
      if (!greet?.audio_base64) {
        greet = await fetchMicGreeting(session.languageCode, session.voiceId, session.pace, eventType, studentName);
        greetingCacheRef.current[eventType] = greet;
      }
      if (greet?.text) setActiveGreetingText(greet.text);
      if (greet?.audio_base64) {
        const audio = new Audio(`data:${greet.mime_type || 'audio/mpeg'};base64,${greet.audio_base64}`);
        greetingAudioRef.current = audio;
        audio.onended = () => {
          greetingAudioRef.current = null;
          onDone?.();
        };
        audio.onerror = () => {
          greetingAudioRef.current = null;
          onDone?.();
        };
        await audio.play();
      } else {
        onDone?.();
      }
    } catch {
      onDone?.();
    }
  };

  const [activeGreetingText, setActiveGreetingText] = useState('');

  const cleanupMic = () => {
    clearInterval(countdownIntervalRef.current);
    cancelAnimationFrame(micRafRef.current);
    if (greetingAudioRef.current) {
      greetingAudioRef.current.pause();
      greetingAudioRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    setStudentLevel(0);
    setSilenceCountdown(5);
  };

  useEffect(() => {
    return () => {
      cleanupMic();
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const toggleWebcam = async () => {
    setErrorMsg('');
    if (camOn) {
      camStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      camStreamRef.current = null;
      setCamOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      camStreamRef.current = stream;
      setCamOn(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
      // Warm personalized greeting when student turns camera on
      if (!teacherFocusedOnStudent) {
        playEventGreeting('cam');
      }
    } catch {
      setErrorMsg('Camera permission denied or unavailable.');
    }
  };

  useEffect(() => {
    if (camOn && videoRef.current && camStreamRef.current) {
      videoRef.current.srcObject = camStreamRef.current;
    }
  }, [camOn]);

  // Hands-free recording: 5s silence -> auto-close & continue class! Spoke -> auto-send on 2.2s pause!
  const beginRecording = async () => {
    setErrorMsg('');
    spokeRef.current = false;
    cancelledNoSpeechRef.current = false;
    setSilenceCountdown(5);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      micStreamRef.current = stream;

      const preferred = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const noSpeech = cancelledNoSpeechRef.current || !spokeRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        cleanupMic();

        if (noSpeech && blob.size < 1800) {
          setMicState('idle');
          onResumeLecture();
          return;
        }
        if (cancelledNoSpeechRef.current) {
          setMicState('idle');
          onResumeLecture();
          return;
        }
        if (blob.size < 450) {
          setMicState('idle');
          onResumeLecture();
          return;
        }

        setMicState('processing');
        try {
          const stt = await transcribeAudioBlob(blob, 'unknown', 'codemix');
          const transcript = (stt.transcript || '').trim();
          if (!transcript) {
            setMicState('idle');
            onResumeLecture();
            return;
          }
          setMicState('idle');
          setDoubtOpen(false);
          await onAsk(transcript, {
            viaVoice: true,
            detectedLang: stt.language_code,
            action: 'auto',
          });
        } catch (err) {
          setErrorMsg(err.message || 'Voice transcription failed.');
          setMicState('idle');
        }
      };

      // Live student audio level + dual timer (5s no-speech auto-resume | 2.2s post-speech auto-send)
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        micCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const startedAt = performance.now();
        let silenceStart = null;
        let lastCountdown = 5;

        const monitor = () => {
          if (!micStreamRef.current) return;
          analyser.getByteFrequencyData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i];
          const avg = sum / buf.length;
          setStudentLevel(Math.min(1, avg / 68));

          const now = performance.now();
          if (avg > 13) {
            spokeRef.current = true;
            silenceStart = null;
          } else if (spokeRef.current) {
            if (!silenceStart) silenceStart = now;
            else if (now - silenceStart > 2200) {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              return;
            }
          } else {
            // Student has NOT spoken yet: 5-second countdown -> auto-continue class!
            const elapsedWait = (now - startedAt) / 1000;
            const remaining = Math.max(0, Math.ceil(5 - elapsedWait));
            if (remaining !== lastCountdown) {
              lastCountdown = remaining;
              setSilenceCountdown(remaining);
            }
            if (elapsedWait >= 5.0) {
              cancelledNoSpeechRef.current = true;
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              return;
            }
          }
          micRafRef.current = requestAnimationFrame(monitor);
        };
        micRafRef.current = requestAnimationFrame(monitor);
      } catch {
        // Fallback: 5s safety auto-stop if AudioContext unavailable
        setTimeout(() => {
          if (!spokeRef.current && mediaRecorderRef.current?.state === 'recording') {
            cancelledNoSpeechRef.current = true;
            mediaRecorderRef.current.stop();
          }
        }, 5000);
      }

      mediaRecorderRef.current = recorder;
      recorder.start();
      setMicState('recording');

      // Rock-solid visible 5 -> 4 -> 3 -> 2 -> 1 countdown; auto-continues class at 0 if student stays silent
      let secLeft = 5;
      setSilenceCountdown(5);
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = setInterval(() => {
        if (spokeRef.current) {
          clearInterval(countdownIntervalRef.current);
          return;
        }
        secLeft -= 1;
        setSilenceCountdown(Math.max(0, secLeft));
        if (secLeft <= 0) {
          clearInterval(countdownIntervalRef.current);
          cancelledNoSpeechRef.current = true;
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
        }
      }, 1000);
    } catch {
      cleanupMic();
      setErrorMsg('Microphone permission blocked — allow mic access or click Raise to type.');
      setMicState('idle');
    }
  };

  // ONE-TAP Open Mic — teacher greets student by name, listens with visible 5s countdown, auto-continues if silent!
  const handleSmartMicClick = async () => {
    setErrorMsg('');
    if (micState === 'recording' || micState === 'greeting' || micState === 'processing') {
      return;
    }
    onPauseForDoubt();
    setMicState('greeting');
    await playEventGreeting('mic', () => beginRecording());
  };

  const handleCancelMic = () => {
    cancelledNoSpeechRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupMic();
      setMicState('idle');
      onResumeLecture();
    }
  };

  const handleDoubtSubmit = async (e) => {
    e.preventDefault();
    const cleaned = doubtInput.trim();
    if (!cleaned || isSending) return;
    setDoubtInput('');
    setDoubtOpen(false);
    await onAsk(cleaned, { viaVoice: false, action: 'auto' });
  };

  const cyclePace = () => {
    const next = pace === 0.85 ? 1.0 : pace === 1.0 ? 1.15 : 0.85;
    onChangePace(next);
  };

  const captionWords = useMemo(() => (activeCaptionText || '').trim().split(/\s+/).filter(Boolean), [activeCaptionText]);
  const currentWordIndex = useMemo(() => {
    if (!captionWords.length) return -1;
    if (!isPlaying && audioProgress === 0) return captionWords.length - 1;
    return Math.min(captionWords.length - 1, Math.floor(audioProgress * captionWords.length));
  }, [captionWords, audioProgress, isPlaying]);

  useEffect(() => {
    if (isPlaying && activeWordRef.current) {
      activeWordRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [currentWordIndex, isPlaying]);

  const boardBullets = smartboard?.bullets || [];
  const revealedCount = useMemo(() => {
    if (!boardBullets.length) return 0;
    if (audioProgress >= 0.86 || (!isPlaying && audioCurrentTime === 0 && !isSending)) return boardBullets.length;
    return Math.max(1, Math.ceil((audioProgress + 0.14) * boardBullets.length));
  }, [boardBullets.length, audioProgress, isPlaying, audioCurrentTime, isSending]);

  const handleLoadQuiz = async () => {
    setLoadingQuiz(true);
    setQuizAnswers({});
    try {
      const data = await fetchQuickQuiz({
        topic_title: session.topicTitle,
        subtopic_title: session.subtopicTitle,
        level: session.level,
        language_code: session.languageCode,
        teaching_style: session.teachingStyle,
      });
      setQuiz(data);
    } catch {
      setQuiz({ questions: [] });
    } finally {
      setLoadingQuiz(false);
    }
  };

  const buildExportPayload = () => ({
    topic_title: session.topicTitle,
    subtopic_title: session.subtopicTitle,
    level: session.level,
    language_code: session.languageCode,
    roadmap,
    messages: messages.map((m) => ({ role: m.role, text: m.text, english: m.english || '' })),
    takeaways,
    youtube_videos: materials?.youtube_videos || [],
    references: materials?.references || [],
  });

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const blob = await downloadStudyPdf(buildExportPayload());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vishwaguru-${session.subtopicTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenPrintSheet = async () => {
    const win = window.open('', '_blank');
    try {
      const htmlStr = await openMultilingualPrintSheet(buildExportPayload());
      if (win) {
        win.document.open();
        win.document.write(htmlStr);
        win.document.close();
      }
    } catch {
      if (win) win.close();
    }
  };

  const teacherFocusedOnStudent = micState === 'greeting' || micState === 'recording' || micState === 'processing';
  const teacherEffectivelySpeaking = isPlaying || micState === 'greeting';
  const activeGreetingDisplay = activeGreetingText || greetingCacheRef.current?.mic?.text || micGreetingText || 'Haan bolo, koi doubt hai kya?';
  const displayStudentName = studentName || 'You';
  const slideQuizScore = slideMcqs.reduce((acc, q, idx) => acc + (slideQuizPicks[idx] === q.correct_index ? 1 : 0), 0);
  const allSlideQuizAnswered = slideMcqs.length > 0 && slideMcqs.every((_, idx) => slideQuizPicks[idx] !== undefined);
  const timePct = Math.min(100, (elapsed / totalTargetSec) * 100);
  const canNextSlide = !isSending && !teacherFocusedOnStudent && currentNodeIndex < roadmap.length - 1;

  return (
    <div className="teams-root">
      {/* Microsoft Teams-Style Top Control Header */}
      <header className="teams-topbar">
        <div className="teams-topbar-left">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginRight: 2 }}>
            <BrandLogo size={28} />
            <span className="brand-vishwaguru-dark">विश्वगुरु</span>
          </div>
          <div className="teams-meeting-divider" />
          <button
            type="button"
            className="teams-mini-btn"
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => {
              cleanupMic();
              onSessionTick?.(elapsed, doubtSeconds);
              onGoHome?.();
            }}
            title="Go back to Home without dropping this class (use Rejoin Class anytime!)"
          >
            <Home size={14} /> Home
          </button>
          <span className="live-pill">
            <span className="live-dot" /> REC
          </span>
          <span
            className="teams-timer"
            title={durationReason ? `Adaptive estimate: ${durationReason}${pacingNote ? ` • ${pacingNote}` : ''}` : 'Adaptive class timer'}
          >
            {formatClock(elapsed)} / ~{formatClock(totalTargetSec)}
          </span>
          {doubtSeconds > 0 && (
            <span className="teams-doubt-badge">+{formatClock(doubtSeconds)} doubt</span>
          )}
          {pacingNote && (
            <span className="teams-doubt-badge" style={{ background: 'rgba(16,185,129,0.18)', borderColor: 'rgba(52,211,153,0.45)', color: '#a7f3d0' }}>
              {pacingNote}
            </span>
          )}
          <div className="teams-meeting-divider" />
          <div style={{ minWidth: 0 }}>
            <div className="cls-title">
              {session.subtopicTitle} · <span style={{ color: '#a5b4fc' }}>{session.topicTitle}</span>
            </div>
          </div>
        </div>

        {/* Teams Top-Right Action Strip */}
        <div className="teams-toolbar">
          <button
            type="button"
            className={`teams-tool-btn ${drawer === 'transcript' ? 'active' : ''}`}
            onClick={() => setDrawer((d) => (d === 'transcript' ? '' : 'transcript'))}
          >
            <MessageSquare size={15} />
            <span>Notes</span>
          </button>
          <button
            type="button"
            className={`teams-tool-btn ${drawer === 'materials' ? 'active' : ''}`}
            onClick={() => setDrawer((d) => (d === 'materials' ? '' : 'materials'))}
          >
            <BookOpen size={15} />
            <span>Materials</span>
          </button>
          <button
            type="button"
            className={`teams-tool-btn ${drawer === 'quiz' ? 'active' : ''}`}
            onClick={() => {
              const next = drawer === 'quiz' ? '' : 'quiz';
              setDrawer(next);
              if (next === 'quiz' && !quiz && !loadingQuiz) handleLoadQuiz();
            }}
          >
            <HelpCircle size={15} />
            <span>Quiz</span>
          </button>
          <button
            type="button"
            className={`teams-tool-btn ${doubtOpen ? 'active' : ''}`}
            onClick={() => {
              const next = !doubtOpen;
              setDoubtOpen(next);
              if (next) {
                onPauseForDoubt();
                playEventGreeting('hand');
              }
            }}
          >
            <Hand size={15} />
            <span>Raise</span>
          </button>

          <div className="teams-meeting-divider" />

          <button type="button" className={`teams-tool-btn ${camOn ? 'active' : ''}`} onClick={toggleWebcam}>
            {camOn ? <Video size={15} /> : <VideoOff size={15} />}
            <span>Cam</span>
          </button>
          <button
            type="button"
            className={`teams-tool-btn ${teacherFocusedOnStudent ? 'mic-live' : 'mic-cta'}`}
            onClick={handleSmartMicClick}
            disabled={isSending}
            title="One-tap hands-free mic (auto-resumes lecture after 5s silence)"
          >
            {micState === 'processing' ? <Loader2 size={15} className="spin" /> : <Mic size={15} />}
            <span>
              {micState === 'recording'
                ? `${silenceCountdown}s`
                : micState === 'greeting'
                  ? 'Greeting'
                  : micState === 'processing'
                    ? 'Sending'
                    : 'Open Mic'}
            </span>
          </button>
          <button
            type="button"
            className="teams-leave-btn"
            onClick={() => {
              cleanupMic();
              onSessionTick?.(elapsed, doubtSeconds);
              onLeaveClass();
            }}
          >
            <PhoneOff size={14} /> Leave
          </button>
        </div>
      </header>

      <div className="class-progress-thin">
        <div className="class-progress-thin-fill" style={{ width: `${timePct}%` }} />
      </div>

      {/* Main Microsoft Teams Meeting Stage */}
      <main className="teams-stage">
        {/* Shared Screen / Smartboard */}
        <section className="teams-shared-screen">
          <div className="teams-shared-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Monitor size={13} color="#a5b4fc" />
              Shared Screen · {voiceObj?.name || 'Professor'} · Slide {currentNodeIndex + 1}/{Math.max(1, roadmap.length)}
            </span>
            <div className="board-roadmap-dots">
              {roadmap.map((_, i) => (
                <span
                  key={i}
                  className={`board-dot ${i < currentNodeIndex ? 'done' : i === currentNodeIndex ? 'active' : ''}`}
                  style={{ width: 16 }}
                />
              ))}
            </div>
          </div>

          <div className="smartboard teams-board">
            {(doubtOpen || teacherFocusedOnStudent) && (
              <div className="board-paused-overlay">
                {micState === 'recording'
                  ? spokeRef.current
                    ? '🎙 Hearing your doubt…'
                    : `🎙 Listening… (${silenceCountdown}s)`
                  : '✋ Class paused for you'}
              </div>
            )}

            <div>
              <h1 className="board-heading">
                {smartboard?.slide_title || roadmap[currentNodeIndex] || session.subtopicTitle}
              </h1>

              <div className="board-bullets">
                {boardBullets.length > 0 ? (
                  boardBullets.map((b, i) => (
                    <div key={i} className={`board-bullet ${i < revealedCount ? 'revealed' : ''}`}>
                      <span className="bullet-marker">{i + 1}</span>
                      <span>{b}</span>
                    </div>
                  ))
                ) : (
                  <div className="board-bullet revealed">
                    <span className="bullet-marker">1</span>
                    <span>Watch the board and click Open Mic anytime — one tap, hands-free!</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              {smartboard?.formula_or_term && (
                <div className="board-formula" style={{ padding: '8px 12px', fontSize: 13.5, marginBottom: 8 }}>
                  ✦ Key Concept: {smartboard.formula_or_term}
                </div>
              )}

              {(smartboard?.diagram?.steps?.length > 1 || smartboard?.written_example?.lines?.length > 0) && (
                <div className="board-visual-row">
                  {smartboard?.diagram?.steps?.length > 1 && (
                    <div className="board-diagram-card">
                      <div className="board-mini-title">📐 {smartboard.diagram.caption || 'Visual Flow Diagram'}</div>
                      <div className="diag-flow">
                        {smartboard.diagram.steps.map((step, idx) => (
                          <span key={idx} className="diag-step-wrap">
                            <span className="diag-node">{step}</span>
                            {idx < smartboard.diagram.steps.length - 1 && <span className="diag-arrow">→</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {smartboard?.written_example?.lines?.length > 0 && (
                    <div className="written-example-card">
                      <div className="written-example-title">✍ {smartboard.written_example.title || 'Worked Example'}</div>
                      {smartboard.written_example.lines.map((line, idx) => (
                        <div key={idx} className="written-example-line">{line}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {smartboard?.analogy && (
                <div className="board-analogy" style={{ padding: '9px 12px', fontSize: 12.5, marginTop: 8 }}>
                  <Lightbulb size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                  <b>Real-World Analogy:</b> {smartboard.analogy}
                </div>
              )}

              {/* Post-Slide Checkpoint MCQs -> Instant Result -> Continue to Next Slide */}
              {showSlideQuiz && slideMcqs.length > 0 && (
                <div className="slide-mcq-overlay">
                  <div className="slide-mcq-head">
                    <strong style={{ color: '#e0e7ff', fontSize: 13 }}>
                      🎯 Quick Checkpoint Quiz (Slide {currentNodeIndex + 1})
                    </strong>
                    {slideQuizSubmitted ? (
                      <span className="tag" style={{ background: 'rgba(16,185,129,0.22)', color: '#6ee7b7' }}>
                        Score: {slideQuizScore}/{slideMcqs.length} {slideQuizScore === slideMcqs.length ? '🎉' : '👍'}
                      </span>
                    ) : (
                      <button type="button" className="teams-mini-btn" onClick={() => setShowSlideQuiz(false)}>Skip</button>
                    )}
                  </div>

                  <div className="slide-mcq-grid">
                    {slideMcqs.map((q, qi) => {
                      const pick = slideQuizPicks[qi];
                      return (
                        <div key={qi} className="slide-mcq-item">
                          <div className="slide-mcq-q">{qi + 1}. {q.question}</div>
                          {q.options.map((opt, oi) => {
                            let cls = 'slide-mcq-opt';
                            if (slideQuizSubmitted) {
                              if (oi === q.correct_index) cls += ' correct';
                              else if (oi === pick) cls += ' wrong';
                            } else if (oi === pick) {
                              cls += ' selected';
                            }
                            return (
                              <button
                                key={oi}
                                type="button"
                                className={cls}
                                disabled={slideQuizSubmitted}
                                onClick={() => setSlideQuizPicks((prev) => ({ ...prev, [qi]: oi }))}
                              >
                                {opt}
                              </button>
                            );
                          })}
                          {slideQuizSubmitted && q.explanation && (
                            <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 4 }}>💡 {q.explanation}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                    {!slideQuizSubmitted ? (
                      <button
                        type="button"
                        className="cls-btn-green"
                        disabled={!allSlideQuizAnswered}
                        style={{ opacity: allSlideQuizAnswered ? 1 : 0.5 }}
                        onClick={() => setSlideQuizSubmitted(true)}
                      >
                        <Check size={14} strokeWidth={3} /> Submit &amp; See Result
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="cls-btn-green"
                        onClick={() => {
                          setShowSlideQuiz(false);
                          onAsk('Continue to the next slide please.', { viaVoice: false, action: 'continue' });
                        }}
                      >
                        <SkipForward size={14} /> Continue to Next Slide →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Teams Right Video Gallery Rail (Anime Professor + Student PiP) */}
        <aside className="teams-participants">
          <div className={`teams-tile ${teacherEffectivelySpeaking ? 'active-speaker' : ''} ${micState === 'recording' ? 'listening-ring' : ''}`}>
            <TeacherAvatar
              avatarId={session.avatarId || 'anime-prof-f'}
              gender={voiceObj?.gender || 'Female'}
              topicTitle={session.topicTitle}
              speaking={teacherEffectivelySpeaking}
              listening={micState === 'recording'}
              amplitude={micState === 'greeting' ? 0.6 : amplitude}
              state={classroomState}
            />
            <div className="tile-nameplate">
              <span>{voiceObj?.name || 'Professor'} (Host · {language?.name})</span>
              <div className="mini-bars">
                {[0.5, 1, 0.72, 0.9].map((mult, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: teacherEffectivelySpeaking
                        ? `${Math.max(4, Math.min(13, (micState === 'greeting' ? 0.55 : amplitude) * 24 * mult + 3))}px`
                        : '3px',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className={`teams-tile student ${micState === 'recording' ? 'student-speaker' : ''}`}>
            {camOn ? (
              <video ref={videoRef} autoPlay playsInline muted className="student-video" />
            ) : (
              <div className="student-fallback">
                <div className="student-circle">{displayStudentName[0].toUpperCase()}</div>
                <span>
                  {micState === 'recording'
                    ? spokeRef.current
                      ? 'Speaking…'
                      : `Speak now (${silenceCountdown}s)`
                    : displayStudentName}
                </span>
              </div>
            )}
            <div className="tile-nameplate">
              <span>{displayStudentName}</span>
              {micState === 'recording' ? (
                <Mic size={13} color="#34d399" />
              ) : (
                <MicOff size={13} color="rgba(255,255,255,0.45)" />
              )}
            </div>
          </div>
        </aside>
      </main>

      {/* Live Captions + Hands-Free Listening + Clarity Check */}
      <section className="captions-zone" style={{ paddingBottom: 10 }}>
        {errorMsg && (
          <div className="error-banner" style={{ margin: 0, padding: '7px 12px', fontSize: 12.5 }}>{errorMsg}</div>
        )}

        {teacherFocusedOnStudent && (
          <div className="listening-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {micState === 'recording' && !spokeRef.current ? (
                <div className="countdown-ring" aria-label={`${silenceCountdown} seconds remaining`}>
                  {silenceCountdown}
                </div>
              ) : (
                <div className="mic-meter">
                  {[0.5, 0.9, 1.0, 0.8, 0.6].map((m, i) => (
                    <span
                      key={i}
                      style={{
                        height: micState === 'recording'
                          ? `${Math.max(5, Math.min(18, studentLevel * 24 * m + 4))}px`
                          : '6px',
                        background: micState === 'greeting' ? '#fbbf24' : '#34d399',
                      }}
                    />
                  ))}
                </div>
              )}
              <div className="clarity-prompt" style={{ color: '#ecfdf5' }}>
                {micState === 'greeting'
                  ? `${voiceObj?.name || 'Teacher'}: “${activeGreetingDisplay}”`
                  : micState === 'recording'
                    ? spokeRef.current
                      ? 'Listening… pause briefly and I will answer automatically!'
                      : `Speak now, ${displayStudentName}! Auto-continuing class in ${silenceCountdown}s if silent…`
                    : 'Understanding your question with Sarvam Saaras v4…'}
              </div>
            </div>
            <button type="button" className="dock-btn" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleCancelMic}>
              Resume Class
            </button>
          </div>
        )}

        {showCaptions && !teacherFocusedOnStudent && (
          <div className="teams-caption-bar">
            <div className="caption-text" style={{ maxHeight: 58 }}>
              {isSending ? (
                <span style={{ color: '#fcd34d' }}>
                  <Loader2 size={14} className="spin" style={{ verticalAlign: -2, marginRight: 6 }} />
                  Preparing response…
                </span>
              ) : captionWords.length > 0 ? (
                captionWords.map((w, i) => (
                  <span
                    key={i}
                    ref={i === currentWordIndex ? activeWordRef : null}
                    className={`cap-word ${i === currentWordIndex ? 'current' : i < currentWordIndex ? 'spoken' : ''}`}
                  >
                    {w}{' '}
                  </span>
                ))
              ) : (
                <span>Live captions appear here as your anime teacher speaks.</span>
              )}
            </div>

            <div className="teams-media-row">
              <button type="button" className="teams-mini-btn" onClick={onTogglePlayPause} title="Play/Pause">
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <button type="button" className="teams-mini-btn" onClick={onReplayAudio} title="Replay">
                <RotateCcw size={13} />
              </button>
              <div
                className="scrubber-track"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  onSeekAudio(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
                }}
              >
                <div className="scrubber-fill" style={{ width: `${Math.min(100, audioProgress * 100)}%` }} />
              </div>
              <span className="scrubber-time">
                {formatClock(audioCurrentTime)} / {formatClock(audioDuration)}
              </span>
              <button type="button" className="teams-mini-btn" onClick={cyclePace}>{pace}×</button>
              <button type="button" className={`teams-mini-btn ${showCaptions ? 'active' : ''}`} onClick={() => setShowCaptions((c) => !c)}>
                <Captions size={13} />
              </button>
              {slideMcqs.length > 0 && !showSlideQuiz && (
                <button
                  type="button"
                  className="teams-mini-btn"
                  onClick={() => setShowSlideQuiz(true)}
                >
                  <HelpCircle size={13} /> Slide Quiz
                </button>
              )}
              {canNextSlide && (
                <button
                  type="button"
                  className="teams-mini-btn next"
                  onClick={() => onAsk('Continue to the next slide please.', { viaVoice: false, action: 'continue' })}
                >
                  <SkipForward size={13} /> Next Slide
                </button>
              )}
            </div>
          </div>
        )}

        {classroomState === 'clarity_check' && !isSending && !doubtOpen && !teacherFocusedOnStudent && (
          <div className="clarity-banner">
            <div className="clarity-prompt">
              💬 {clarityCheck || 'Ab clear hai? Samajh mein aaya ya nahi?'}
            </div>
            <div className="clarity-actions">
              <button
                type="button"
                className="cls-btn-green"
                onClick={() =>
                  onAsk(clarityLabels?.clear || 'Yes, clear! Continue class.', {
                    viaVoice: false,
                    action: 'continue',
                  })
                }
              >
                <Check size={14} strokeWidth={3} /> {clarityLabels?.clear || 'Yes, clear! Continue'}
              </button>
              <button
                type="button"
                className="cls-btn-amber"
                onClick={() =>
                  onAsk(clarityLabels?.repeat || 'Not clear yet, explain again simply.', {
                    viaVoice: false,
                    action: 'reexplain',
                  })
                }
              >
                <RefreshCw size={13} /> {clarityLabels?.repeat || 'Explain again'}
              </button>
              <button type="button" className="dock-btn" style={{ padding: '7px 11px', fontSize: 12 }} onClick={handleSmartMicClick}>
                <Mic size={13} /> Another Doubt
              </button>
            </div>
          </div>
        )}

        {doubtOpen && !teacherFocusedOnStudent && (
          <form className="doubt-bar" onSubmit={handleDoubtSubmit}>
            <Hand size={16} color="#a5b4fc" />
            <input
              type="text"
              className="doubt-input"
              autoFocus
              placeholder={`Type your doubt in ${language?.name} / Hinglish…`}
              value={doubtInput}
              onChange={(e) => setDoubtInput(e.target.value)}
              disabled={isSending}
            />
            <button type="submit" className="btn-primary" style={{ padding: '7px 14px' }} disabled={!doubtInput.trim() || isSending}>
              <Send size={14} /> Ask
            </button>
            <button type="button" className="dock-btn" style={{ padding: '6px 10px' }} onClick={() => setDoubtOpen(false)}>
              <X size={14} />
            </button>
          </form>
        )}
      </section>

      {/* Slide-over Teams Side Drawer */}
      {drawer && (
        <aside className="cls-drawer" style={{ top: 54, bottom: 0 }}>
          <div className="cls-drawer-head">
            <strong style={{ fontSize: 15 }}>
              {drawer === 'transcript' ? 'Class Notes & Rubric' : drawer === 'materials' ? 'PDFs & Popular YouTube' : 'Quick Mastery Quiz'}
            </strong>
            <button type="button" className="icon-btn" onClick={() => setDrawer('')} aria-label="Close drawer">
              <X size={16} />
            </button>
          </div>

          <div className="cls-drawer-body">
            {drawer === 'transcript' && (
              <>
                {latestScores && (
                  <div className="hud-card" style={{ padding: 12 }}>
                    <div className="hud-title" style={{ marginBottom: 8 }}>
                      <span>Mastery Rubric</span>
                      <span style={{ color: 'var(--saffron)' }}>{latestScores.scorer}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 14, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Understanding: <b style={{ color: 'var(--teal)' }}>{latestScores.understanding}%</b></span>
                      <span>Depth: <b style={{ color: 'var(--indigo)' }}>{latestScores.depth}%</b></span>
                    </div>
                    {latestExamTip && <p className="coach-tip" style={{ marginTop: 6 }}>💡 {latestExamTip}</p>}
                  </div>
                )}

                {messages.map((m, i) => (
                  <div key={i} className="phrase-card" style={{ background: m.role === 'user' ? 'var(--teal-soft)' : 'var(--surface-soft)' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', color: m.role === 'user' ? 'var(--teal)' : 'var(--saffron)' }}>
                      {m.role === 'user' ? displayStudentName : voiceObj?.name || 'Professor'}
                    </div>
                    <div className="lesson-text" style={{ fontSize: 13 }}>{m.text}</div>
                    {m.role === 'assistant' && (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="btn-ghost" onClick={() => onPlayText(m.spokenSummary || m.text, pace)}>
                          <Volume2 size={12} /> Listen
                        </button>
                        <button type="button" className="btn-ghost" onClick={() => onOpenXRay({ native: m.text, english: m.english || m.text })}>
                          <Layers size={12} /> Style
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            onSaveNote({
                              topic: session.topicTitle,
                              subtopic: session.subtopicTitle,
                              languageCode: session.languageCode,
                              voiceId: session.voiceId,
                              text: m.text,
                              english: m.english || '',
                              spokenSummary: m.spokenSummary || m.text,
                            });
                            setSavedIds((prev) => ({ ...prev, [i]: true }));
                          }}
                        >
                          {savedIds[i] ? <Check size={12} /> : <BookmarkPlus size={12} />}
                          {savedIds[i] ? 'Saved' : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}

            {drawer === 'materials' && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button type="button" className="btn-primary" onClick={handleDownloadPdf} disabled={exportingPdf}>
                    {exportingPdf ? <Loader2 size={14} className="spin" /> : <FileDown size={15} />}
                    Download Revision PDF (.pdf)
                  </button>
                  <button type="button" className="btn-secondary" onClick={handleOpenPrintSheet}>
                    <Printer size={14} /> Print {language?.name} Script PDF
                  </button>
                </div>

                <div className="hud-title" style={{ marginTop: 8, marginBottom: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Youtube size={14} color="#e85d04" /> Popular YouTube Lectures
                  </span>
                  <button type="button" className="btn-ghost" style={{ padding: 2 }} onClick={onRefreshMaterials}>
                    <RefreshCw size={12} />
                  </button>
                </div>

                {loadingMaterials ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    <Loader2 size={14} className="spin" /> Finding live videos…
                  </div>
                ) : (
                  <div className="yt-list">
                    {(materials?.youtube_videos || []).map((v) => (
                      <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="yt-card">
                        <img src={v.thumbnail} alt="" className="yt-thumb" loading="lazy" />
                        <div className="yt-meta">
                          <div className="yt-title">{v.title}</div>
                          <div className="yt-sub">{v.channel} · {v.duration}</div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}

                <div className="hud-title" style={{ marginTop: 8, marginBottom: 4 }}>Official PDFs &amp; Reading</div>
                {(materials?.references || []).map((r, i) => (
                  <a key={i} href={r.url} target="_blank" rel="noreferrer" className="ref-link">
                    <div>
                      <div style={{ fontWeight: 700 }}>{r.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-faint)' }}>{r.source} · {r.type}</div>
                    </div>
                    <ExternalLink size={13} color="#0f766e" style={{ flexShrink: 0 }} />
                  </a>
                ))}
              </>
            )}

            {drawer === 'quiz' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleLoadQuiz} disabled={loadingQuiz}>
                    <RefreshCw size={12} /> New Questions
                  </button>
                </div>
                {loadingQuiz ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink-muted)' }}>
                    <Loader2 size={15} className="spin" /> Crafting 3 MCQs…
                  </div>
                ) : (
                  (quiz?.questions || []).map((q, qi) => {
                    const picked = quizAnswers[qi];
                    return (
                      <div key={qi} className="quiz-card">
                        <div className="quiz-q">{qi + 1}. {q.question}</div>
                        {q.options.map((opt, oi) => {
                          let cls = 'quiz-opt';
                          if (picked !== undefined) {
                            if (oi === q.correct_index) cls += ' correct';
                            else if (oi === picked) cls += ' wrong';
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              className={cls}
                              disabled={picked !== undefined}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [qi]: oi }))}
                            >
                              {opt}
                            </button>
                          );
                        })}
                        {picked !== undefined && q.explanation && (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
                            <b>Why:</b> {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
