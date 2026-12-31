import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioPlaybackQueue, MicrophoneCapture } from '../lib/audioEngine';
import { getAuthIdToken } from '../lib/firebase';
import type { InterviewConfig, TranscriptEntry, VoiceOrbState } from '../types/interview';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error' | 'ended';

interface UseLiveInterviewReturn {
  connectionStatus: ConnectionStatus;
  orbState: VoiceOrbState;
  errorMessage: string | null;
  micPermissionError: string | null;
  isMuted: boolean;
  isPaused: boolean;
  elapsedSec: number;
  questionCount: number;
  transcript: TranscriptEntry[];
  interimCandidate: string;
  interimInterviewer: string;
  micLevel: number;
  outputAnalyser: AnalyserNode | null;
  inputAnalyser: AnalyserNode | null;
  startSession: (overrideVoice?: string, isReconnect?: boolean) => Promise<void>;
  toggleMute: () => void;
  togglePause: () => void;
  interruptAi: () => void;
  sendTextMessage: (text: string) => void;
  switchVoice: (voiceName: string) => Promise<void>;
  endSession: () => void;
}

function countQuestions(entries: TranscriptEntry[]): number {
  let count = 0;
  for (const e of entries) {
    if (e.speaker === 'interviewer' && e.text.includes('?')) {
      count++;
    }
  }
  return Math.max(count, entries.some((e) => e.speaker === 'interviewer') ? 1 : 0);
}

export function useLiveInterview(config: InterviewConfig): UseLiveInterviewReturn {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [interimCandidate, setInterimCandidate] = useState('');
  const [interimInterviewer, setInterimInterviewer] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [outputAnalyser, setOutputAnalyser] = useState<AnalyserNode | null>(null);
  const [inputAnalyser, setInputAnalyser] = useState<AnalyserNode | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const playbackRef = useRef<AudioPlaybackQueue | null>(null);
  const micRef = useRef<MicrophoneCapture | null>(null);
  const configRef = useRef<InterviewConfig>(config);
  const isMutedRef = useRef(false);
  const isPausedRef = useRef(false);
  const elapsedSecRef = useRef(0);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const endedManuallyRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const aiSpeakingRef = useRef(false);
  const activeCandidateBufRef = useRef('');
  const activeInterviewerBufRef = useRef('');
  const lastCandidateVoiceAtRef = useRef(0);
  const activeVoiceRef = useRef(config.voiceName);
  const lastServerErrorRef = useRef<string | null>(null);

  useEffect(() => {
    configRef.current = config;
    activeVoiceRef.current = config.voiceName;
  }, [config]);

  const flushCandidateBuffer = useCallback(() => {
    const text = activeCandidateBufRef.current.trim();
    if (!text) return;
    activeCandidateBufRef.current = '';
    setInterimCandidate('');
    const entry: TranscriptEntry = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speaker: 'candidate',
      text,
      timestampSec: elapsedSecRef.current,
    };
    transcriptRef.current = [...transcriptRef.current, entry];
    setTranscript(transcriptRef.current);
  }, []);

  const flushInterviewerBuffer = useCallback(() => {
    const text = activeInterviewerBufRef.current.trim();
    if (!text) return;
    activeInterviewerBufRef.current = '';
    setInterimInterviewer('');
    const entry: TranscriptEntry = {
      id: `i_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speaker: 'interviewer',
      text,
      timestampSec: elapsedSecRef.current,
    };
    transcriptRef.current = [...transcriptRef.current, entry];
    setTranscript(transcriptRef.current);
  }, []);

  const teardownSocketAndMedia = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'end' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (micRef.current) {
      micRef.current.stop();
      micRef.current = null;
    }
    if (playbackRef.current) {
      playbackRef.current.destroy();
      playbackRef.current = null;
    }
    setOutputAnalyser(null);
    setInputAnalyser(null);
  }, []);

  const updateOrbState = useCallback(() => {
    if (isPausedRef.current) {
      setOrbState('paused');
      return;
    }
    if (aiSpeakingRef.current) {
      setOrbState('speaking');
      return;
    }
    if (Date.now() - lastCandidateVoiceAtRef.current < 1600 && !isMutedRef.current) {
      setOrbState('listening');
      return;
    }
    setOrbState(isMutedRef.current ? 'paused' : 'listening');
  }, []);

  const startSession = useCallback(
    async (overrideVoice?: string, isReconnect = false) => {
      endedManuallyRef.current = false;
      lastServerErrorRef.current = null;
      setErrorMessage(null);
      setMicPermissionError(null);
      setConnectionStatus(isReconnect ? 'reconnecting' : 'connecting');
      setOrbState('connecting');

      if (!isReconnect) {
        reconnectAttemptsRef.current = 0;
        elapsedSecRef.current = 0;
        setElapsedSec(0);
        transcriptRef.current = [];
        setTranscript([]);
        activeCandidateBufRef.current = '';
        activeInterviewerBufRef.current = '';
        setInterimCandidate('');
        setInterimInterviewer('');
        isMutedRef.current = false;
        isPausedRef.current = false;
        setIsMuted(false);
        setIsPaused(false);
      }

      if (overrideVoice) {
        activeVoiceRef.current = overrideVoice;
      }

      teardownSocketAndMedia();

      const idToken = await getAuthIdToken();
      if (!idToken) {
        setConnectionStatus('error');
        setOrbState('error');
        setErrorMessage('Please sign in with Google before starting a live voice interview.');
        return;
      }

      // Initialize playback queue (24kHz)
      const playback = new AudioPlaybackQueue((speaking) => {
        aiSpeakingRef.current = speaking;
        if (speaking) {
          setOrbState('speaking');
        } else if (!isPausedRef.current) {
          setOrbState(isMutedRef.current ? 'paused' : 'listening');
        }
      });
      playback.init();
      playback.setMuted(isPausedRef.current);
      playbackRef.current = playback;
      setOutputAnalyser(playback.getAnalyser());

      // Start microphone capture (16kHz PCM)
      const mic = new MicrophoneCapture((base64Pcm, rms) => {
        if (isMutedRef.current || isPausedRef.current) return;
        const clampedLevel = Math.min(1, rms * 6.5);
        setMicLevel(clampedLevel);
        if (rms > 0.025) {
          lastCandidateVoiceAtRef.current = Date.now();
          if (!aiSpeakingRef.current) {
            setOrbState('listening');
          }
        }
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'audio', data: base64Pcm }));
        }
      });

      try {
        await mic.start();
        mic.setMuted(isMutedRef.current || isPausedRef.current);
        micRef.current = mic;
        setInputAnalyser(mic.getAnalyser());
      } catch (err) {
        const msg =
          err instanceof Error && (err.name === 'NotAllowedError' || err.message.includes('Permission'))
            ? 'Microphone access was denied. Enable microphone permission in your browser settings to speak — or type answers in the transcript panel.'
            : 'No microphone detected. You can still continue by typing answers in the transcript panel.';
        setMicPermissionError(msg);
      }

      // Open WebSocket bridge
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/interview`);
      wsRef.current = ws;

      ws.onopen = () => {
        const cfg = configRef.current;
        const effectiveRole = cfg.role === 'Custom role' ? cfg.customRole.trim() || 'Software Engineer' : cfg.role;

        ws.send(
          JSON.stringify({
            type: 'auth',
            token: idToken,
            config: {
              role: effectiveRole,
              experienceLevel: cfg.experienceLevel,
              interviewType: cfg.interviewType,
              difficulty: cfg.difficulty,
              durationMinutes: cfg.durationMinutes,
              voiceName: activeVoiceRef.current || 'Zephyr',
              topics: cfg.topics,
              resumeSummary: cfg.resume?.summary,
              resumeSkills: cfg.resume?.skills,
              resumeProjects: cfg.resume?.projects,
              tailoredQuestions: cfg.resume?.tailoredQuestions,
            },
            priorTranscript: isReconnect
              ? transcriptRef.current.slice(-14).map((t) => ({ speaker: t.speaker, text: t.text }))
              : undefined,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          reconnectAttemptsRef.current = 0;
          setErrorMessage(null);
          setConnectionStatus('connected');
          setOrbState('thinking');
        } else if (msg.type === 'audio' && typeof msg.data === 'string') {
          if (!isPausedRef.current) {
            playbackRef.current?.enqueuePcmBase64(msg.data);
          }
        } else if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
          if (activeInterviewerBufRef.current.trim()) {
            flushInterviewerBuffer();
          }
          activeCandidateBufRef.current += msg.text;
          setInterimCandidate(activeCandidateBufRef.current.trim());
          lastCandidateVoiceAtRef.current = Date.now();
          if (!aiSpeakingRef.current && !isPausedRef.current) {
            setOrbState('listening');
          }
        } else if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
          if (activeCandidateBufRef.current.trim()) {
            flushCandidateBuffer();
          }
          activeInterviewerBufRef.current += msg.text;
          setInterimInterviewer(activeInterviewerBufRef.current.trim());
        } else if (msg.type === 'interrupted') {
          playbackRef.current?.interrupt();
          flushInterviewerBuffer();
          aiSpeakingRef.current = false;
          if (!isPausedRef.current) {
            setOrbState('listening');
          }
        } else if (msg.type === 'turnComplete') {
          flushCandidateBuffer();
          flushInterviewerBuffer();
          updateOrbState();
        } else if (msg.type === 'error' && typeof msg.message === 'string') {
          lastServerErrorRef.current = msg.message;
          setErrorMessage(msg.message);
          setConnectionStatus('error');
          setOrbState('error');
        } else if (msg.type === 'closed') {
          if (!endedManuallyRef.current && reconnectAttemptsRef.current < 3) {
            reconnectAttemptsRef.current += 1;
            const delay = Math.min(4000, 1000 * reconnectAttemptsRef.current);
            setConnectionStatus('reconnecting');
            setOrbState('connecting');
            reconnectTimerRef.current = window.setTimeout(() => {
              void startSession(activeVoiceRef.current, true);
            }, delay);
          } else if (!endedManuallyRef.current) {
            setConnectionStatus('error');
            setOrbState('error');
            setErrorMessage(
              lastServerErrorRef.current ||
                'Voice connection closed unexpectedly. You can resume or end the interview to view feedback.'
            );
          }
        }
      };

      ws.onerror = () => {
        if (!endedManuallyRef.current && !lastServerErrorRef.current) {
          setErrorMessage('Connection interrupted. Attempting to reconnect...');
        }
      };

      ws.onclose = (event) => {
        const fatalCodes = [4401, 4500, 4503];
        if (fatalCodes.includes(event.code)) {
          setConnectionStatus('error');
          setOrbState('error');
          if (event.reason && !lastServerErrorRef.current) {
            setErrorMessage(`Connection closed (${event.code}): ${event.reason}`);
          }
          return;
        }
        if (!endedManuallyRef.current && reconnectAttemptsRef.current < 3) {
          reconnectAttemptsRef.current += 1;
          const delay = Math.min(4000, 1200 * reconnectAttemptsRef.current);
          setConnectionStatus('reconnecting');
          setOrbState('connecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            void startSession(activeVoiceRef.current, true);
          }, delay);
        } else if (!endedManuallyRef.current) {
          setConnectionStatus('error');
          setOrbState('error');
          setErrorMessage(
            lastServerErrorRef.current ||
              `Could not establish WebSocket voice connection (code ${event.code}). Verify the app is deployed as a Web Service with GEMINI_API_KEY configured.`
          );
        }
      };
    },
    [flushCandidateBuffer, flushInterviewerBuffer, teardownSocketAndMedia, updateOrbState]
  );

  // Elapsed interview timer
  useEffect(() => {
    if (connectionStatus !== 'connected' || isPaused) return;
    const id = window.setInterval(() => {
      elapsedSecRef.current += 1;
      setElapsedSec(elapsedSecRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [connectionStatus, isPaused]);

  const toggleMute = useCallback(() => {
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setIsMuted(next);
    micRef.current?.setMuted(next || isPausedRef.current);
    if (next) setMicLevel(0);
    updateOrbState();
  }, [updateOrbState]);

  const togglePause = useCallback(() => {
    const next = !isPausedRef.current;
    isPausedRef.current = next;
    setIsPaused(next);
    micRef.current?.setMuted(next || isMutedRef.current);
    playbackRef.current?.setMuted(next);
    if (next) {
      playbackRef.current?.interrupt();
      setMicLevel(0);
      setOrbState('paused');
    } else {
      updateOrbState();
    }
  }, [updateOrbState]);

  const interruptAi = useCallback(() => {
    playbackRef.current?.interrupt();
    flushInterviewerBuffer();
    aiSpeakingRef.current = false;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
    }
    setOrbState('listening');
  }, [flushInterviewerBuffer]);

  const sendTextMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      playbackRef.current?.interrupt();
      flushInterviewerBuffer();
      const entry: TranscriptEntry = {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        speaker: 'candidate',
        text: trimmed,
        timestampSec: elapsedSecRef.current,
      };
      transcriptRef.current = [...transcriptRef.current, entry];
      setTranscript(transcriptRef.current);
      wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
      setOrbState('thinking');
    },
    [flushInterviewerBuffer]
  );

  const switchVoice = useCallback(
    async (voiceName: string) => {
      activeVoiceRef.current = voiceName;
      if (connectionStatus === 'connected' || connectionStatus === 'reconnecting') {
        flushCandidateBuffer();
        flushInterviewerBuffer();
        await startSession(voiceName, true);
      }
    },
    [connectionStatus, flushCandidateBuffer, flushInterviewerBuffer, startSession]
  );

  const endSession = useCallback(() => {
    endedManuallyRef.current = true;
    flushCandidateBuffer();
    flushInterviewerBuffer();
    teardownSocketAndMedia();
    setConnectionStatus('ended');
    setOrbState('idle');
    setMicLevel(0);
  }, [flushCandidateBuffer, flushInterviewerBuffer, teardownSocketAndMedia]);

  useEffect(() => {
    return () => {
      endedManuallyRef.current = true;
      teardownSocketAndMedia();
    };
  }, [teardownSocketAndMedia]);

  return {
    connectionStatus,
    orbState,
    errorMessage,
    micPermissionError,
    isMuted,
    isPaused,
    elapsedSec,
    questionCount: countQuestions(transcript),
    transcript,
    interimCandidate,
    interimInterviewer,
    micLevel,
    outputAnalyser,
    inputAnalyser,
    startSession,
    toggleMute,
    togglePause,
    interruptAi,
    sendTextMessage,
    switchVoice,
    endSession,
  };
}
