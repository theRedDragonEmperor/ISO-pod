import { useUi } from '@/state/ui';

/** Click-wheel piezo sound automatically runs in Retro iPod mode and stays silent in Glassmorphism. */
export function isClickSoundEnabled(): boolean {
  return useUi.getState().uiMode === 'retro';
}

/** Subtle vibration haptics run automatically in Retro iPod mode on supported devices (Android). */
export function isHapticsEnabled(): boolean {
  return useUi.getState().uiMode === 'retro';
}

let piezoCtx: AudioContext | null = null;
let lastTickAt = 0;

function getPiezoContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    piezoCtx ??= new AudioCtx();
    if (piezoCtx.state === 'suspended') {
      void piezoCtx.resume().catch(() => {});
    }
    return piezoCtx;
  } catch {
    return null;
  }
}

/** Plays an authentic short iPod piezo click (throttled so wheel scrolling feels crisp, never harsh). */
export function playClickTick(kind: 'tick' | 'tap' | 'swipe' = 'tick'): void {
  if (!isClickSoundEnabled()) return;
  const nowMs = Date.now();
  const minGap = kind === 'tick' ? 32 : 45;
  if (nowMs - lastTickAt < minGap) return;
  lastTickAt = nowMs;

  const ctx = getPiezoContext();
  if (!ctx || ctx.state !== 'running') return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (kind === 'tap') {
      osc.frequency.setValueAtTime(2200, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.022);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.028);
    } else if (kind === 'swipe') {
      osc.frequency.setValueAtTime(1800, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.025);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.065, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.03);
    } else {
      osc.frequency.setValueAtTime(3400, t);
      osc.frequency.exponentialRampToValueAtTime(950, t + 0.013);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.075, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.018);
    }
  } catch {
    // Ignore audio synthesis failures on restricted devices.
  }
}

/** Triggers a subtle haptic pulse on supported devices (Android Chrome / PWA; safe no-op on iOS & Windows). */
export function triggerHaptic(kind: 'tick' | 'tap' | 'swipe' = 'tap'): void {
  if (!isHapticsEnabled() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(kind === 'tick' ? 5 : kind === 'swipe' ? 14 : 9);
  } catch {
    // Ignore vibrate rejections when not triggered by a user gesture.
  }
}

/** Fires both tactile feedback channels when Retro iPod mode is active. */
export function triggerTactileFeedback(kind: 'tick' | 'tap' | 'swipe' = 'tap'): void {
  triggerHaptic(kind);
  playClickTick(kind);
}
