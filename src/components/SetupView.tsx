import { useRef, useState, type DragEvent } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Loader2,
  Mic,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ALL_INTERVIEW_TOPICS,
  DEFAULT_TOPICS_BY_ROLE,
  DIFFICULTY_LEVELS,
  DURATION_OPTIONS,
  EXPERIENCE_LEVELS,
  INTERVIEW_ROLES,
  INTERVIEW_TYPES,
  JOB_POSITION_TOPICS,
} from '../lib/constants';
import { getAuthIdToken } from '../lib/firebase';
import type {
  InterviewConfig,
  InterviewRole,
  ParsedResume,
  VoiceOption,
} from '../types/interview';
import { VoiceOrb } from './VoiceOrb';

interface SetupViewProps {
  config: InterviewConfig;
  voices: VoiceOption[];
  user: User | null;
  onChangeConfig: (next: InterviewConfig) => void;
  onStartInterview: () => void;
  onRequestSignIn: () => void;
  onChangePosition: () => void;
}

export function SetupView({
  config,
  voices,
  user,
  onChangeConfig,
  onStartInterview,
  onRequestSignIn,
  onChangePosition,
}: SetupViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);

  const effectiveRole =
    config.role === 'Custom role'
      ? config.customRole.trim() || 'Custom Role'
      : config.role;
  const positionTopics =
    effectiveRole === 'Software Engineer' ? undefined : JOB_POSITION_TOPICS[effectiveRole];
  const availableTopics = positionTopics || ALL_INTERVIEW_TOPICS;
  const visibleTopics = showAllTopics ? availableTopics : availableTopics.slice(0, 18);

  const selectedVoice = voices.find((v) => v.id === config.voiceName) || voices[0];

  const handleSelectRole = (role: InterviewRole) => {
    onChangeConfig({
      ...config,
      role,
      topics: DEFAULT_TOPICS_BY_ROLE[role],
    });
  };

  const toggleTopic = (topic: string) => {
    const exists = config.topics.includes(topic);
    const nextTopics = exists
      ? config.topics.filter((t) => t !== topic)
      : [...config.topics, topic];
    onChangeConfig({ ...config, topics: nextTopics });
  };

  const uploadResumeFile = async (file: File) => {
    setResumeError(null);
    if (!user) {
      setResumeError('Please sign in first to analyze and attach your resume.');
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setResumeError('Please upload a PDF or DOCX file.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setResumeError('File size must be under 6 MB.');
      return;
    }

    setUploadingResume(true);
    try {
      const token = await getAuthIdToken();
      if (!token) {
        setResumeError('Session expired. Please sign in again.');
        return;
      }

      const formData = new FormData();
      formData.append('resume', file);

      const response = await fetch('/api/resume/parse', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const rawText = await response.text();
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setResumeError(
          'The backend API returned HTML instead of JSON. Make sure the app is running with "npm run dev" (which starts server.ts), not "vite" or "npm run preview".'
        );
        return;
      }

      const data = rawText ? JSON.parse(rawText) : {};
      if (!response.ok) {
        setResumeError(data.error || 'Could not parse resume. Please try another file.');
        return;
      }

      onChangeConfig({ ...config, resume: data.resume as ParsedResume });
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadResumeFile(file);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <div className="space-y-4">
            <h1
              className="text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Practice your {effectiveRole} interview out loud.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              Have a natural, real-time voice conversation with an adaptive interviewer for your target role. Upload your resume for tailored questions, interrupt naturally, and receive a detailed performance report after every session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onStartInterview}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white font-semibold text-sm sm:text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              Start Mock Interview
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {effectiveRole} · {config.experienceLevel} · {config.durationMinutes} min
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center relative overflow-hidden min-h-[290px]">
          <div
            className="absolute inset-0 pointer-events-none opacity-40 dark:opacity-50"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(79,70,229,0.22) 0%, rgba(124,58,237,0.12) 40%, transparent 72%)',
            }}
          />
          <VoiceOrb state="speaking" size="sm" onClick={onStartInterview} />
          <div className="mt-5 text-center relative z-10">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              Voice: {selectedVoice?.displayName || config.voiceName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Real-time speech · Natural barge-in · Live transcript
            </p>
          </div>
        </div>
      </section>

      {/* Main Setup Configuration Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Core Configuration */}
        <div className="lg:col-span-8 space-y-6">
          {/* Role Selection */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                01. Interview Role
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Select target position
              </span>
            </div>

            {positionTopics ? (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-sky-400/50 bg-sky-500/10 px-4 py-3">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">{effectiveRole}</span>
                <button
                  type="button"
                  onClick={onChangePosition}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Change position
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {INTERVIEW_ROLES.map((role) => {
                  const active = config.role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleSelectRole(role)}
                      className={`px-3.5 py-3 rounded-xl text-left text-sm font-medium transition-all cursor-pointer border ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                          : 'bg-white/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60'
                      }`}
                    >
                      <span className="block truncate">{role}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {config.role === 'Custom role' && !positionTopics && (
              <div className="pt-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Custom role title
                </label>
                <input
                  type="text"
                  value={config.customRole}
                  onChange={(e) => onChangeConfig({ ...config, customRole: e.target.value.slice(0, 80) })}
                  placeholder="e.g., Principal Cloud Architect or Backend Engineer"
                  className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
          </div>

          {/* Experience, Type, Difficulty & Duration */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              02. Interview Parameters
            </h2>

            {/* Experience Level */}
            <div className="space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Experience level</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {EXPERIENCE_LEVELS.map((level) => {
                  const active = config.experienceLevel === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, experienceLevel: level })}
                      className={`px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer border whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interview Type */}
            <div className="space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Interview type</p>
              <div className="flex flex-wrap gap-2">
                {INTERVIEW_TYPES.map((type) => {
                  const active = config.interviewType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, interviewType: type })}
                      className={`px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer border whitespace-nowrap ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty & Duration side by side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
              <div className="space-y-2.5">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Difficulty</p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800">
                  {DIFFICULTY_LEVELS.map((diff) => {
                    const active = config.difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, difficulty: diff })}
                        className={`py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {diff}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Duration</p>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800">
                  {DURATION_OPTIONS.map((mins) => {
                    const active = config.durationMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, durationMinutes: mins })}
                        className={`py-2 rounded-lg text-sm font-medium font-mono-tabular transition-all cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {mins}m
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Focus Topics */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  03. Focus Topics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                  {config.topics.length} selected for practical and scenario-based questions
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, topics: [...availableTopics] })}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, topics: [] })}
                  className="text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {visibleTopics.map((topic) => {
                const selected = config.topics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleTopic(topic)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/40'
                        : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 shrink-0" />}
                    <span>{topic}</span>
                  </button>
                );
              })}
            </div>

            {availableTopics.length > 18 && (
              <button
                type="button"
                onClick={() => setShowAllTopics((s) => !s)}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {showAllTopics
                  ? 'Show fewer topics'
                  : `Show all ${availableTopics.length} topics`}
              </button>
            )}
          </div>
        </div>

        {/* Right Column: AI Voice & Resume Upload */}
        <div className="lg:col-span-4 space-y-6">
          {/* Voice Picker */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                AI Voice
              </h2>
              <Volume2 className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {voices.slice(0, 12).map((voice) => {
                const active = config.voiceName === voice.id;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, voiceName: voice.id })}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600/10 dark:bg-indigo-500/15 border-indigo-500/60 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{voice.displayName}</span>
                      {voice.gender && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                          {voice.gender}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {voice.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resume Upload */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Resume Context
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">PDF or DOCX</span>
            </div>

            {!config.resume ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`border border-dashed rounded-xl p-6 text-center transition-colors ${
                  dragging
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10'
                    : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadResumeFile(file);
                    e.target.value = '';
                  }}
                />
                {uploadingResume ? (
                  <div className="py-4 flex flex-col items-center gap-2.5">
                    <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Extracting skills and projects...
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Upload className="w-6 h-6 mx-auto text-slate-400" />
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        Upload your resume
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Optional — personalizes questions from your skills and projects.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          onRequestSignIn();
                        } else {
                          fileInputRef.current?.click();
                        }
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      {user ? 'Choose file' : 'Sign in to upload'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {config.resume.fileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {config.resume.skills.length} skills · {config.resume.projects.length} projects extracted
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove resume"
                    onClick={() => onChangeConfig({ ...config, resume: null })}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {config.resume.summary}
                </p>

                {config.resume.tailoredQuestions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Sample personalized questions
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {config.resume.tailoredQuestions.slice(0, 3).map((q, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {idx + 1}. {q}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {resumeError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{resumeError}</p>
            )}
          </div>

          {/* Ready Launch Card */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Role</span>
                <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">{effectiveRole}</span>
              </div>
              <div className="flex justify-between">
                <span>Level</span>
                <span className="font-medium text-slate-900 dark:text-white">{config.experienceLevel}</span>
              </div>
              <div className="flex justify-between">
                <span>Format</span>
                <span className="font-medium text-slate-900 dark:text-white">{config.interviewType}</span>
              </div>
              <div className="flex justify-between">
                <span>Difficulty / Time</span>
                <span className="font-medium font-mono-tabular text-slate-900 dark:text-white">
                  {config.difficulty} · {config.durationMinutes} min
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartInterview}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white font-semibold text-sm shadow-lg shadow-indigo-500/20 transition-all cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              Start Mock Interview
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
