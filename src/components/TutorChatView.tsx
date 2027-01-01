import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Bug,
  GraduationCap,
  Mic,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
  Settings2,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TUTOR_TRACKS, type TutorStep } from '../data/courses/tutor-lessons.ts';
import {
  createInitialLiveCallState,
  liveCallReducer,
} from '../lib/live-call-machine.ts';
import {
  isSpeechRecognitionSupported,
  scoreSpokenAttempt,
  startSpeechCapture,
  teardownSpeechCapture,
} from '../lib/speech-recognition.ts';
import {
  getPreferredVoiceURI,
  getRankedVoices,
  isSpeechSupported,
  setPreferredVoiceURI,
  speakSegments,
  stopSpeaking,
  type SpeechSegment,
} from '../lib/speech.ts';
import { DIALECT_INFO, type LanguageCode } from '../lib/types.ts';

interface ChatMessage {
  id: string;
  role: 'teacher' | 'user';
  text: string;
  segments?: SpeechSegment[];
  correction?: {
    accuracy: number;
    expected: string;
    subline?: string;
    whyFix: string;
  };
}

interface TutorChatViewProps {
  initialLang: LanguageCode;
  speechRate: number;
}

function formatCallTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TutorChatView({ initialLang, speechRate }: TutorChatViewProps) {
  const [machine, dispatch] = useReducer(liveCallReducer, initialLang, createInitialLiveCallState);
  const [callSeconds, setCallSeconds] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [liveHeard, setLiveHeard] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [selectedEnVoice, setSelectedEnVoice] = useState(() => getPreferredVoiceURI('en'));
  const [selectedTargetVoice, setSelectedTargetVoice] = useState(() => getPreferredVoiceURI(initialLang));
  const [availableEnVoices, setAvailableEnVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [availableTargetVoices, setAvailableTargetVoices] = useState<SpeechSynthesisVoice[]>([]);

  const isMountedRef = useRef(true);
  const machineRef = useRef(machine);
  const voiceEnabledRef = useRef(true);
  const autoListenRef = useRef(false);
  const stopMicRef = useRef<(() => void) | null>(null);
  const autoListenTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const stepIdxRef = useRef(0);

  const lang = machine.activeLang;
  const track = TUTOR_TRACKS[lang];
  const currentStep: TutorStep | undefined = track.steps[stepIdx];
  const recOk = useMemo(() => isSpeechRecognitionSupported(), []);
  const ttsOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    machineRef.current = machine;
  }, [machine]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  useEffect(() => {
    stepIdxRef.current = stepIdx;
  }, [stepIdx]);

  useEffect(() => {
    const loadVoices = () => {
      if (!isMountedRef.current) return;
      setAvailableEnVoices(getRankedVoices('en'));
      setAvailableTargetVoices(getRankedVoices(lang));
    };
    loadVoices();
    const timer = window.setTimeout(loadVoices, 600);
    return () => window.clearTimeout(timer);
  }, [lang, showVoiceSettings]);

  useEffect(() => {
    setSelectedTargetVoice(getPreferredVoiceURI(lang));
  }, [lang]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveHeard]);

  useEffect(() => {
    if (!machine.callActive) return;
    const id = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [machine.callActive]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (autoListenTimerRef.current !== null) {
        window.clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }
      stopMicRef.current = null;
      teardownSpeechCapture();
      stopSpeaking();
    };
  }, []);

  function clearPendingAutoListen() {
    if (autoListenTimerRef.current !== null) {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  }

  function cleanupAudioAndMic() {
    clearPendingAutoListen();
    stopMicRef.current = null;
    teardownSpeechCapture();
    stopSpeaking();
  }

  function openMicForTurn(fromUserGesture: boolean) {
    if (!isMountedRef.current || !machineRef.current.callActive) return;
    if (!recOk) {
      dispatch({
        type: 'MIC_ERROR',
        sessionSeq: machineRef.current.sessionSeq,
        error: 'Speech recognition is not supported in this browser. Type your reply below.',
        endReason: 'unsupported',
      });
      return;
    }

    cleanupAudioAndMic();
    setLiveHeard('');

    const nextSeq = machineRef.current.sessionSeq + 1;
    const activeLang = machineRef.current.activeLang;
    dispatch({ type: 'BEGIN_LISTEN', sessionSeq: nextSeq });

    const stop = startSpeechCapture({
      lang: activeLang,
      fromUserGesture,
      onStart: () => {
        if (!isMountedRef.current || machineRef.current.sessionSeq !== nextSeq) return;
      },
      onAudioStart: () => {
        if (!isMountedRef.current) return;
        dispatch({ type: 'AUDIO_STARTED', sessionSeq: nextSeq });
      },
      onSpeechStart: () => {
        if (!isMountedRef.current) return;
        dispatch({ type: 'SPEECH_STARTED', sessionSeq: nextSeq });
      },
      onInterim: (t) => {
        if (!isMountedRef.current || machineRef.current.sessionSeq !== nextSeq) return;
        setLiveHeard(t);
        setInputText(t);
      },
      onFinal: (t) => {
        if (!isMountedRef.current || machineRef.current.sessionSeq !== nextSeq) return;
        stopMicRef.current = null;
        setLiveHeard('');
        handleUserSubmit(t, 'voice', nextSeq);
      },
      onError: (msg, endReason) => {
        if (!isMountedRef.current) return;
        stopMicRef.current = null;
        setLiveHeard('');
        dispatch({
          type: 'MIC_ERROR',
          sessionSeq: nextSeq,
          error: msg,
          endReason,
        });
      },
      onEnd: (endReason) => {
        if (!isMountedRef.current) return;
        stopMicRef.current = null;
        setLiveHeard('');
        dispatch({
          type: 'MIC_ENDED',
          sessionSeq: nextSeq,
          endReason,
        });
      },
    });

    if (stop && machineRef.current.sessionSeq <= nextSeq) {
      stopMicRef.current = stop;
    }
  }

  function speakAndMaybeListen(segments: SpeechSegment[], listenAfter: boolean, targetTurnId?: number) {
    cleanupAudioAndMic();
    setLiveHeard('');

    const ttsSeq = machineRef.current.sessionSeq + 1;
    dispatch({ type: 'BEGIN_TTS', turnId: targetTurnId });

    if (!voiceEnabledRef.current || !ttsOk) {
      dispatch({ type: 'TTS_COMPLETE', sessionSeq: ttsSeq });
      if (listenAfter && machineRef.current.callActive && autoListenRef.current && recOk) {
        autoListenTimerRef.current = window.setTimeout(() => openMicForTurn(false), 450);
      }
      return;
    }

    speakSegments(segments, () => {
      if (!isMountedRef.current || machineRef.current.sessionSeq !== ttsSeq) return;
      dispatch({ type: 'TTS_COMPLETE', sessionSeq: ttsSeq });
      if (listenAfter && machineRef.current.callActive && autoListenRef.current && recOk) {
        // Cooldown gives iOS Safari AVAudioSession time to release TTS output before opening mic.
        autoListenTimerRef.current = window.setTimeout(() => openMicForTurn(false), 550);
      }
    });
  }

  function handleStartCall(selectedLang: LanguageCode = lang) {
    cleanupAudioAndMic();
    const targetTrack = TUTOR_TRACKS[selectedLang];
    const first = targetTrack.steps[0];

    setStepIdx(0);
    stepIdxRef.current = 0;
    setCallSeconds(0);
    setLiveHeard('');
    setInputText('');

    const introSegments: SpeechSegment[] = [
      { text: first.teacherExplain, lang: 'en', rate: 0.96 },
      { text: first.promptAsk, lang: 'en', rate: 0.96 },
    ];

    setMessages([
      {
        id: `intro-${Date.now()}`,
        role: 'teacher',
        text: `${first.teacherExplain}\n\n${first.promptAsk}`,
        segments: introSegments,
      },
    ]);

    dispatch({ type: 'START_CALL', lang: selectedLang });
    const ttsSeq = machineRef.current.sessionSeq + 1;

    if (!voiceEnabledRef.current || !ttsOk) {
      dispatch({ type: 'TTS_COMPLETE', sessionSeq: ttsSeq });
      if (autoListenRef.current && recOk) {
        autoListenTimerRef.current = window.setTimeout(() => openMicForTurn(false), 450);
      }
      return;
    }

    speakSegments(introSegments, () => {
      if (!isMountedRef.current || machineRef.current.sessionSeq !== ttsSeq) return;
      dispatch({ type: 'TTS_COMPLETE', sessionSeq: ttsSeq });
      if (autoListenRef.current && recOk) {
        autoListenTimerRef.current = window.setTimeout(() => openMicForTurn(false), 550);
      }
    });
  }

  function handleEndCall() {
    cleanupAudioAndMic();
    setLiveHeard('');
    dispatch({ type: 'END_CALL' });
  }

  function handleUserSubmit(rawText: string, source: 'voice' | 'text', expectedSessionSeq?: number) {
    const cleaned = rawText.trim();
    const activeLang = machineRef.current.activeLang;
    const activeTrack = TUTOR_TRACKS[activeLang];
    const activeIdx = stepIdxRef.current;
    const step = activeTrack.steps[activeIdx];
    if (!cleaned || !step) return;

    // Deterministic cleanup on BOTH voice and text submissions (fixes iOS alternating wedge).
    cleanupAudioAndMic();
    setLiveHeard('');
    setInputText('');

    dispatch({
      type: 'SUBMIT_INPUT',
      source,
      sessionSeq: expectedSessionSeq,
      advanceTurn: true,
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
      },
    ]);

    const scored = scoreSpokenAttempt(step.expectedTarget, cleaned, activeLang);
    const nextIdx = activeIdx + 1;
    const nextStep = activeTrack.steps[nextIdx];

    if (scored.accuracy >= 80) {
      const segments: SpeechSegment[] = [
        { text: step.praiseReply, lang: 'en', rate: 0.97 },
        { text: step.expectedTarget, lang: activeLang, rate: speechRate },
      ];
      if (nextStep) {
        segments.push({
          text: `${nextStep.teacherExplain} ${nextStep.promptAsk}`,
          lang: 'en',
          rate: 0.96,
        });
      } else {
        segments.push({
          text: `You finished every step of your live ${DIALECT_INFO[activeLang].label} call! Great work.`,
          lang: 'en',
          rate: 0.96,
        });
      }

      const displayText = nextStep
        ? `${step.praiseReply}\n\n${nextStep.teacherExplain}\n\n${nextStep.promptAsk}`
        : `${step.praiseReply} You completed every step in this live ${DIALECT_INFO[activeLang].label} call!`;

      setMessages((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          role: 'teacher',
          text: displayText,
          segments,
          correction: {
            accuracy: scored.accuracy,
            expected: step.expectedTarget,
            subline: step.expectedSubline,
            whyFix: 'Spot on! Listen to the native model to mirror the exact rhythm.',
          },
        },
      ]);

      if (nextStep) {
        setStepIdx(nextIdx);
        stepIdxRef.current = nextIdx;
        speakAndMaybeListen(segments, true);
      } else {
        speakAndMaybeListen(segments, false);
      }
    } else {
      const segments: SpeechSegment[] = [
        { text: 'Good try. Here is how a native says it:', lang: 'en', rate: 0.96 },
        { text: step.expectedTarget, lang: activeLang, rate: Math.min(speechRate, 0.88) },
        { text: `${step.whyFix} Try saying it once more!`, lang: 'en', rate: 0.96 },
      ];

      setMessages((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          role: 'teacher',
          text: `Good try! The natural way is:\n\n“${step.expectedTarget}”${
            step.expectedSubline ? ` (${step.expectedSubline})` : ''
          }\n\nWhy: ${step.whyFix}\n\nTry saying it once more, or tap Skip.`,
          segments,
          correction: {
            accuracy: scored.accuracy,
            expected: step.expectedTarget,
            subline: step.expectedSubline,
            whyFix: step.whyFix,
          },
        },
      ]);

      speakAndMaybeListen(segments, true);
    }
  }

  function handleSkipStep() {
    if (!currentStep) return;
    cleanupAudioAndMic();
    setLiveHeard('');
    const nextIdx = stepIdx + 1;
    const nextStep = track.steps[nextIdx];
    if (!nextStep) {
      const doneSegs: SpeechSegment[] = [
        { text: `Great call! Tap Restart anytime to practice ${DIALECT_INFO[lang].label} again.`, lang: 'en' },
      ];
      setMessages((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, role: 'teacher', text: doneSegs[0].text, segments: doneSegs },
      ]);
      speakAndMaybeListen(doneSegs, false);
      return;
    }

    const segments: SpeechSegment[] = [
      { text: 'No worries. That phrase is:', lang: 'en' },
      { text: currentStep.expectedTarget, lang, rate: speechRate },
      { text: `${nextStep.teacherExplain} ${nextStep.promptAsk}`, lang: 'en' },
    ];

    setStepIdx(nextIdx);
    stepIdxRef.current = nextIdx;
    setMessages((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        role: 'teacher',
        text: `The phrase was “${currentStep.expectedTarget}”. Let us continue:\n\n${nextStep.teacherExplain}\n\n${nextStep.promptAsk}`,
        segments,
      },
    ]);
    speakAndMaybeListen(segments, true, machineRef.current.turnId + 1);
  }

  function handleToggleMic() {
    if (machineRef.current.state === 'listening') {
      const captured = liveHeard.trim();
      const seq = machineRef.current.sessionSeq;
      if (stopMicRef.current) {
        const stopFn = stopMicRef.current;
        stopMicRef.current = null;
        stopFn();
      }
      if (captured) {
        handleUserSubmit(captured, 'voice', seq);
      } else {
        teardownSpeechCapture();
        dispatch({ type: 'RESET_TO_IDLE' });
      }
      return;
    }
    openMicForTurn(true);
  }

  const isListening = machine.state === 'listening';
  const isSpeaking = machine.state === 'speaking_tts';
  const isError = machine.state === 'error';

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <GraduationCap className="h-5 w-5 text-amber-700" aria-hidden="true" />
              1-on-1 Live Call Teacher
            </h2>
            <p className="text-xs text-zinc-600">
              Deterministic turn controller for alternating voice &amp; text turns across desktop and iPad Safari.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={showDiagnostics}
              onClick={() => setShowDiagnostics((v) => !v)}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                showDiagnostics
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Bug className="h-3.5 w-3.5" />
              Debug
            </button>
            <button
              type="button"
              onClick={() => setShowVoiceSettings((v) => !v)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Voices
            </button>
            <button
              type="button"
              aria-pressed={autoListen}
              onClick={() => setAutoListen((v) => !v)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-medium transition ${
                autoListen
                  ? 'border-sky-300 bg-sky-50 text-sky-900'
                  : 'border-zinc-300 bg-white text-zinc-600'
              }`}
            >
              Auto-listen: {autoListen ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) {
                  stopSpeaking();
                  if (machineRef.current.state === 'speaking_tts') {
                    dispatch({ type: 'TTS_COMPLETE', sessionSeq: machineRef.current.sessionSeq });
                  }
                }
              }}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-600" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-400" />}
              Speaker: {voiceEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {showDiagnostics && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-zinc-300 bg-zinc-950 px-3.5 py-2 font-mono text-[11px] text-emerald-300">
            <span>state={machine.state}</span>
            <span>turnId={machine.turnId}</span>
            <span>sessionSeq={machine.sessionSeq}</span>
            <span>lang={DIALECT_INFO[lang].bcp47}</span>
            <span>audioStart={String(machine.audioStart)}</span>
            <span>speechStart={String(machine.speechStart)}</span>
            <span>endReason={machine.endReason ?? 'none'}</span>
            {machine.lastError && <span className="text-rose-300">lastError={machine.lastError}</span>}
          </div>
        )}

        {showVoiceSettings && (
          <div className="mt-4 grid gap-3 rounded-xl border border-[#ece8df] bg-[#faf8f4] p-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-zinc-700">English teacher voice</span>
              <select
                value={selectedEnVoice}
                onChange={(e) => {
                  setSelectedEnVoice(e.target.value);
                  setPreferredVoiceURI('en', e.target.value);
                  speakSegments([{ text: 'Hi! Ready for your next lesson?', lang: 'en' }]);
                }}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900"
              >
                <option value="">Auto (best available)</option>
                {availableEnVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-zinc-700">{DIALECT_INFO[lang].label} native voice</span>
              <select
                value={selectedTargetVoice}
                onChange={(e) => {
                  setSelectedTargetVoice(e.target.value);
                  setPreferredVoiceURI(lang, e.target.value);
                  if (currentStep) {
                    speakSegments([{ text: currentStep.expectedTarget, lang, rate: speechRate }]);
                  }
                }}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900"
              >
                <option value="">Auto (best available)</option>
                {availableTargetVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => {
            const active = code === lang;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  cleanupAudioAndMic();
                  dispatch({ type: 'SWITCH_LANG', lang: code });
                  if (machineRef.current.callActive) {
                    handleStartCall(code);
                  }
                }}
                className={`min-h-[38px] rounded-xl border-2 px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-700 hover:bg-white'
                }`}
              >
                {DIALECT_INFO[code].label} ({DIALECT_INFO[code].shortLabel})
              </button>
            );
          })}
        </div>
      </section>

      {!machine.callActive ? (
        <section className="rounded-2xl border border-[#e4e0d8] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Phone className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-zinc-900">{track.title}</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">{track.intro}</p>
          <button
            type="button"
            onClick={() => handleStartCall(lang)}
            className="mt-6 inline-flex min-h-[50px] items-center gap-2.5 rounded-full border-b-[3px] border-emerald-800 bg-emerald-600 px-7 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Start Live Call
          </button>
        </section>
      ) : (
        <section className="flex flex-col overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white shadow-xs">
          {/* Active Call Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900 px-5 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span
                className={`h-3 w-3 rounded-full ${
                  isSpeaking
                    ? 'animate-pulse bg-emerald-400'
                    : isListening
                      ? 'animate-pulse bg-sky-400'
                      : isError
                        ? 'bg-rose-400'
                        : 'bg-amber-400'
                }`}
              />
              <div>
                <div className="text-sm font-semibold">{DIALECT_INFO[lang].label} Teacher · Live Call</div>
                <div className="font-mono text-[11px] text-zinc-300">
                  {formatCallTime(callSeconds)} · Turn {machine.turnId} ·{' '}
                  {isSpeaking
                    ? 'Teacher speaking...'
                    : isListening
                      ? machine.audioStart
                        ? 'Mic LIVE — speak now!'
                        : 'Opening mic...'
                      : isError
                        ? 'Mic stalled — tap Speak to retry'
                        : 'Your turn — tap Speak or type below'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartCall(lang)}
                className="flex min-h-[36px] items-center gap-1 rounded-full bg-zinc-800 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={handleSkipStep}
                className="min-h-[36px] rounded-full bg-zinc-800 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={handleEndCall}
                className="flex min-h-[36px] items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                End call
              </button>
            </div>
          </div>

          {/* Conversation transcript */}
          <div className="max-h-[400px] space-y-3 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-zinc-900 text-white'
                      : 'border border-[#e4e0d8] bg-[#faf8f4] text-zinc-900'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.correction && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-950">
                    <span className="font-mono font-bold">{msg.correction.accuracy}% match</span>
                    <span className={lang === 'zh' ? 'font-zh font-semibold' : lang === 'ko' ? 'font-ko font-semibold' : 'font-semibold'}>
                      {msg.correction.expected}
                    </span>
                    {ttsOk && (
                      <button
                        type="button"
                        onClick={() => speakSegments([{ text: msg.correction!.expected, lang, rate: speechRate }])}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <Volume2 className="h-3 w-3" />
                        Hear native
                      </button>
                    )}
                  </div>
                )}

                {msg.role === 'teacher' && msg.segments && ttsOk && (
                  <button
                    type="button"
                    onClick={() => speakAndMaybeListen(msg.segments!, false)}
                    className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
                  >
                    <Volume2 className="h-3 w-3" />
                    Replay teacher
                  </button>
                )}
              </div>
            ))}

            {isListening && (
              <div className="flex flex-col items-end">
                <div className="max-w-[88%] rounded-2xl border-2 border-dashed border-sky-400 bg-sky-50 px-4 py-2.5 text-sm text-sky-950">
                  <span className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                    {machine.audioStart ? 'Listening live:' : 'Opening microphone...'}{' '}
                  </span>
                  <span className={lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}>
                    {liveHeard || 'Speak your answer now...'}
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {machine.state === 'idle' && (
            <div className="mx-5 mb-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-950">
              Your turn! Tap <strong>Tap to speak</strong> below and say your answer, or type it in the box.
            </div>
          )}

          {isError && machine.lastError && (
            <div className="mx-5 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              {machine.lastError}
            </div>
          )}

          {/* Call Reply Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleUserSubmit(inputText, 'text');
            }}
            className="flex flex-wrap items-center gap-2 border-t border-[#ece8df] bg-[#faf8f4] p-4"
          >
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={!recOk}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full border-b-[3px] px-4 text-sm font-semibold transition ${
                isListening
                  ? 'border-rose-800 bg-rose-600 text-white'
                  : recOk
                    ? 'border-sky-800 bg-sky-600 text-white hover:bg-sky-700'
                    : 'border-zinc-300 bg-zinc-200 text-zinc-500'
              }`}
            >
              {isListening ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Done &amp; send
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  Tap to speak
                </>
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Say or type your ${DIALECT_INFO[lang].label} reply...`}
              className={`min-h-[44px] flex-1 rounded-xl border border-[#d6d0c4] bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none ${
                lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''
              }`}
            />

            <button
              type="submit"
              disabled={!inputText.trim()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
