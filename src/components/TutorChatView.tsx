import { useEffect, useMemo, useRef, useState } from 'react';
import { GraduationCap, Mic, RotateCcw, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { TUTOR_TRACKS, type TutorStep } from '../data/courses/tutor-lessons.ts';
import {
  isSpeechRecognitionSupported,
  scoreSpokenAttempt,
  startSpeechCapture,
} from '../lib/speech-recognition.ts';
import { isSpeechSupported, speakText, stopSpeaking } from '../lib/speech.ts';
import { DIALECT_INFO, type LanguageCode } from '../lib/types.ts';

interface ChatMessage {
  id: string;
  role: 'teacher' | 'user';
  text: string;
  speakLang?: LanguageCode | 'en';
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

export function TutorChatView({ initialLang, speechRate }: TutorChatViewProps) {
  const [lang, setLang] = useState<LanguageCode>(initialLang);
  const [started, setStarted] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [micNote, setMicNote] = useState<string | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const track = TUTOR_TRACKS[lang];
  const currentStep: TutorStep | undefined = track.steps[stepIdx];
  const recOk = useMemo(() => isSpeechRecognitionSupported(), []);
  const ttsOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
      stopSpeaking();
    };
  }, []);

  function addTeacherMessage(msg: Omit<ChatMessage, 'id' | 'role'>, alsoSpeak = true) {
    const full: ChatMessage = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'teacher',
      ...msg,
    };
    setMessages((prev) => [...prev, full]);
    if (alsoSpeak && voiceEnabled && ttsOk) {
      speakText(msg.text, msg.speakLang ?? 'en', msg.speakLang === 'en' || !msg.speakLang ? 0.96 : speechRate);
    }
  }

  function handleStart(selectedLang: LanguageCode = lang) {
    stopMicRef.current?.();
    stopSpeaking();
    const targetTrack = TUTOR_TRACKS[selectedLang];
    const first = targetTrack.steps[0];
    setLang(selectedLang);
    setStarted(true);
    setStepIdx(0);
    setMicNote(null);
    setInputText('');
    setMessages([
      {
        id: 'intro-1',
        role: 'teacher',
        text: `${targetTrack.intro}\n\n${first.teacherExplain}\n\n${first.promptAsk}`,
        speakLang: 'en',
      },
    ]);
    if (voiceEnabled && ttsOk) {
      speakText(`${first.teacherExplain} ${first.promptAsk}`, 'en', 0.96);
    }
  }

  function handleUserSubmit(rawText: string) {
    const cleaned = rawText.trim();
    if (!cleaned || !currentStep) return;

    setMicNote(null);
    setInputText('');
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
        speakLang: lang,
      },
    ]);

    const scored = scoreSpokenAttempt(currentStep.expectedTarget, cleaned, lang);
    const nextIdx = stepIdx + 1;
    const nextStep = track.steps[nextIdx];

    if (scored.accuracy >= 80) {
      const praiseLine = nextStep
        ? `${currentStep.praiseReply} Let us build on that.\n\n${nextStep.teacherExplain}\n\n${nextStep.promptAsk}`
        : `${currentStep.praiseReply} You completed every step in this 1-on-1 ${DIALECT_INFO[lang].label} session! Tap Restart anytime to practice again.`;

      addTeacherMessage({
        text: praiseLine,
        speakLang: 'en',
        correction: {
          accuracy: scored.accuracy,
          expected: currentStep.expectedTarget,
          subline: currentStep.expectedSubline,
          whyFix: 'Spot on! Listen to the native button to mirror the exact rhythm.',
        },
      });
      if (nextStep) {
        setStepIdx(nextIdx);
      }
    } else {
      addTeacherMessage({
        text: `Good try! The natural way to say that is:\n\n“${currentStep.expectedTarget}”${
          currentStep.expectedSubline ? ` (${currentStep.expectedSubline})` : ''
        }\n\nWhy: ${currentStep.whyFix}\n\nGive it one more try, or tap Skip to move ahead!`,
        speakLang: lang,
        correction: {
          accuracy: scored.accuracy,
          expected: currentStep.expectedTarget,
          subline: currentStep.expectedSubline,
          whyFix: currentStep.whyFix,
        },
      });
    }
  }

  function handleSkipStep() {
    if (!currentStep) return;
    const nextIdx = stepIdx + 1;
    const nextStep = track.steps[nextIdx];
    if (!nextStep) {
      addTeacherMessage({
        text: `Great session! Tap Restart to run through ${DIALECT_INFO[lang].label} again or switch languages above.`,
        speakLang: 'en',
      });
      return;
    }
    setStepIdx(nextIdx);
    addTeacherMessage({
      text: `No problem! The answer was “${currentStep.expectedTarget}”. Let us move on:\n\n${nextStep.teacherExplain}\n\n${nextStep.promptAsk}`,
      speakLang: 'en',
    });
  }

  function handleToggleMic() {
    if (listening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setListening(false);
      return;
    }

    setMicNote(null);
    const stop = startSpeechCapture({
      lang,
      onInterim: (t) => setInputText(t),
      onFinal: (t) => {
        setListening(false);
        handleUserSubmit(t);
      },
      onError: (msg) => {
        setMicNote(msg);
        setListening(false);
      },
      onEnd: () => {
        stopMicRef.current = null;
        setListening(false);
      },
    });

    if (stop) {
      stopMicRef.current = stop;
      setListening(true);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <GraduationCap className="h-5 w-5 text-amber-700" aria-hidden="true" />
              1-on-1 Speaking Teacher (Language Transfer Style)
            </h2>
            <p className="text-xs text-zinc-600">
              Press Start — the teacher explains one building block aloud on your device speaker, asks you to respond,
              and gently fixes what you say.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setVoiceEnabled((v) => !v);
                if (voiceEnabled) stopSpeaking();
              }}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-600" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-400" />}
              Speaker: {voiceEnabled ? 'On' : 'Off'}
            </button>
            {started && (
              <button
                type="button"
                onClick={() => handleStart(lang)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => {
            const active = code === lang;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setLang(code);
                  if (started) handleStart(code);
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

      {!started ? (
        <section className="rounded-2xl border border-[#e4e0d8] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
            <GraduationCap className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-zinc-900">{track.title}</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">{track.intro}</p>
          <button
            type="button"
            onClick={() => handleStart(lang)}
            className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-b-[3px] border-emerald-800 bg-emerald-600 px-6 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            Start 1-on-1 Lesson
          </button>
        </section>
      ) : (
        <section className="flex flex-col rounded-2xl border border-[#e4e0d8] bg-white shadow-xs">
          {/* Header status bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece8df] px-5 py-3">
            <span className="text-xs font-semibold text-zinc-800">
              {track.title} · Step {Math.min(stepIdx + 1, track.steps.length)} of {track.steps.length}
            </span>
            <button
              type="button"
              onClick={handleSkipStep}
              className="text-xs font-medium text-amber-800 hover:underline"
            >
              Skip / next step
            </button>
          </div>

          {/* Conversation transcript */}
          <div className="max-h-[420px] space-y-3 overflow-y-auto p-5">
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
                        onClick={() => speakText(msg.correction!.expected, lang, speechRate)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <Volume2 className="h-3 w-3" />
                        Hear native
                      </button>
                    )}
                  </div>
                )}

                {msg.role === 'teacher' && ttsOk && (
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        msg.text,
                        msg.speakLang ?? 'en',
                        msg.speakLang === 'en' || !msg.speakLang ? 0.96 : speechRate,
                      )
                    }
                    className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
                  >
                    <Volume2 className="h-3 w-3" />
                    Replay on speaker
                  </button>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {micNote && (
            <div className="mx-5 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              {micNote}
            </div>
          )}

          {/* Bottom composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleUserSubmit(inputText);
            }}
            className="flex flex-wrap items-center gap-2 border-t border-[#ece8df] bg-[#faf8f4] p-4"
          >
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={!recOk}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border-b-[3px] px-4 text-sm font-semibold transition ${
                listening
                  ? 'border-rose-800 bg-rose-600 text-white'
                  : recOk
                    ? 'border-sky-800 bg-sky-600 text-white hover:bg-sky-700'
                    : 'border-zinc-300 bg-zinc-200 text-zinc-500'
              }`}
            >
              {listening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
              {listening ? 'Stop' : 'Speak'}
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
