import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { getPlayhead, usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

/** Typing in a field shouldn't trigger the player. */
function typing(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName);
}

function focusSearch(navigate: ReturnType<typeof useNavigate>) {
  const field = document.querySelector<HTMLInputElement>('input[type="search"]');
  if (field) return field.focus();
  navigate('/search');
  // The search page is lazy: focus its field once it has rendered (for up to 3 s).
  const started = performance.now();
  const attempt = () => {
    const field = document.querySelector<HTMLInputElement>('input[type="search"]');
    if (field) field.focus();
    else if (performance.now() - started < 3000) setTimeout(attempt, 50);
  };
  attempt();
}

/**
 * Global keyboard shortcuts: Space play/pause; ←/→ seek ±10s; Ctrl/⌘+→/← next/previous;
 * Ctrl/⌘+↑/↓ volume; Ctrl/⌘+K, Ctrl/⌘+F, or "/" focuses search; S shares song; Shift+S toggles
 * shuffle; Esc closes the topmost modal, drawer, full-screen player, side panel, or mini player.
 */
export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return;
      const player = usePlayer.getState();
      const command = event.metaKey || event.ctrlKey;

      if (command && (event.key === 'k' || event.key === 'K')) {
        event.preventDefault();
        const ui = useUi.getState();
        return ui.setCommandPaletteOpen(!ui.commandPaletteOpen);
      }
      if (command && (event.key === 'f' || event.key === 'F')) {
        event.preventDefault();
        return focusSearch(navigate);
      }
      if (typing(event.target)) return;

      if (event.key === ' ' && !command) {
        // A focused button already answers Space itself.
        if ((event.target as HTMLElement | null)?.closest('button, a, [role="slider"]')) return;
        event.preventDefault();
        return player.togglePlay();
      }
      if (event.key === '/' && !command) {
        event.preventDefault();
        return focusSearch(navigate);
      }
      if (event.key === '?' && !command) {
        event.preventDefault();
        const ui = useUi.getState();
        return ui.setShortcutsOpen(!ui.shortcutsOpen);
      }
      if ((event.key === 'p' || event.key === 'P') && !command) {
        event.preventDefault();
        return useUi.getState().toggleMiniPlayer();
      }
      if ((event.key === 'm' || event.key === 'M') && !command) {
        event.preventDefault();
        return player.toggleMute();
      }
      if ((event.key === 'l' || event.key === 'L') && !command) {
        event.preventDefault();
        return useUi.getState().toggleSidePanel('lyrics');
      }
      if ((event.key === 'q' || event.key === 'Q') && !command) {
        event.preventDefault();
        return useUi.getState().toggleSidePanel('up-next');
      }
      if ((event.key === 'f' || event.key === 'F') && !command) {
        if (player.nowPlaying) {
          event.preventDefault();
          const ui = useUi.getState();
          return ui.setFullScreen(!ui.fullScreen);
        }
        return;
      }
      if ((event.key === 's' || event.key === 'S') && !command) {
        if (event.shiftKey) {
          event.preventDefault();
          return player.toggleShuffle();
        }
        const entry = player.queue[player.index]?.track;
        if (entry && entry.videoId === player.nowPlaying?.videoId) {
          event.preventDefault();
          useUi.getState().setShareTrack(entry);
        }
        return;
      }
      if (!command && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        if ((event.target as HTMLElement | null)?.closest('[role="slider"]')) return;
        const pos = getPlayhead();
        if (pos) {
          event.preventDefault();
          const delta = event.key === 'ArrowRight' ? 10 : -10;
          return player.seek(Math.max(0, pos.sec + delta));
        }
        return;
      }
      if (event.key === 'Escape') {
        const ui = useUi.getState();
        // A menu or popover inside a modal closes first, on its own.
        if ((event.target as HTMLElement | null)?.closest('[role="menu"]')) return;
        if (ui.pendingUiMode) ui.cancelUiModeSwitch();
        else if (ui.commandPaletteOpen) ui.setCommandPaletteOpen(false);
        else if (ui.shareTrack) ui.setShareTrack(null);
        else if (ui.themeModalOpen) ui.setThemeModalOpen(false);
        else if (ui.shortcutsOpen) ui.setShortcutsOpen(false);
        else if (ui.sleepTimerOpen) ui.setSleepTimerOpen(false);
        else if (ui.equalizerOpen) ui.setEqualizerOpen(false);
        else if (ui.drawerOpen) ui.setDrawerOpen(false);
        else if (ui.fullScreen) ui.setFullScreen(false);
        else if (ui.sidePanel) ui.closeSidePanel();
        else if (ui.miniPlayerOpen) ui.setMiniPlayerOpen(false);
        return;
      }
      if (!command) return;
      switch (event.key) {
        case 'ArrowRight':
          event.preventDefault();
          return player.next();
        case 'ArrowLeft':
          event.preventDefault();
          return player.previous();
        case 'ArrowUp':
          event.preventDefault();
          return player.setVolume(player.volume + 0.1);
        case 'ArrowDown':
          event.preventDefault();
          return player.setVolume(player.volume - 0.1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}
