import { useEffect, useRef } from 'react';
import type { VoiceOrbState } from '../types/interview';

interface AudioWaveformProps {
  analyser: AnalyserNode | null;
  state: VoiceOrbState;
  micLevel?: number;
}

export function AudioWaveform({ analyser, state, micLevel = 0 }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = 44;
    const heights = new Float32Array(bars).fill(0.08);
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    let rafId = 0;
    let t = 0;

    const render = () => {
      t += 0.045;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      if (analyser && freqData && (state === 'speaking' || state === 'listening')) {
        analyser.getByteFrequencyData(freqData);
      }

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      if (state === 'paused' || state === 'error') {
        grad.addColorStop(0, 'rgba(148, 163, 184, 0.45)');
        grad.addColorStop(1, 'rgba(100, 116, 139, 0.45)');
      } else if (state === 'listening') {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
        grad.addColorStop(0.5, 'rgba(59, 130, 246, 0.95)');
        grad.addColorStop(1, 'rgba(139, 92, 246, 0.9)');
      } else {
        grad.addColorStop(0, 'rgba(59, 130, 246, 0.85)');
        grad.addColorStop(0.5, 'rgba(124, 58, 237, 0.95)');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0.85)');
      }

      const gap = width / bars;
      const barWidth = Math.max(2, gap * 0.46);
      const centerY = height / 2;

      for (let i = 0; i < bars; i++) {
        const edgeFade = Math.sin((i / (bars - 1)) * Math.PI);
        let target = 0.08 + edgeFade * 0.04;

        if (state === 'speaking' && freqData) {
          const idx = Math.floor((i / bars) * (freqData.length * 0.72));
          target = 0.1 + (freqData[idx] / 255) * 0.86 * (0.45 + 0.55 * edgeFade);
        } else if (state === 'listening' && freqData) {
          const idx = Math.floor((i / bars) * (freqData.length * 0.72));
          const live = Math.max(freqData[idx] / 255, micLevel * 0.65);
          target = 0.1 + live * 0.82 * (0.45 + 0.55 * edgeFade);
        } else if (state === 'thinking' || state === 'connecting') {
          target = 0.12 + Math.abs(Math.sin(t * 1.8 + i * 0.32)) * 0.28 * edgeFade;
        } else if (state === 'paused' || state === 'error') {
          target = 0.06;
        } else {
          target = 0.08 + Math.abs(Math.sin(t * 0.9 + i * 0.25)) * 0.12 * edgeFade;
        }

        heights[i] += (target - heights[i]) * 0.22;
        const barH = Math.max(3, heights[i] * (height - 8));
        const x = i * gap + (gap - barWidth) / 2;
        const y = centerY - barH / 2;

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, micLevel, state]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Live audio waveform"
      className="w-full max-w-md h-14 block mx-auto"
    />
  );
}
