import { useCallback, useEffect, useRef, useState } from 'react';
import { triggerTactileFeedback } from '@/lib/haptics';
import { isIosDevice } from '@/lib/platform';
import { usePlayer } from '@/state/player';

interface UsePlayerGesturesOptions {
  enabled?: boolean;
  allowInsideButtons?: boolean;
  onSwipeUp?: () => string | void;
  onSwipeDown?: () => string | void;
}

const INTERACTIVE_SELECTOR = 'button, a, input, select, [role="slider"], [role="menu"], [data-no-gesture]';
const NO_GESTURE_SELECTOR = 'input, select, [role="slider"], [role="menu"], [data-no-gesture]';
// Leave edge gutters clear so iOS Safari swipe-back and Android gesture nav never collide with track skips.
const EDGE_GUARD_PX = 20;
const CLICK_SUPPRESS_MS = 380;

export function usePlayerGestures({
  enabled = true,
  allowInsideButtons = false,
  onSwipeUp,
  onSwipeDown,
}: UsePlayerGesturesOptions = {}) {
  const [gestureHint, setGestureHint] = useState<string | null>(null);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const hintTimerRef = useRef<number | null>(null);
  const suppressTimerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const suppressNextClickRef = useRef(false);

  const showHint = useCallback((label: string) => {
    setGestureHint(label);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setGestureHint(null), 950);
  }, []);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    };
  }, []);

  const suppressClick = () => {
    suppressNextClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = false;
    }, CLICK_SUPPRESS_MS);
  };

  const shouldIgnore = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return target.closest(allowInsideButtons ? NO_GESTURE_SELECTOR : INTERACTIVE_SELECTOR) !== null;
  };

  const beginGesture = (x: number, y: number, target: EventTarget | null, isTouch: boolean) => {
    if (!enabled || shouldIgnore(target)) {
      startRef.current = null;
      return;
    }
    if (isTouch && typeof window !== 'undefined' && (x < EDGE_GUARD_PX || x > window.innerWidth - EDGE_GUARD_PX)) {
      startRef.current = null;
      return;
    }
    startRef.current = { x, y, time: Date.now() };
  };

  const moveGesture = (x: number, y: number) => {
    const start = startRef.current;
    if (!start || !enabled) return;
    const dx = x - start.x;
    const dy = y - start.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.1 && Math.abs(dx) > 8) {
      setSwipeOffsetX(Math.max(-44, Math.min(44, dx * 0.45)));
    } else if (swipeOffsetX !== 0) {
      setSwipeOffsetX(0);
    }
  };

  const finishGesture = (x: number, y: number, allowDoubleTap: boolean) => {
    const start = startRef.current;
    startRef.current = null;
    if (swipeOffsetX !== 0) setSwipeOffsetX(0);
    if (!start || !enabled) return;

    const dx = x - start.x;
    const dy = y - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const elapsed = Date.now() - start.time;

    // Swipe gestures (horizontal: next/prev, vertical: custom callbacks)
    if (elapsed < 750 && (absX > 38 || absY > 34)) {
      if (absX > absY * 1.1 && absX > 38) {
        suppressClick();
        triggerTactileFeedback('swipe');
        if (dx < 0) {
          usePlayer.getState().next();
          showHint('Next Track');
        } else {
          usePlayer.getState().previous();
          showHint('Previous Track');
        }
        return;
      }

      if (absY > absX * 1.1 && absY > 34) {
        suppressClick();
        if (dy < 0 && onSwipeUp) {
          triggerTactileFeedback('swipe');
          const msg = onSwipeUp();
          if (msg) showHint(msg);
          return;
        }
        if (dy > 0 && onSwipeDown) {
          triggerTactileFeedback('swipe');
          const msg = onSwipeDown();
          if (msg) showHint(msg);
          return;
        }
      }
    }

    // Double-tap / double-click on non-button area toggles Play / Pause
    if (allowDoubleTap && absX < 14 && absY < 14 && elapsed < 320) {
      const now = Date.now();
      if (now - lastTapRef.current < 340) {
        lastTapRef.current = 0;
        triggerTactileFeedback('tap');
        const player = usePlayer.getState();
        const wasPlaying = player.status === 'playing' || player.status === 'buffering';
        player.togglePlay();
        showHint(wasPlaying ? 'Paused' : 'Playing');
      } else {
        lastTapRef.current = now;
      }
    }
  };

  return {
    gestureHint,
    swipeOffsetX,
    shouldSuppressClick: () => suppressNextClickRef.current,
    gestureHandlers: {
      onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
        if (e.touches.length !== 1) {
          startRef.current = null;
          setSwipeOffsetX(0);
          return;
        }
        const t = e.touches[0]!;
        beginGesture(t.clientX, t.clientY, e.target, true);
      },
      onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
        const t = e.touches[0];
        if (!t) return;
        moveGesture(t.clientX, t.clientY);
      },
      onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
        const t = e.changedTouches[0];
        if (!t) return;
        finishGesture(t.clientX, t.clientY, !allowInsideButtons);
      },
      onTouchCancel: () => {
        startRef.current = null;
        setSwipeOffsetX(0);
      },
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === 'touch') return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        beginGesture(e.clientX, e.clientY, e.target, false);
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === 'touch' || !startRef.current) return;
        moveGesture(e.clientX, e.clientY);
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === 'touch') return;
        finishGesture(e.clientX, e.clientY, !allowInsideButtons);
      },
      onPointerCancel: () => {
        startRef.current = null;
        setSwipeOffsetX(0);
      },
      onWheel: (e: React.WheelEvent<HTMLElement>) => {
        if (isIosDevice() || shouldIgnore(e.target)) return;
        if (Math.abs(e.deltaY) < 4) return;
        const { volume, setVolume } = usePlayer.getState();
        const step = e.deltaY < 0 ? 0.04 : -0.04;
        const nextVol = Math.max(0, Math.min(1, Math.round((volume + step) * 100) / 100));
        setVolume(nextVol);
        showHint(`Volume ${Math.round(nextVol * 100)}%`);
      },
    },
  };
}
