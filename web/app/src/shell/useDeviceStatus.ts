import { useEffect, useState, useSyncExternalStore } from 'react';
import { isMobileBrowser } from '@/lib/platform';

function subscribeOnline(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', onStoreChange);
  window.addEventListener('offline', onStoreChange);
  return () => {
    window.removeEventListener('online', onStoreChange);
    window.removeEventListener('offline', onStoreChange);
  };
}

/** Tracks live browser network connectivity for offline banners and cache badges. */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
    () => true,
  );
}

/**
 * Detects an open virtual keyboard on iOS/Android phones so bottom navigation
 * and the floating mini-player step aside while typing in Search or Settings.
 */
export function useVirtualKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !isMobileBrowser()) return;

    const vv = window.visualViewport;
    let baselineHeight = Math.max(window.innerHeight, vv?.height ?? 0);

    const evaluate = () => {
      const currentHeight = vv?.height ?? window.innerHeight;
      if (currentHeight > baselineHeight) baselineHeight = currentHeight;
      const shrunk = baselineHeight - currentHeight > 150;
      const active = document.activeElement as HTMLElement | null;
      const typingFocused =
        !!active &&
        (active.isContentEditable || /^(INPUT|TEXTAREA)$/.test(active.tagName)) &&
        active.getAttribute('type') !== 'range' &&
        active.getAttribute('type') !== 'checkbox' &&
        active.getAttribute('type') !== 'radio';
      setOpen(shrunk || (typingFocused && window.innerHeight < 720));
    };

    const onResize = () => {
      // Orientation change resets baseline viewport height cleanly.
      const nextMax = Math.max(window.innerHeight, vv?.height ?? 0);
      if (Math.abs(nextMax - baselineHeight) > 220 && document.activeElement?.tagName !== 'INPUT') {
        baselineHeight = nextMax;
      }
      evaluate();
    };

    vv?.addEventListener('resize', evaluate);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('focusin', evaluate);
    document.addEventListener('focusout', evaluate);
    return () => {
      vv?.removeEventListener('resize', evaluate);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('focusin', evaluate);
      document.removeEventListener('focusout', evaluate);
    };
  }, []);

  return open;
}
