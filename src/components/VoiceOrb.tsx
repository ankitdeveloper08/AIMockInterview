import { useEffect, useState } from 'react';
import type { VoiceOrbState } from '../types/interview';

interface VoiceOrbProps {
  state: VoiceOrbState;
  analyser?: AnalyserNode | null;
  micLevel?: number;
  size?: 'sm' | 'lg';
  onClick?: () => void;
}

const STATE_META: Record<VoiceOrbState, { label: string; sublabel: string }> = {
  idle: { label: 'Ready', sublabel: 'Voice engine standing by' },
  connecting: { label: 'Connecting', sublabel: 'Opening secure voice channel' },
  listening: { label: 'Listening', sublabel: 'Speak naturally when ready' },
  thinking: { label: 'Thinking', sublabel: 'Evaluating your response' },
  speaking: { label: 'Speaking', sublabel: 'Speak anytime to interrupt' },
  paused: { label: 'Paused', sublabel: 'Microphone and audio paused' },
  error: { label: 'Disconnected', sublabel: 'Check connection and try again' },
};

export function VoiceOrb({ state, analyser, micLevel = 0, size = 'lg', onClick }: VoiceOrbProps) {
  const [energy, setEnergy] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const tick = () => {
      if (analyser && data && (state === 'speaking' || state === 'listening')) {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / (data.length * 255);
        const blended = Math.max(avg * 1.65, state === 'listening' ? micLevel * 0.9 : 0);
        setEnergy((prev) => prev + (Math.min(1, blended) - prev) * 0.25);
      } else {
        setEnergy((prev) => prev * 0.88);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, micLevel, state]);

  const isSmall = size === 'sm';
  const dim = isSmall ? 180 : 256;
  const scale = 1 + energy * (state === 'speaking' ? 0.16 : state === 'listening' ? 0.12 : 0.03);
  const auraOpacity =
    state === 'paused' || state === 'error'
      ? 0.22
      : state === 'speaking'
        ? 0.65 + energy * 0.3
        : state === 'listening'
          ? 0.52 + energy * 0.3
          : state === 'thinking' || state === 'connecting'
            ? 0.58
            : 0.42;

  const coreGradient =
    state === 'error'
      ? 'radial-gradient(circle at 32% 28%, #fb7185 0%, #be123c 48%, #4c0519 100%)'
      : state === 'paused'
        ? 'radial-gradient(circle at 32% 28%, #94a3b8 0%, #475569 52%, #1e293b 100%)'
        : state === 'listening'
          ? 'radial-gradient(circle at 30% 25%, #67e8f9 0%, #3b82f6 38%, #4f46e5 70%, #312e81 100%)'
          : state === 'speaking'
            ? 'radial-gradient(circle at 28% 26%, #c4b5fd 0%, #818cf8 32%, #6366f1 58%, #4c1d95 100%)'
            : 'radial-gradient(circle at 30% 25%, #93c5fd 0%, #4f46e5 44%, #6d28d9 78%, #1e1b4b 100%)';

  const outerGlow =
    state === 'error'
      ? 'rgba(225, 29, 72, 0.38)'
      : state === 'paused'
        ? 'rgba(100, 116, 139, 0.24)'
        : state === 'listening'
          ? 'rgba(59, 130, 246, 0.55)'
          : state === 'speaking'
            ? 'rgba(139, 92, 246, 0.62)'
            : 'rgba(99, 102, 241, 0.45)';

  const meta = STATE_META[state];

  return (
    <div className="flex flex-col items-center gap-6 select-none">
      <button
        type="button"
        onClick={onClick}
        aria-label={`Voice orb: ${meta.label}`}
        className="relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-full cursor-pointer"
        style={{ width: dim + 76, height: dim + 76 }}
      >
        {/* Ambient blurred blue-purple halo */}
        <div
          className="absolute inset-0 rounded-full transition-opacity duration-300 pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${outerGlow} 0%, rgba(124,58,237,0.18) 42%, transparent 72%)`,
            filter: 'blur(34px)',
            opacity: auraOpacity,
            transform: `scale(${1 + energy * 0.25})`,
          }}
        />

        {/* Animated ripple rings during speaking or listening */}
        {(state === 'speaking' || state === 'listening') && (
          <>
            <span
              className="absolute rounded-full border border-indigo-400/35 dark:border-indigo-300/30 animate-pulse-ring pointer-events-none"
              style={{ width: dim, height: dim }}
            />
            <span
              className="absolute rounded-full border border-purple-400/30 dark:border-purple-300/25 animate-pulse-ring pointer-events-none"
              style={{ width: dim, height: dim, animationDelay: '0.9s' }}
            />
          </>
        )}

        {/* Orbital shimmer ring */}
        <div
          className={`absolute rounded-full pointer-events-none ${
            state === 'thinking' || state === 'connecting'
              ? 'animate-orb-rotate'
              : state === 'speaking'
                ? 'animate-orb-rotate-reverse'
                : ''
          }`}
          style={{
            width: dim + 28,
            height: dim + 28,
            background:
              state === 'paused' || state === 'error'
                ? 'transparent'
                : 'conic-gradient(from 0deg, rgba(59,130,246,0.65), rgba(139,92,246,0.1), rgba(168,85,247,0.72), rgba(56,189,248,0.15), rgba(59,130,246,0.65))',
            WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
            opacity: state === 'thinking' || state === 'connecting' ? 0.95 : state === 'speaking' ? 0.85 : 0.45,
          }}
        />

        {/* Core glowing sphere */}
        <div
          className={`relative rounded-full overflow-hidden transition-transform duration-100 ease-out ${
            state !== 'paused' && state !== 'error' ? 'animate-orb-float' : ''
          }`}
          style={{
            width: dim,
            height: dim,
            background: coreGradient,
            transform: `scale(${scale})`,
            boxShadow: `inset 0 18px 42px rgba(255,255,255,0.28), inset 0 -24px 48px rgba(15,23,42,0.52), 0 0 60px ${outerGlow}`,
          }}
        >
          {/* Internal fluid light layers */}
          <div
            className="absolute inset-0 animate-orb-rotate opacity-70 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 24% 35%, rgba(96,165,250,0.75) 0%, transparent 48%), radial-gradient(circle at 76% 68%, rgba(192,132,252,0.72) 0%, transparent 50%)',
              mixBlendMode: 'screen',
            }}
          />
          <div
            className="absolute inset-3 rounded-full animate-orb-rotate-reverse opacity-50 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 65% 25%, rgba(255,255,255,0.55) 0%, transparent 38%), radial-gradient(circle at 30% 78%, rgba(56,189,248,0.45) 0%, transparent 45%)',
              mixBlendMode: 'overlay',
            }}
          />
          {/* Subtle glass specular highlight */}
          <div
            className="absolute top-[10%] left-[18%] w-[46%] h-[28%] rounded-full pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 100%)',
              filter: 'blur(6px)',
            }}
          />
        </div>
      </button>

      {!isSmall && (
        <div className="text-center">
          <p className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">{meta.label}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{meta.sublabel}</p>
        </div>
      )}
    </div>
  );
}
