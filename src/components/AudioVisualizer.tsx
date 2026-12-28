import { useEffect, useRef } from 'react';
import type { VisualizerMode } from '../lib/playback';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  className?: string;
  barCount?: number;
  mode?: VisualizerMode;
}

export function AudioVisualizer({
  analyser,
  isPlaying,
  className = '',
  barCount = 48,
  mode = 'bars',
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothLevelsRef = useRef<number[]>(new Array(barCount).fill(0.06));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;
    const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const timeArray = analyser ? new Uint8Array(analyser.fftSize) : null;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const isDark = document.documentElement.classList.contains('dark');
        const accentRgb = isDark ? '75, 130, 255' : '29, 78, 216';
        const cyanRgb = isDark ? '56, 189, 248' : '14, 116, 144';
        const mutedStroke = isDark ? 'rgba(242, 242, 239, 0.2)' : 'rgba(17, 17, 16, 0.16)';

        if (analyser && dataArray && isPlaying && !prefersReduced) {
          analyser.getByteFrequencyData(dataArray);
          if (timeArray && mode === 'wave') {
            analyser.getByteTimeDomainData(timeArray);
          }
        }

        let hasLiveEnergy = false;
        if (dataArray && isPlaying) {
          for (let j = 0; j < Math.min(dataArray.length, 48); j++) {
            if (dataArray[j] > 2) {
              hasLiveEnergy = true;
              break;
            }
          }
        }

        const nowSec = performance.now() / 1000;

        if (mode === 'wave') {
          const midY = height / 2;
          const samples = 80;
          const grad = ctx.createLinearGradient(0, 0, width, 0);
          grad.addColorStop(0, `rgba(${accentRgb}, ${isPlaying ? 0.85 : 0.28})`);
          grad.addColorStop(0.55, `rgba(${cyanRgb}, ${isPlaying ? 0.9 : 0.24})`);
          grad.addColorStop(1, `rgba(${accentRgb}, ${isPlaying ? 0.85 : 0.28})`);

          // Secondary soft harmonic fill wave
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const t = i / samples;
            const x = t * width;
            const envelope = Math.sin(t * Math.PI);
            let amp = 0;
            if (isPlaying && !prefersReduced) {
              if (analyser && timeArray && hasLiveEnergy) {
                const idx = Math.floor(t * (timeArray.length - 1));
                const normalized = (timeArray[idx] - 128) / 128;
                amp = normalized * (height * 0.44) * (0.4 + 0.6 * envelope);
              } else {
                amp =
                  (Math.sin(t * 10 + nowSec * 3.1) * 0.5 +
                    Math.sin(t * 18 - nowSec * 2.2) * 0.35 +
                    Math.cos(t * 5 + nowSec * 1.4) * 0.15) *
                  (height * 0.24) *
                  envelope;
              }
            }
            const y = midY + amp;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          ctx.strokeStyle = grad;
          ctx.lineWidth = isPlaying ? 2.5 : 1.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Subtle mirrored echo line
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const t = i / samples;
            const x = t * width;
            const envelope = Math.sin(t * Math.PI);
            let amp = 0;
            if (isPlaying && !prefersReduced) {
              if (analyser && timeArray && hasLiveEnergy) {
                const idx = Math.floor(t * (timeArray.length - 1));
                const normalized = (timeArray[idx] - 128) / 128;
                amp = -normalized * (height * 0.26) * envelope;
              } else {
                amp =
                  Math.sin(t * 12 - nowSec * 2.5) * (height * 0.14) * envelope;
              }
            }
            const y = midY + amp;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = isPlaying ? `rgba(${accentRgb}, 0.26)` : mutedStroke;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        } else {
          const gap = 3;
          const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
          const levels = smoothLevelsRef.current;
          if (levels.length !== barCount) {
            smoothLevelsRef.current = new Array(barCount).fill(0.06);
          }

          for (let i = 0; i < barCount; i++) {
            let target = 0.08;
            if (isPlaying && !prefersReduced) {
              if (analyser && dataArray && hasLiveEnergy) {
                const pos = mode === 'mirror' ? Math.abs((i - (barCount - 1) / 2) / ((barCount - 1) / 2)) : i / barCount;
                const binStart = Math.floor(pos * (dataArray.length * 0.68));
                const binEnd = Math.max(binStart + 1, Math.floor((pos + 1 / barCount) * (dataArray.length * 0.68)));
                let sum = 0;
                for (let b = binStart; b < binEnd; b++) {
                  sum += dataArray[b] || 0;
                }
                const avg = sum / ((binEnd - binStart) * 255);
                target = Math.max(0.08, Math.min(1, avg * 1.22));
              } else {
                const centerWeight =
                  mode === 'mirror'
                    ? 1 - Math.abs((i - (barCount - 1) / 2) / ((barCount - 1) / 2)) * 0.65
                    : 1;
                const wave =
                  0.55 * Math.abs(Math.sin(nowSec * 2.1 + i * 0.34)) +
                  0.45 * Math.abs(Math.cos(nowSec * 1.35 - i * 0.21));
                target = (0.14 + 0.38 * wave) * centerWeight;
              }
            }

            levels[i] = levels[i] + (target - levels[i]) * (isPlaying ? 0.22 : 0.12);
            const rawHeight = Math.max(3, levels[i] * height);
            const x = i * (barWidth + gap);
            const y = mode === 'mirror' ? (height - rawHeight) / 2 : height - rawHeight;

            if (isPlaying && levels[i] > 0.22) {
              const alpha = Math.min(0.95, 0.45 + levels[i] * 0.55);
              ctx.fillStyle =
                mode === 'mirror' && i % 2 === 1
                  ? `rgba(${cyanRgb}, ${alpha * 0.9})`
                  : `rgba(${accentRgb}, ${alpha})`;
            } else if (isPlaying) {
              ctx.fillStyle = mutedStroke;
            } else {
              ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(17, 17, 16, 0.11)';
            }

            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, rawHeight, barWidth / 2);
            ctx.fill();
          }
        }
      }

      if (isPlaying && !prefersReduced) {
        frameId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [analyser, isPlaying, barCount, mode]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="audio-visualizer"
      data-mode={mode}
      className={`block w-full ${className}`}
      aria-label={`Audio ${mode} visualizer`}
    />
  );
}
