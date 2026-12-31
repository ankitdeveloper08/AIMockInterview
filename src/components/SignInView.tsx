import { Moon, Sun } from 'lucide-react';

interface SignInViewProps {
  theme: 'dark' | 'light';
  error: string | null;
  onToggleTheme: () => void;
  onSignIn: () => void;
}

export function SignInView({ theme, error, onToggleTheme, onSignIn }: SignInViewProps) {
  return (
    <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-12">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white"
      >
        {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </button>

      <section className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/80 p-8 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/70 sm:p-10">
        <div className="mb-9 flex items-center justify-center gap-3">
          <img
            src="/av-ai-mock-interview-logo.svg"
            alt=""
            aria-hidden="true"
            className="h-12 w-12"
          />
          <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            AV_AI_Mock_Interivew
          </span>
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Practice interviews with confidence
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
            Sign in to set up your interview, practice with a real-time AI interviewer, and keep your feedback and history private.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={onSignIn}
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-colors hover:bg-indigo-500"
        >
          <span aria-hidden="true" className="rounded-full bg-white px-1.5 py-0.5 text-sm font-bold leading-5 text-[#4285F4]">
            G
          </span>
          Continue with Google
        </button>

        <p className="mt-5 text-center text-xs leading-5 text-slate-500 dark:text-slate-500">
          Your interviews, transcripts, and reports are private to your account.
        </p>
      </section>
    </main>
  );
}
