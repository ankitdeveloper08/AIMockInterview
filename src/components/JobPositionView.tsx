import { useMemo, useState } from 'react';
import { BarChart3, BriefcaseBusiness, Check, Code2, Megaphone, PenTool, Search } from 'lucide-react';

const JOB_POSITIONS = [
  { title: 'Product Manager', Icon: BriefcaseBusiness },
  { title: 'Software Engineer', Icon: Code2 },
  { title: 'Data Analyst', Icon: BarChart3 },
  { title: 'UX Designer', Icon: PenTool },
  { title: 'Marketing Manager', Icon: Megaphone },
];

interface JobPositionViewProps {
  onStartInterview: (position: string) => void;
}

export function JobPositionView({ onStartInterview }: JobPositionViewProps) {
  const [search, setSearch] = useState('');
  const [selectedPosition, setSelectedPosition] = useState('Software Engineer');
  const filteredPositions = useMemo(
    () => JOB_POSITIONS.filter(({ title }) => title.toLowerCase().includes(search.trim().toLowerCase())),
    [search]
  );

  return (
    <main className="relative z-10 flex min-h-[calc(100vh-7rem)] items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/75">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Select Job Position
        </h1>
        <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
          Choose the role you want to practice for.
        </p>

        <label className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950/40">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search job role..."
            aria-label="Search job roles"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </label>

        <div className="mt-4 space-y-2" role="listbox" aria-label="Job positions">
          {filteredPositions.map(({ title, Icon }) => {
            const isSelected = selectedPosition === title;
            return (
              <button
                key={title}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => setSelectedPosition(title)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 text-left text-sm font-medium transition-colors ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/10 text-slate-900 shadow-[0_0_18px_rgba(14,165,233,0.12)] dark:text-white'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950/30 dark:text-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/10 text-sky-500">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="flex-1">{title}</span>
                {isSelected && <Check className="h-4 w-4 text-sky-500" aria-hidden="true" />}
              </button>
            );
          })}
          {filteredPositions.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No matching roles. Try another search.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onStartInterview(selectedPosition)}
          className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:brightness-110"
        >
          Start Interview
          <span aria-hidden="true">→</span>
        </button>
      </section>
    </main>
  );
}
