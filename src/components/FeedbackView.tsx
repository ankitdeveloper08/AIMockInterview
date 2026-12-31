import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FeedbackReport } from '../types/interview';

interface FeedbackViewProps {
  report: FeedbackReport | null;
  meta: {
    role: string;
    experienceLevel: string;
    interviewType: string;
    difficulty: string;
    actualDurationSec: number;
    questionCount: number;
  } | null;
  loading: boolean;
  error: string | null;
  onStartNew: () => void;
  onViewHistory: () => void;
  onRetryGenerate?: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-600 dark:text-emerald-400';
  if (score >= 60) return 'text-indigo-600 dark:text-indigo-400';
  if (score >= 45) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

function barColor(score: number): string {
  if (score >= 80) return 'bg-emerald-500';
  if (score >= 60) return 'bg-indigo-500';
  if (score >= 45) return 'bg-amber-500';
  return 'bg-rose-500';
}

export function FeedbackView({
  report,
  meta,
  loading,
  error,
  onStartNew,
  onViewHistory,
  onRetryGenerate,
}: FeedbackViewProps) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mx-auto" />
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          Generating your performance report
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Reviewing your technical depth, answer accuracy, communication clarity, and preparing ideal model answers for every question.
        </p>
      </div>
    );
  }

  if (error || !report || !meta) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          {error ? 'Could not generate report' : 'No report available yet'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {error || 'Complete a mock interview session to unlock your detailed feedback dashboard.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          {error && onRetryGenerate && (
            <button
              type="button"
              onClick={onRetryGenerate}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer"
            >
              Retry analysis
            </button>
          )}
          <button
            type="button"
            onClick={onStartNew}
            className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium cursor-pointer"
          >
            Back to Setup
          </button>
        </div>
      </div>
    );
  }

  const radialData = [
    { name: 'Overall', value: report.overallScore, fill: '#6366f1' },
  ];

  const radarData = [
    { metric: 'Technical', score: report.technicalScore },
    { metric: 'Communication', score: report.communicationScore },
    { metric: 'Accuracy', score: report.accuracyScore },
    { metric: 'Confidence', score: report.confidenceScore },
    { metric: 'Overall', score: report.overallScore },
  ];

  const questionBarData = report.questionReviews.map((q, i) => ({
    label: `Q${i + 1}`,
    score: q.score,
    topic: q.topic,
  }));

  const metricCards = [
    { label: 'Technical Knowledge', score: report.technicalScore },
    { label: 'Communication', score: report.communicationScore },
    { label: 'Answer Accuracy', score: report.accuracyScore },
    { label: 'Confidence (Text Evidence)', score: report.confidenceScore },
  ];

  const handleDownload = () => {
    const content = JSON.stringify({ meta, report }, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-feedback-${meta.role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onViewHistory}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Interview History
          </button>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {meta.role} — Performance Report
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-mono-tabular">
            {meta.interviewType} · {meta.difficulty} · {meta.experienceLevel} · {formatDuration(meta.actualDurationSec)} · {report.questionReviews.length || meta.questionCount} questions
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            New Interview
          </button>
        </div>
      </div>

      {/* Overall Score & Readiness Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 glass-panel rounded-2xl p-6 flex flex-col items-center justify-center relative">
          <div className="w-48 h-48 relative">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                innerRadius="74%"
                outerRadius="100%"
                barSize={14}
                data={radialData}
                startAngle={90}
                endAngle={-270}
              >
                <RadialBar
                  dataKey="value"
                  cornerRadius={8}
                  background={{ fill: 'rgba(148,163,184,0.18)' }}
                />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-5xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                {report.overallScore}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">out of 100</span>
            </div>
          </div>
          <div className="text-center mt-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Readiness: {report.readiness}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Readiness Assessment
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {report.readinessSummary}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
            {metricCards.map((m) => (
              <div key={m.label} className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {m.label}
                  </span>
                  <span className={`text-sm font-semibold font-mono-tabular ${scoreColor(m.score)}`}>
                    {m.score}/100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor(m.score)}`}
                    style={{ width: `${m.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Confidence note: {report.confidenceEvidence}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            Competency Profile
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(148,163,184,0.28)" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                />
                <Radar
                  dataKey="score"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 10,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            Score by Question
          </h2>
          {questionBarData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={questionBarData}>
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                  <Bar dataKey="score" fill="#7c3aed" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">
              No individual questions were scored for this short session.
            </p>
          )}
        </div>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Strengths
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {report.strengths.map((s, i) => (
              <li key={i} className="pb-2.5 border-b border-slate-200/70 dark:border-slate-800/70 last:border-b-0 last:pb-0">
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Weaknesses & Gaps
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {report.weaknesses.map((w, i) => (
              <li key={i} className="pb-2.5 border-b border-slate-200/70 dark:border-slate-800/70 last:border-b-0 last:pb-0">
                {w}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Question-by-Question Review */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Questions, Answers & Model Solutions
          </h2>
        </div>

        {report.questionReviews.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            No detailed Q&A pairs were captured in this transcript.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {report.questionReviews.map((qr, idx) => {
              const isOpen = expandedIdx === idx;
              return (
                <div key={idx} className="p-5 sm:p-6">
                  <button
                    type="button"
                    onClick={() => setExpandedIdx(isOpen ? null : idx)}
                    className="w-full flex items-start justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Question {idx + 1} · {qr.topic}
                      </p>
                      <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-white">
                        {qr.question}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`text-sm font-semibold font-mono-tabular ${scoreColor(qr.score)}`}>
                        {qr.score}/100
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-sm">
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            Your Answer
                          </p>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                            {qr.candidateAnswer}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            Evaluation
                          </p>
                          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                            {qr.evaluation}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
                            Correct / Ideal Answer
                          </p>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                            {qr.correctAnswer}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            Why It Matters
                          </p>
                          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                            {qr.explanation}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended Topics & Improvement Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Areas for Improvement
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {report.improvementAreas.map((area, i) => (
              <li key={i} className="pb-2.5 border-b border-slate-200/70 dark:border-slate-800/70 last:border-b-0 last:pb-0">
                {area}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recommended Learning Topics
          </h2>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {report.recommendedTopics.map((item, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {item.topic}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.reason}
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  {item.priority} priority
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
