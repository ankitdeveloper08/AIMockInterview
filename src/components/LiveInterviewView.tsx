import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  RefreshCw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { useLiveInterview } from '../hooks/useLiveInterview';
import type { InterviewConfig, TranscriptEntry, VoiceOption } from '../types/interview';
import { AudioWaveform } from './AudioWaveform';
import { VoiceOrb } from './VoiceOrb';

interface LiveInterviewViewProps {
  config: InterviewConfig;
  voices: VoiceOption[];
  onFinishInterview: (payload: {
    transcript: TranscriptEntry[];
    actualDurationSec: number;
    questionCount: number;
  }) => void;
  onChangeVoice: (voiceName: string) => void;
  onExitWithoutSave: () => void;
}

function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LiveInterviewView({
  config,
  voices,
  onFinishInterview,
  onChangeVoice,
  onExitWithoutSave,
}: LiveInterviewViewProps) {
  const interview = useLiveInterview(config);
  const [showTranscript, setShowTranscript] = useState(true);
  const [typedText, setTypedText] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const startedRef = useRef(false);
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);

  const effectiveRole =
    config.role === 'Custom role'
      ? config.customRole.trim() || 'Software Engineer'
      : config.role;

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      void interview.startSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const container = transcriptContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [interview.transcript.length, interview.interimCandidate, interview.interimInterviewer]);

  const plannedTotalSec = config.durationMinutes * 60;
  const remainingSec = Math.max(0, plannedTotalSec - interview.elapsedSec);
  const activeAnalyser =
    interview.orbState === 'speaking' ? interview.outputAnalyser : interview.inputAnalyser;

  const handleEndAndEvaluate = () => {
    const finalTranscript = [...interview.transcript];
    if (interview.interimCandidate.trim()) {
      finalTranscript.push({
        id: `c_final_${Date.now()}`,
        speaker: 'candidate',
        text: interview.interimCandidate.trim(),
        timestampSec: interview.elapsedSec,
      });
    }
    if (interview.interimInterviewer.trim()) {
      finalTranscript.push({
        id: `i_final_${Date.now()}`,
        speaker: 'interviewer',
        text: interview.interimInterviewer.trim(),
        timestampSec: interview.elapsedSec,
      });
    }
    interview.endSession();
    onFinishInterview({
      transcript: finalTranscript,
      actualDurationSec: interview.elapsedSec,
      questionCount: Math.max(1, interview.questionCount),
    });
  };

  const handleSendText = () => {
    if (!typedText.trim()) return;
    interview.sendTextMessage(typedText);
    setTypedText('');
  };

  const statusText =
    interview.connectionStatus === 'connected'
      ? 'Live'
      : interview.connectionStatus === 'reconnecting'
        ? 'Reconnecting'
        : interview.connectionStatus === 'connecting'
          ? 'Connecting'
          : interview.connectionStatus === 'error'
            ? 'Disconnected'
            : 'Ready';

  const statusColor =
    interview.connectionStatus === 'connected'
      ? 'bg-emerald-500'
      : interview.connectionStatus === 'error'
        ? 'bg-rose-500'
        : 'bg-amber-500';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Top Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className={`w-2 h-2 rounded-full ${statusColor} shrink-0`} aria-hidden="true" />
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
              {effectiveRole}
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
              {statusText}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {config.interviewType} · {config.difficulty} · {config.experienceLevel}
          </p>
        </div>

        <div className="flex items-center gap-6 font-mono-tabular text-sm">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-2 font-sans">Question</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {Math.max(1, interview.questionCount)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-2 font-sans">Elapsed</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatTime(interview.elapsedSec)}
            </span>
            <span className="text-xs text-slate-400 ml-1">
              / {formatTime(plannedTotalSec)}
            </span>
          </div>
          <div className="hidden sm:block">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-2 font-sans">Remaining</span>
            <span className={remainingSec < 60 ? 'font-semibold text-amber-500' : 'text-slate-700 dark:text-slate-300'}>
              {formatTime(remainingSec)}
            </span>
          </div>
        </div>
      </div>

      {/* Error / Permission Notices */}
      {(interview.errorMessage || interview.micPermissionError) && (
        <div className="mt-4 space-y-2">
          {interview.errorMessage && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{interview.errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void interview.startSession(config.voiceName, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-500 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}
          {interview.micPermissionError && (
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
              <MicOff className="w-4 h-4 shrink-0" />
              <span>{interview.micPermissionError}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Split Stage: Voice Orb + Live Transcript */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 py-6 items-stretch min-h-0 lg:h-[calc(100vh-15rem)] lg:min-h-[420px] lg:max-h-[620px]">
        {/* Voice Orb Centerpiece */}
        <div
          className={`${
            showTranscript ? 'lg:col-span-7' : 'lg:col-span-12'
          } glass-panel rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-between relative overflow-hidden h-full min-h-[420px]`}
        >
          <div
            className="absolute inset-0 pointer-events-none opacity-60 dark:opacity-70"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(59,130,246,0.14) 0%, rgba(124,58,237,0.12) 38%, transparent 72%)',
            }}
          />

          <div className="w-full flex items-center justify-between relative z-10 text-xs text-slate-500 dark:text-slate-400">
            <span>Interviewer: Ankit</span>
            <label className="inline-flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5" />
              <select
                aria-label="Select AI voice"
                value={config.voiceName}
                onChange={(e) => {
                  const next = e.target.value;
                  onChangeVoice(next);
                  void interview.switchVoice(next);
                }}
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id} className="bg-white dark:bg-slate-900">
                    {v.displayName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="relative z-10 my-4 flex flex-col items-center gap-6 w-full">
            <VoiceOrb
              state={interview.orbState}
              analyser={activeAnalyser}
              micLevel={interview.micLevel}
              size="lg"
              onClick={() => {
                if (interview.orbState === 'speaking') {
                  interview.interruptAi();
                } else {
                  interview.toggleMute();
                }
              }}
            />
            <AudioWaveform
              analyser={activeAnalyser}
              state={interview.orbState}
              micLevel={interview.micLevel}
            />
          </div>

          <p className="relative z-10 text-xs text-slate-500 dark:text-slate-400 text-center">
            {interview.orbState === 'speaking'
              ? 'Speak naturally anytime to interrupt, or click the orb.'
              : interview.isMuted
                ? 'Your microphone is muted. Unmute to answer aloud.'
                : 'Just speak — Ankit detects pauses automatically.'}
          </p>
        </div>

        {/* Live Transcript Side Panel */}
        {showTranscript && (
          <aside className="lg:col-span-5 glass-panel rounded-3xl flex flex-col h-full min-h-[420px] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Live Transcript
              </h2>
              <button
                type="button"
                aria-label="Hide transcript"
                onClick={() => setShowTranscript(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              ref={transcriptContainerRef}
              className="flex-1 min-h-0 h-full overflow-y-scroll custom-scrollbar px-5 py-4 pr-3 space-y-4"
              role="log"
              aria-live="polite"
            >
              {interview.transcript.length === 0 &&
                !interview.interimInterviewer &&
                !interview.interimCandidate && (
                  <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-12">
                    Your live conversation will appear here as Ankit greets you.
                  </p>
                )}

              {interview.transcript.map((entry) => (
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
                      {formatTime(entry.timestampSec)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {entry.text}
                  </p>
                </div>
              ))}

              {interview.interimInterviewer && (
                <div className="space-y-1 opacity-85">
                  <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    Ankit (Speaking...)
                  </span>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {interview.interimInterviewer}
                  </p>
                </div>
              )}

              {interview.interimCandidate && (
                <div className="space-y-1 opacity-85">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    You (Speaking...)
                  </span>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {interview.interimCandidate}
                  </p>
                </div>
              )}

            </div>

            {/* Optional typed response fallback */}
            <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Type a message or follow-up..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!typedText.trim() || interview.connectionStatus !== 'connected'}
                  className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Control Dock */}
      <div className="pt-2 pb-4 flex flex-col items-center gap-3">
        {confirmEnd && (
          <div className="glass-panel rounded-2xl px-5 py-3 flex flex-wrap items-center justify-center gap-4 text-sm">
            <span className="text-slate-700 dark:text-slate-200">
              End this interview and generate your performance report?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleEndAndEvaluate}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs cursor-pointer"
              >
                End & View Report
              </button>
              <button
                type="button"
                onClick={() => {
                  interview.endSession();
                  onExitWithoutSave();
                }}
                className="px-3 py-1.5 rounded-lg text-slate-500 hover:text-rose-500 text-xs cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        <div className="glass-panel rounded-2xl p-2 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={interview.toggleMute}
            className={`h-12 px-5 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
              interview.isMuted
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {interview.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {interview.isMuted ? 'Unmute' : 'Mute'}
          </button>

          <button
            type="button"
            onClick={interview.interruptAi}
            disabled={interview.orbState !== 'speaking'}
            className="h-12 px-4 rounded-xl inline-flex items-center gap-2 text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Hand className="w-4 h-4" />
            Interrupt
          </button>

          <button
            type="button"
            onClick={interview.togglePause}
            className="h-12 px-5 rounded-xl inline-flex items-center gap-2 text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {interview.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {interview.isPaused ? 'Resume' : 'Pause'}
          </button>

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className={`h-12 px-4 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
              showTranscript
                ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Transcript
          </button>

          <button
            type="button"
            onClick={() => setConfirmEnd(true)}
            className="h-12 px-5 rounded-xl inline-flex items-center gap-2 text-sm font-medium bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            End Interview
          </button>
        </div>
      </div>
    </div>
  );
}
