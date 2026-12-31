import { useEffect, useRef, useState } from 'react';
import { LogOut, Moon, Sun, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView } from '../types/interview';

interface NavbarProps {
  activeView: AppView;
  hasActiveSession: boolean;
  hasFeedbackReport: boolean;
  theme: 'dark' | 'light';
  user: User | null;
  authLoading: boolean;
  onNavigate: (view: AppView) => void;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Navbar({
  activeView,
  hasActiveSession,
  hasFeedbackReport,
  theme,
  user,
  authLoading,
  onNavigate,
  onToggleTheme,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navItems: Array<{ id: AppView; label: string; show: boolean }> = [
    { id: 'setup', label: 'Setup', show: true },
    { id: 'live', label: 'Live Room', show: hasActiveSession },
    { id: 'feedback', label: 'Feedback', show: hasFeedbackReport },
    { id: 'history', label: 'History', show: true },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#080C16]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('setup')}
          className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <img
            src="/av-ai-mock-interview-logo.svg"
            alt=""
            aria-hidden="true"
            className="w-9 h-9 shrink-0"
          />
          <span>AV_AI_Mock_Interivew</span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-indigo-600 dark:bg-indigo-400 rounded-full" />
                  )}
                </button>
              );
            })}
        </nav>

        {/* Zone 3: Theme switch + primary account action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          {authLoading ? (
            <div className="w-20 h-9 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-4 h-4 text-slate-500" />
                )}
                <span className="hidden sm:inline text-sm font-medium text-slate-800 dark:text-slate-200 max-w-[120px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {user.displayName || 'Candidate'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                  </div>
                  <div className="md:hidden py-1 border-b border-slate-100 dark:border-slate-800">
                    {navItems
                      .filter((item) => item.show)
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate(item.id);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {item.label}
                        </button>
                      ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <div className="md:hidden flex items-center gap-5 px-4 h-10 border-t border-slate-200/60 dark:border-slate-800/60 overflow-x-auto text-xs font-medium">
        {navItems
          .filter((item) => item.show)
          .map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 ${
                activeView === item.id
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
      </div>
    </header>
  );
}
