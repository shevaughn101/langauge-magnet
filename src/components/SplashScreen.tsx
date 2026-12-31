import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

const MESSAGES = [
  'Waking up your friendly tutor...',
  'Packing Spanish, French, Mandarin & Korean...',
  'Tuning native voices & word links...',
  'Ready to speak!',
];

export function SplashScreen({ onDone }: SplashScreenProps) {
  const [progress, setProgress] = useState(12);
  const [msgIndex, setMsgIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const totalMs = 2200;

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round(12 + (elapsed / totalMs) * 88));
      setProgress(pct);
      if (pct >= 85) setMsgIndex(3);
      else if (pct >= 60) setMsgIndex(2);
      else if (pct >= 35) setMsgIndex(1);

      if (elapsed >= totalMs) {
        window.clearInterval(timer);
        setFading(true);
        window.setTimeout(onDone, 320);
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f7f5f0] px-6 transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Floating greeting pills around the mascot */}
      <div className="relative flex h-60 w-72 items-center justify-center">
        <span
          className="animate-float-bubble absolute top-2 left-0 rounded-full border-2 border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 shadow-xs"
          style={{ animationDelay: '0s' }}
        >
          ¡Hola!
        </span>
        <span
          className="animate-float-bubble absolute top-4 right-0 rounded-full border-2 border-sky-300 bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900 shadow-xs"
          style={{ animationDelay: '0.45s' }}
        >
          Salut !
        </span>
        <span
          className="animate-float-bubble font-zh absolute bottom-6 left-2 rounded-full border-2 border-teal-300 bg-teal-100 px-3 py-1 text-xs font-bold text-teal-900 shadow-xs"
          style={{ animationDelay: '0.9s' }}
        >
          你好!
        </span>
        <span
          className="animate-float-bubble font-ko absolute right-2 bottom-4 rounded-full border-2 border-indigo-300 bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-900 shadow-xs"
          style={{ animationDelay: '1.3s' }}
        >
          안녕!
        </span>

        {/* Cartoon Speech-Bubble Mascot with Headphones */}
        <div className="animate-float-mascot">
          <svg
            width="136"
            height="136"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Smiling cartoon language tutor mascot"
          >
            {/* Headphone band */}
            <path
              d="M24 56C24 31 40 16 60 16C80 16 96 31 96 56"
              stroke="#18181b"
              strokeWidth="7"
              strokeLinecap="round"
            />
            {/* Shadow */}
            <ellipse cx="60" cy="108" rx="30" ry="6" fill="#e4e0d8" />
            {/* Speech bubble body */}
            <path
              d="M24 44C24 30.7452 34.7452 20 48 20H72C85.2548 20 96 30.7452 96 44V66C96 79.2548 85.2548 90 72 90H54L36 104V88.5C28.8 84.8 24 76.2 24 66V44Z"
              fill="#fbbf24"
              stroke="#18181b"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* Highlight shine */}
            <path
              d="M36 36C39 30.5 44.5 28 51 28"
              stroke="#fef3c7"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Ear cups */}
            <rect x="13" y="47" width="14" height="26" rx="7" fill="#0ea5e9" stroke="#18181b" strokeWidth="3.5" />
            <rect x="93" y="47" width="14" height="26" rx="7" fill="#0ea5e9" stroke="#18181b" strokeWidth="3.5" />
            {/* Mic boom */}
            <path d="M98 71C95 81 84 82 74 79" stroke="#18181b" strokeWidth="3" strokeLinecap="round" />
            <circle cx="72" cy="78" r="3.5" fill="#18181b" />
            {/* Blinking eyes */}
            <g className="animate-blink">
              <circle cx="47" cy="52" r="5" fill="#18181b" />
              <circle cx="48.5" cy="50.5" r="1.6" fill="#ffffff" />
              <circle cx="73" cy="52" r="5" fill="#18181b" />
              <circle cx="74.5" cy="50.5" r="1.6" fill="#ffffff" />
            </g>
            {/* Rosy cheeks */}
            <ellipse cx="38" cy="61" rx="5" ry="3" fill="#f97316" fillOpacity="0.45" />
            <ellipse cx="82" cy="61" rx="5" ry="3" fill="#f97316" fillOpacity="0.45" />
            {/* Happy smile */}
            <path
              d="M49 65C52 72 68 72 71 65"
              stroke="#18181b"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <h1 className="mt-2 text-center text-2xl font-bold tracking-tight text-zinc-900">
        Everyday Language Transfer
      </h1>
      <p className="mt-1 text-center text-sm font-medium text-zinc-600">{MESSAGES[msgIndex]}</p>

      {/* Cute equalizing audio bars */}
      <div className="mt-4 flex h-5 items-end gap-1.5" aria-hidden="true">
        {[0, 0.15, 0.3, 0.45, 0.2].map((delay, i) => (
          <span
            key={i}
            className="animate-wave-bar h-5 w-1.5 rounded-full bg-amber-500"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </div>

      {/* Progress bar */}
      <div className="mt-5 h-3 w-64 overflow-hidden rounded-full border border-[#d6d0c4] bg-white p-0.5 shadow-inner">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <button
        type="button"
        onClick={() => {
          setFading(true);
          window.setTimeout(onDone, 180);
        }}
        className="mt-5 rounded-full border border-[#d6d0c4] bg-white px-4 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
      >
        Skip intro
      </button>
    </div>
  );
}
