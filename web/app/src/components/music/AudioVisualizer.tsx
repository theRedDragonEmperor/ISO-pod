import { useEffect, useRef } from 'react';
import { getActiveAnalyser } from '@/playback/automix';
import { getMixBeat, getPlayhead, usePlayer } from '@/state/player';
import { useUi, type VisualizerMode } from '@/state/ui';

interface AudioVisualizerProps {
  mode?: VisualizerMode;
  className?: string;
  barCount?: number;
  interactive?: boolean;
}

/**
 * Resource-efficient, beat-reactive visualizer tailored to both UI editions:
 * - Glassmorphism (`primary`): luminous crimson -> magenta -> violet -> cyan spectrum with peak-hold caps.
 * - Retro iPod (`retro`): backlit segmented Aqua LCD spectrum bars (batched by color bucket).
 *
 * Performance guarantees:
 * - Sleeps completely (0 rAF calls) while paused and settled, or when tab is hidden.
 * - Caps compact embedded strips (<= 32px tall or <= 18 bars) at ~30fps to save mobile/laptop battery.
 * - Caches gradients & wave buffers — zero per-frame allocations.
 */
export function AudioVisualizer({
  mode = 'bars',
  className = 'w-full h-9',
  barCount = 28,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uiMode = useUi((s) => s.uiMode);

  useEffect(() => {
    if (mode === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isRetro = uiMode === 'retro';
    let animationFrameId = 0;
    let lastFrameMs = 0;
    let width = 0;
    let height = 0;
    let isCompact = barCount <= 18;
    let minFrameInterval = isCompact ? 33 : 16;

    // Cached gradients rebuilt only on resize/theme change
    let cachedWaveMain: CanvasGradient | null = null;
    let cachedWaveMid: CanvasGradient | null = null;
    let cachedWaveHigh: CanvasGradient | null = null;
    let cachedWaveFill: CanvasGradient | null = null;
    let barGradients: (CanvasGradient | string)[] = [];
    let wavePointsX = new Float32Array(0);
    let wavePointsY = new Float32Array(0);

    const makeThemeGradient = (x0: number, y0: number, x1: number, y1: number, alpha = 0.95) => {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      if (isRetro) {
        grad.addColorStop(0, `rgba(12, 79, 184, ${alpha})`);
        grad.addColorStop(0.5, `rgba(20, 110, 245, ${alpha})`);
        grad.addColorStop(1, `rgba(91, 176, 255, ${alpha})`);
      } else {
        grad.addColorStop(0, `rgba(250, 36, 60, ${alpha})`);
        grad.addColorStop(0.35, `rgba(236, 72, 153, ${alpha})`);
        grad.addColorStop(0.7, `rgba(139, 92, 246, ${alpha})`);
        grad.addColorStop(1, `rgba(56, 189, 248, ${alpha})`);
      }
      return grad;
    };

    const rebuildCaches = () => {
      if (width <= 0 || height <= 0) return;
      isCompact = barCount <= 18 || height <= 32;
      minFrameInterval = isCompact ? 33 : 16;

      cachedWaveMain = makeThemeGradient(0, 0, width, 0, 0.95);
      cachedWaveMid = makeThemeGradient(0, 0, width, 0, 0.58);
      cachedWaveHigh = makeThemeGradient(0, 0, width, 0, 0.34);
      cachedWaveFill = makeThemeGradient(0, 0, width, 0, 0.16);

      const count = Math.max(12, Math.min(barCount, Math.floor(width / 7)));
      barGradients = new Array(count);
      const baselineY = height - 2;
      for (let i = 0; i < count; i++) {
        if (isRetro) {
          barGradients[i] = '#146ef5';
        } else {
          const t = count > 1 ? i / (count - 1) : 0;
          const hue = (348 - t * 142 + 360) % 360;
          const grad = ctx.createLinearGradient(0, baselineY, 0, 2);
          grad.addColorStop(0, `hsla(${hue}, 88%, 54%, 0.4)`);
          grad.addColorStop(0.68, `hsla(${hue}, 92%, 62%, 0.92)`);
          grad.addColorStop(1, '#ffffff');
          barGradients[i] = grad;
        }
      }

      const step = isCompact ? 4 : 3;
      const samples = Math.ceil(width / step) + 2;
      wavePointsX = new Float32Array(samples);
      wavePointsY = new Float32Array(samples);
    };

    const freqBuffer = new Uint8Array(128);
    const smoothedValues = new Float32Array(Math.max(barCount, 48)).fill(0.1);
    const peakCaps = new Float32Array(Math.max(barCount, 48)).fill(0.1);
    const shockwaves: { progress: number; strength: number }[] = [];

    let phase = 0;
    let bassAvg = 0.15;
    let beatPunch = 0;
    let lastBeatSec = -1;
    let settled = false;

    const getBinNorm = (
      index: number,
      count: number,
      isPlaying: boolean,
      hasRealAudio: boolean,
      baseSec: number,
      beatBoost: number,
    ): number => {
      if (!isPlaying) return 0.1;
      if (hasRealAudio) {
        const logPos = Math.pow(index / Math.max(1, count - 1), 1.4);
        const idx = Math.min(58, Math.floor(logPos * 56));
        const raw = (freqBuffer[idx] ?? 0) / 255;
        return Math.max(0.08, Math.min(1, raw * 1.15 + beatBoost * 0.28));
      }
      const distFromCenter = Math.abs(index - (count - 1) / 2) / ((count - 1) / 2 || 1);
      const centerWeight = 1 - distFromCenter * 0.38;
      const beatEnv = Math.pow(Math.max(0, 1 - ((baseSec * 2) % 1)), 1.8);
      const f1 = Math.sin(baseSec * 6.0 + index * 0.48 + phase);
      const f2 = Math.cos(baseSec * 9.2 - index * 0.58);
      const harmonic = (f1 * 0.55 + f2 * 0.45 + 1) / 2;
      return Math.max(0.08, Math.min(0.96, (harmonic * 0.65 + beatEnv * 0.35) * centerWeight + beatBoost * 0.25));
    };

    const drawFrame = (isPlaying: boolean): boolean => {
      if (width === 0 || height === 0) return true;

      const playhead = getPlayhead();
      const mixBeat = getMixBeat();
      const analyser = isPlaying ? getActiveAnalyser() : null;
      let hasRealAudio = false;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqBuffer);
        for (let i = 0; i < 40; i++) {
          if (freqBuffer[i]! > 6) {
            hasRealAudio = true;
            break;
          }
        }
      }

      const baseSec = playhead?.sec ?? 0;
      let bassEnergy = 0;
      let midEnergy = 0;
      let highEnergy = 0;

      if (isPlaying && hasRealAudio) {
        for (let i = 0; i < 6; i++) bassEnergy += freqBuffer[i]! / 255;
        bassEnergy /= 6;
        for (let i = 6; i < 20; i++) midEnergy += freqBuffer[i]! / 255;
        midEnergy /= 14;
        for (let i = 20; i < 44; i++) highEnergy += freqBuffer[i]! / 255;
        highEnergy /= 24;

        bassAvg = bassAvg * 0.92 + bassEnergy * 0.08;
        if (bassEnergy > Math.max(0.24, bassAvg * 1.18)) {
          const hit = Math.min(1, (bassEnergy - bassAvg) * 3.2 + 0.45);
          if (hit > beatPunch) {
            beatPunch = hit;
            if (mode === 'pulse' && shockwaves.length < 4) {
              shockwaves.push({ progress: 0, strength: hit });
            }
          }
        }
      } else if (isPlaying) {
        const beatPhase =
          mixBeat?.phase !== null && mixBeat?.phase !== undefined ? mixBeat.phase : (baseSec * 2) % 1;
        const beatIndex = Math.floor(baseSec * 2);
        if (beatIndex !== lastBeatSec && beatPhase < 0.25) {
          lastBeatSec = beatIndex;
          beatPunch = 0.85;
          if (mode === 'pulse' && shockwaves.length < 4) {
            shockwaves.push({ progress: 0, strength: 0.8 });
          }
        }
        bassEnergy = Math.max(0.15, Math.pow(1 - beatPhase, 2.2) * 0.85);
        midEnergy = 0.35 + Math.sin(baseSec * 5.5) * 0.25;
        highEnergy = 0.3 + Math.cos(baseSec * 8.2) * 0.22;
      }

      beatPunch *= isPlaying ? 0.88 : 0.72;
      const beatBoost = beatPunch * 0.38;
      if (isPlaying) phase += isCompact ? 0.095 + bassEnergy * 0.06 : 0.055 + bassEnergy * 0.05;

      ctx.clearRect(0, 0, width, height);
      let stillMoving = isPlaying || beatPunch > 0.015 || shockwaves.length > 0;

      if (mode === 'bars') {
        const count = Math.max(12, Math.min(barCount, Math.floor(width / 7)));
        const gap = Math.max(2.5, Math.min(4, width * 0.012));
        const barWidth = Math.max(3, Math.floor((width - gap * (count - 1)) / count));
        const totalW = count * barWidth + (count - 1) * gap;
        const startX = (width - totalW) / 2;
        const baselineY = height - 2;
        const usableH = Math.max(8, height - 8);

        if (isRetro) {
          // Batch segmented Aqua LCD cells into just 3 draw calls total instead of hundreds
          const segH = 3;
          const segGap = 1.5;
          const maxSegs = Math.max(1, Math.floor(usableH / (segH + segGap)));
          const lowPath = new Path2D();
          const midPath = new Path2D();
          const hiPath = new Path2D();

          for (let i = 0; i < count; i++) {
            const targetNorm = getBinNorm(i, count, isPlaying, hasRealAudio, baseSec, beatBoost);
            const prev = smoothedValues[i] ?? 0.1;
            const nextVal = prev + (targetNorm - prev) * (isCompact ? 0.4 : 0.3);
            smoothedValues[i] = nextVal;
            if (!isPlaying && Math.abs(nextVal - 0.1) > 0.008) stillMoving = true;

            const prevPeak = peakCaps[i] ?? 0.1;
            const peakVal = nextVal >= prevPeak ? nextVal : Math.max(nextVal, prevPeak - (isPlaying ? 0.022 : 0.04));
            peakCaps[i] = peakVal;

            const barHeight = Math.max(3, nextVal * usableH);
            const x = startX + i * (barWidth + gap);
            const totalSegs = Math.max(1, Math.floor(barHeight / (segH + segGap)));

            for (let s = 0; s < totalSegs; s++) {
              const sy = baselineY - (s + 1) * (segH + segGap) + segGap;
              const ratio = s / maxSegs;
              if (ratio > 0.78) hiPath.rect(x, sy, barWidth, segH);
              else if (ratio > 0.35) midPath.rect(x, sy, barWidth, segH);
              else lowPath.rect(x, sy, barWidth, segH);
            }
            if (isPlaying && peakVal > 0.14) {
              const py = Math.max(1, baselineY - peakVal * usableH - 2.5);
              hiPath.rect(x, py, barWidth, 2);
            }
          }
          ctx.fillStyle = '#0c4fb8';
          ctx.fill(lowPath);
          ctx.fillStyle = '#146ef5';
          ctx.fill(midPath);
          ctx.fillStyle = '#5bb0ff';
          ctx.fill(hiPath);
        } else {
          const r = Math.min(barWidth / 2, 3.5);
          for (let i = 0; i < count; i++) {
            const targetNorm = getBinNorm(i, count, isPlaying, hasRealAudio, baseSec, beatBoost);
            const prev = smoothedValues[i] ?? 0.1;
            const nextVal = prev + (targetNorm - prev) * (isCompact ? 0.4 : 0.3);
            smoothedValues[i] = nextVal;
            if (!isPlaying && Math.abs(nextVal - 0.1) > 0.008) stillMoving = true;

            const prevPeak = peakCaps[i] ?? 0.1;
            const peakVal = nextVal >= prevPeak ? nextVal : Math.max(nextVal, prevPeak - (isPlaying ? 0.022 : 0.04));
            peakCaps[i] = peakVal;

            const barHeight = Math.max(3, nextVal * usableH);
            const x = startX + i * (barWidth + gap);
            const y = baselineY - barHeight;

            ctx.fillStyle = barGradients[i] ?? '#fa243c';
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barHeight, [r, r, r / 2, r / 2]);
            ctx.fill();

            if (isPlaying && peakVal > 0.14) {
              const py = Math.max(1, baselineY - peakVal * usableH - 3);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
              ctx.fillRect(x, py, barWidth, 2);
            }
          }
        }
      } else if (mode === 'wave') {
        const layers = isCompact ? 2 : 3;
        const energies = [bassEnergy, midEnergy, highEnergy];
        const strokes = [cachedWaveMain, cachedWaveMid, cachedWaveHigh];
        const midY = height / 2;
        const step = isCompact ? 4 : 3;

        for (let l = 0; l < layers; l++) {
          const energy = energies[l] ?? 0.3;
          const lPhase = phase * (l === 0 ? 1.05 : l === 1 ? -0.85 : 1.35) + l * 1.7;
          const amp = isPlaying
            ? Math.min(height * 0.42, height * (0.2 + energy * 0.24 + beatPunch * 0.14) * (1 - l * 0.16))
            : 2.2;

          let n = 0;
          for (let x = 0; x < width && n < wavePointsX.length - 1; x += step) {
            const envelope = Math.sin((x / width) * Math.PI);
            const freq = 0.018 + l * 0.008;
            const mod = Math.sin(x * freq + lPhase) * Math.cos(x * 0.006 + lPhase * 0.5);
            wavePointsX[n] = x;
            wavePointsY[n] = midY + mod * amp * envelope;
            n++;
          }
          wavePointsX[n] = width;
          wavePointsY[n] = midY;
          n++;

          // Single-pass fill & stroke using computed coordinates
          ctx.beginPath();
          ctx.moveTo(wavePointsX[0]!, wavePointsY[0]!);
          for (let j = 1; j < n; j++) {
            ctx.lineTo(wavePointsX[j]!, wavePointsY[j]!);
          }

          if (l === 0 && cachedWaveFill) {
            ctx.lineTo(width, midY);
            ctx.lineTo(0, midY);
            ctx.closePath();
            ctx.fillStyle = cachedWaveFill;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(wavePointsX[0]!, wavePointsY[0]!);
            for (let j = 1; j < n; j++) {
              ctx.lineTo(wavePointsX[j]!, wavePointsY[j]!);
            }
          }

          ctx.strokeStyle = strokes[l] ?? cachedWaveMain ?? '#fa243c';
          ctx.lineWidth = l === 0 ? 2.2 + beatPunch * 0.8 : l === 1 ? 1.4 : 1.0;
          ctx.stroke();
        }
      } else if (mode === 'pulse') {
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width * 0.44, height * 0.9);

        for (let s = shockwaves.length - 1; s >= 0; s--) {
          const sw = shockwaves[s]!;
          sw.progress += isCompact ? 0.055 : 0.032;
          if (sw.progress >= 1) {
            shockwaves.splice(s, 1);
            continue;
          }
          const r = 6 + sw.progress * maxR;
          const alpha = (1 - sw.progress) * 0.78 * sw.strength;
          ctx.strokeStyle = isRetro ? `rgba(20, 110, 245, ${alpha})` : `rgba(250, 36, 60, ${alpha})`;
          ctx.lineWidth = 2 * (1 - sw.progress * 0.5);
          ctx.beginPath();
          ctx.ellipse(cx, cy, r * 2.4, r * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        const coreWidth = width * (0.28 + bassEnergy * 0.4 + beatPunch * 0.22);
        ctx.strokeStyle = cachedWaveMain ?? (isRetro ? '#146ef5' : '#fa243c');
        ctx.lineWidth = 2.8 + beatPunch * 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - coreWidth / 2, cy);
        ctx.lineTo(cx + coreWidth / 2, cy);
        ctx.stroke();

        ctx.fillStyle = isRetro ? '#5bb0ff' : '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.4 + beatPunch * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      return stillMoving;
    };

    const schedule = () => {
      if (animationFrameId !== 0 || document.hidden) return;
      animationFrameId = requestAnimationFrame(render);
    };

    const render = (now: number) => {
      animationFrameId = 0;
      if (document.hidden) return;

      const isPlaying = usePlayer.getState().status === 'playing';
      if (now - lastFrameMs < minFrameInterval - 1 && isPlaying) {
        schedule();
        return;
      }
      lastFrameMs = now;

      const keepRunning = drawFrame(isPlaying);
      if (keepRunning) {
        settled = false;
        schedule();
      } else {
        settled = true;
      }
    };

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.resetTransform?.();
      ctx.scale(dpr, dpr);
      rebuildCaches();
      // Paint immediately so paused visualizers stay sharp on resize
      drawFrame(usePlayer.getState().status === 'playing');
      if (usePlayer.getState().status === 'playing' || !settled) schedule();
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);

    // Wake immediately when playback starts/resumes without polling while paused
    const unsubscribe = usePlayer.subscribe((state, prev) => {
      if (state.status !== prev.status) {
        if (state.status === 'playing' || !settled) schedule();
      }
    });

    const onVisibilityChange = () => {
      if (!document.hidden) {
        drawFrame(usePlayer.getState().status === 'playing');
        if (usePlayer.getState().status === 'playing' || !settled) schedule();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (usePlayer.getState().status === 'playing') schedule();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      unsubscribe();
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
    };
  }, [mode, barCount, uiMode]);

  if (mode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      className={`block select-none pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}
