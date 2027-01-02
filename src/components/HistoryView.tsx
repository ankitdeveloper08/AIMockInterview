import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  MessageSquare,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SavedInterviewRecord } from '../types/interview';

interface HistoryViewProps {
  user: User | null;
  records: SavedInterviewRecord[];
  loading: boolean;
  onSignIn: () => void;
  onStartNew: () => void;
  onOpenReport: (record: SavedInterviewRecord) => void;
  onDeleteRecord: (id: string) => Promise<void>;
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function HistoryView({
  user,
  records,
  loading,
  onSignIn,
  onStartNew,
  onOpenReport,
  onDeleteRecord,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [transcriptRecord, setTranscriptRecord] = useState<SavedInterviewRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uniqueRoles = useMemo(() => {
    const roles = new Set(records.map((r) => r.role));
    return ['All', ...Array.from(roles)];
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      const matchesRole = roleFilter === 'All' || r.role === roleFilter;
      const matchesSearch =
        !q ||
        r.role.toLowerCase().includes(q) ||
        r.interviewType.toLowerCase().includes(q) ||
        r.readiness.toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [records, roleFilter, searchQuery]);

  const stats = useMemo(() => {
    if (records.length === 0) {
      return { total: 0, avg: 0, best: 0, totalMin: 0, improvement: 0 };
    }
    const scores = records.map((r) => r.overallScore);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const best = Math.max(...scores);
    const totalMin = Math.round(records.reduce((a, b) => a + b.actualDurationSec, 0) / 60);
    const chronological = [...records].sort((a, b) => a.createdAtMs - b.createdAtMs);
    const improvement =
      chronological.length >= 2
        ? chronological[chronological.length - 1].overallScore - chronological[0].overallScore
        : 0;
    return { total: records.length, avg, best, totalMin, improvement };
  }, [records]);

  const trendData = useMemo(() => {
    return [...records]
      .sort((a, b) => a.createdAtMs - b.createdAtMs)
      .map((r, idx) => ({
        session: `#${idx + 1}`,
        date: formatDate(r.createdAtMs),
        score: r.overallScore,
        role: r.role,
      }));
  }, [records]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-5">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Your Interview History
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sign in with Google to save every mock interview transcript, score trend, and feedback report across devices.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interview History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track score improvement, review past transcripts, and revisit model answers.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          Start New Interview
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed Sessions</p>
          <p className="text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
            {stats.total}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Score</p>
          <p className="text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
            {stats.avg}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best Score</p>
          <p className="text-3xl font-bold font-mono-tabular text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.best}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Improvement / Practice</p>
          <p className="text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
            {stats.improvement > 0 ? `+${stats.improvement}` : stats.improvement}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2">
              {stats.totalMin}m total
            </span>
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-6 space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-11 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : records.length === 0 ? (
        <div className="glass-panel rounded-2xl p-14 text-center space-y-4">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            No interviews saved yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Complete your first voice mock interview and your score, full transcript, and detailed feedback report will automatically appear here.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer"
          >
            Start First Interview
          </button>
        </div>
      ) : (
        <>
          {/* Performance Improvement Chart */}
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Score Progression
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: 10,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#scoreGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search role, type, or readiness..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {uniqueRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    roleFilter === role
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {/* History Data Table */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">Date</th>
                    <th className="py-3.5 px-5 font-medium">Role</th>
                    <th className="py-3.5 px-5 font-medium">Format</th>
                    <th className="py-3.5 px-5 font-medium text-right">Duration</th>
                    <th className="py-3.5 px-5 font-medium text-right">Score</th>
                    <th className="py-3.5 px-5 font-medium">Readiness</th>
                    <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {filtered.map((rec) => (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
                        {formatDate(rec.createdAtMs)}
                      </td>
                      <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.role}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {rec.interviewType} · {rec.difficulty}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tabular text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDuration(rec.actualDurationSec)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.overallScore}/100
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.readiness}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReport(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                          >
                            Report
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTranscriptRecord(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Transcript
                          </button>
                          <button
                            type="button"
                            aria-label="Delete interview"
                            disabled={deletingId === rec.id}
                            onClick={async () => {
                              setDeletingId(rec.id);
                              try {
                                await onDeleteRecord(rec.id);
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Transcript Slide-over Modal */}
      {transcriptRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-end">
          <div className="w-full max-w-xl h-full bg-white dark:bg-[#0B101D] border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {transcriptRecord.role} — Transcript
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  {formatDate(transcriptRecord.createdAtMs)} · Score {transcriptRecord.overallScore}/100
                </p>
              </div>
              <button
                type="button"
                aria-label="Close transcript"
                onClick={() => setTranscriptRecord(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {transcriptRecord.transcript.length === 0 ? (
                <p className="text-sm text-slate-500">No transcript messages saved for this session.</p>
              ) : (
                transcriptRecord.transcript.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          entry.speaker === 'interviewer'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {entry.speaker === 'interviewer' ? 'Ankit (Interviewer)' : 'You'}
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {formatDuration(entry.timestampSec)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {entry.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
