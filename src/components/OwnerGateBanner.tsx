import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';

interface OwnerGateBannerProps {
  onUnlocked: () => void;
  misconfigured?: boolean;
}

export function OwnerGateBanner({ onUnlocked, misconfigured }: OwnerGateBannerProps) {
  const [accessKey, setAccessKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/owner-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessKey }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Access denied.');
        return;
      }
      setAccessKey('');
      onUnlocked();
    } catch {
      setError('Could not reach the authentication endpoint.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] p-6">
      <section
        aria-labelledby="owner-gate-title"
        className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-8 shadow-sm"
      >
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-white">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 id="owner-gate-title" className="text-xl font-semibold tracking-tight text-zinc-900">
          Owner Access Required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          This deployment is temporarily locked during review. Enter your server-configured owner key to open a
          verified session.
        </p>

        {misconfigured ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            <code>OWNER_ONLY_LOCK</code> is enabled, but <code>OWNER_ACCESS_KEY</code> or{' '}
            <code>OWNER_SESSION_SECRET</code> is missing on the server. Failing closed.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <label htmlFor="owner-key-input" className="block text-xs font-medium uppercase tracking-wide text-zinc-500">
              Owner key
            </label>
            <input
              id="owner-key-input"
              type="password"
              autoComplete="current-password"
              required
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400"
              placeholder="Enter owner key"
            />
            {error && (
              <p role="alert" className="text-sm font-medium text-rose-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
              {submitting ? 'Verifying' : 'Unlock session'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
