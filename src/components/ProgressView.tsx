import { RotateCcw } from 'lucide-react';
import { SPANISH_PHASES } from '../lib/loader.ts';
import type { DrillMode, LearnerProgress } from '../lib/types.ts';

interface ProgressViewProps {
  progress: LearnerProgress;
  onReset: () => void;
  onJumpToDay: (day: number) => void;
}

export function ProgressView({ progress, onReset, onJumpToDay }: ProgressViewProps) {
  const esPct = Math.round((progress.completedDays.length / 60) * 100);
  const triPct = Math.round((progress.completedTrilingualSets.length / 30) * 100);
  const totalDrills = Object.values(progress.drillCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Spanish 60-Day Track</div>
          <div className="mt-2 text-3xl font-semibold text-zinc-900">
            {progress.completedDays.length}
            <span className="text-lg font-normal text-zinc-400"> / 60</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div className="h-full rounded-full bg-amber-600 transition-all" style={{ width: `${esPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Trilingual Studio Sets</div>
          <div className="mt-2 text-3xl font-semibold text-zinc-900">
            {progress.completedTrilingualSets.length}
            <span className="text-lg font-normal text-zinc-400"> / 30</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${triPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Active Drill Reveals</div>
          <div className="mt-2 text-3xl font-semibold text-zinc-900">{totalDrills}</div>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-zinc-600">
            {(['recognise', 'build', 'flip', 'transfer'] as DrillMode[]).map((m) => (
              <span key={m} className="rounded bg-[#f1eee7] px-2 py-0.5 capitalize">
                {m}: {progress.drillCounts[m] ?? 0}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <h2 className="text-base font-semibold text-zinc-900">60-Day Completion Map</h2>
          <button
            onClick={() => {
              if (window.confirm('Reset all locally saved progress?')) {
                onReset();
              }
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset progress
          </button>
        </div>

        <div className="space-y-4">
          {SPANISH_PHASES.map((meta) => {
            const days = Array.from({ length: 10 }, (_, i) => meta.dayStart + i);
            const doneCount = days.filter((d) => progress.completedDays.includes(d)).length;
            return (
              <div key={meta.phase} className="rounded-xl border border-[#ece8df] bg-[#faf8f4] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-900">
                    Phase {meta.phase}: {meta.title}
                  </span>
                  <span className="font-mono text-xs text-zinc-600">{doneCount}/10</span>
                </div>
                <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                  {days.map((d) => {
                    const done = progress.completedDays.includes(d);
                    return (
                      <button
                        key={d}
                        onClick={() => onJumpToDay(d)}
                        className={`min-h-[36px] rounded-lg border font-mono text-xs font-medium transition ${
                          done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-[#e4e0d8] bg-white text-zinc-700 hover:bg-amber-50'
                        }`}
                      >
                        D{d}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
