import { create } from 'zustand';
import type { Track } from '@/data/music/types';
import { syncThemeColorMeta } from '@/lib/theme';

export type SidePanel = 'up-next' | 'lyrics' | null;

export type VisualizerMode = 'off' | 'bars' | 'wave' | 'pulse';

export type AppUiMode = 'primary' | 'retro';

export const APP_UI_MODES: readonly {
  id: AppUiMode;
  label: string;
  description: string;
  schemeName: string;
  swatches: readonly string[];
  accentBg: string;
}[] = [
  {
    id: 'primary',
    label: 'Glassmorphism',
    description: 'Apple Frosted Depth & Liquid Glass',
    schemeName: 'Obsidian & Crimson Liquid Glass',
    swatches: ['#121218', '#FFFFFF', '#FA243C', '#FF6B81'],
    accentBg: 'linear-gradient(135deg, #FA243C, #D91B38)',
  },
  {
    id: 'retro',
    label: 'Retro iPod',
    description: 'Brushed Metal, Click Wheel & Backlit LCD',
    schemeName: 'Brushed Aluminum & Aqua LCD',
    swatches: ['#E3E5EA', '#EDF4FB', '#146EF5', '#5BB0FF'],
    accentBg: 'linear-gradient(180deg, #5BB0FF, #146EF5)',
  },
];

export type FullScreenArtStyle = 'classic' | 'vinyl' | 'soft' | 'minimal';
export type FullScreenBackdrop = 'mesh' | 'amoled' | 'aurora' | 'blur';
export type FullScreenLayout = 'split' | 'flipped' | 'centered';
export type FullScreenStageStyle = 'a' | 'b';
export type FullScreenPlayerMode = 'classic' | 'turntable' | 'ipod';

export type IpodFinish = 'silver' | 'black' | 'u2' | 'gold' | 'blue';
export type IpodScreen = 'artwork' | 'lyrics' | 'queue' | 'menu';
export type IpodGlow = 'spectrum' | 'pulse' | 'off';

export const FULLSCREEN_PLAYER_MODES: readonly {
  id: FullScreenPlayerMode;
  label: string;
  tag: string;
}[] = [
  { id: 'classic', label: 'Classic', tag: 'Flagship' },
  { id: 'turntable', label: 'Turntable', tag: 'Vinyl' },
  { id: 'ipod', label: 'iPod', tag: 'Click wheel' },
];

export const UI_MODE_STAGE_STYLES: Record<
  AppUiMode,
  readonly { id: FullScreenStageStyle; label: string }[]
> = {
  primary: [
    { id: 'a', label: 'Liquid Glass' },
    { id: 'b', label: 'Smoke Obsidian' },
  ],
  retro: [
    { id: 'a', label: 'Classic LCD' },
    { id: 'b', label: 'OLED Slate' },
  ],
};

export interface FullScreenConfig {
  artStyle: FullScreenArtStyle;
  backdrop: FullScreenBackdrop;
  layout: FullScreenLayout;
  stageStyle: FullScreenStageStyle;
  playerMode: FullScreenPlayerMode;
  showVisualizer: boolean;
  ipodFinish: IpodFinish;
  ipodScreen: IpodScreen;
  ipodGlow: IpodGlow;
}

export const DEFAULT_FULLSCREEN_CONFIG: FullScreenConfig = {
  artStyle: 'classic',
  backdrop: 'mesh',
  layout: 'split',
  stageStyle: 'a',
  playerMode: 'classic',
  showVisualizer: true,
  ipodFinish: 'silver',
  ipodScreen: 'artwork',
  ipodGlow: 'spectrum',
};

interface UiState {
  sidePanel: SidePanel;
  toggleSidePanel: (panel: Exclude<SidePanel, null>) => void;
  closeSidePanel: () => void;
  fullScreen: boolean;
  setFullScreen: (open: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  installBannerDismissed: boolean;
  dismissInstallBanner: () => void;
  sleepTimerOpen: boolean;
  setSleepTimerOpen: (open: boolean) => void;
  equalizerOpen: boolean;
  setEqualizerOpen: (open: boolean) => void;
  miniPlayerOpen: boolean;
  setMiniPlayerOpen: (open: boolean) => void;
  toggleMiniPlayer: () => void;
  themeModalOpen: boolean;
  setThemeModalOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  shareTrack: Track | null;
  setShareTrack: (track: Track | null) => void;
  visualizerMode: VisualizerMode;
  setVisualizerMode: (mode: VisualizerMode) => void;
  cycleVisualizerMode: () => void;
  fullScreenConfig: FullScreenConfig;
  setFullScreenConfig: (patch: Partial<FullScreenConfig>) => void;
  resetFullScreenConfig: () => void;
  ambientGlowIntensity: number;
  ambientGlowBlur: number;
  autoAccentFromArt: boolean;
  setAmbientGlowIntensity: (intensity: number) => void;
  setAmbientGlowBlur: (blur: number) => void;
  setAutoAccentFromArt: (enabled: boolean) => void;

  /** Full-app UI mode ('primary' = Glassmorphism | 'retro' = Retro iPod) & restart confirmation flow. */
  uiMode: AppUiMode;
  pendingUiMode: AppUiMode | null;
  requestUiModeSwitch: (mode: AppUiMode) => void;
  cancelUiModeSwitch: () => void;
  confirmUiModeSwitchAndRestart: () => void;
}

const BANNER_KEY = 'isopod:install-banner-dismissed';
const VISUALIZER_KEY = 'isopod:visualizer-mode';
const FULLSCREEN_CONFIG_KEY = 'isopod:fullscreen-config';
const UI_MODE_KEY = 'isopod:ui-mode';
const GLOW_INTENSITY_KEY = 'isopod:ambient-glow-intensity';
const GLOW_BLUR_KEY = 'isopod:ambient-glow-blur';
const AUTO_ACCENT_KEY = 'isopod:auto-accent-from-art';

const VALID_VISUALIZERS: readonly VisualizerMode[] = ['off', 'bars', 'wave', 'pulse'];
const VALID_PLAYER_MODES: readonly FullScreenPlayerMode[] = ['classic', 'turntable', 'ipod'];
const VALID_STAGE_STYLES: readonly FullScreenStageStyle[] = ['a', 'b'];

const rawVisualizer = localStorage.getItem(VISUALIZER_KEY) as VisualizerMode | null;
const initialVisualizer: VisualizerMode =
  rawVisualizer && VALID_VISUALIZERS.includes(rawVisualizer) ? rawVisualizer : 'bars';

// Auto-migrate any removed UI mode ('secondary', 'editorial', 'bento', 'anime') cleanly to 'primary'.
const savedUiMode = localStorage.getItem(UI_MODE_KEY);
const initialUiMode: AppUiMode = savedUiMode === 'retro' ? 'retro' : 'primary';
if (savedUiMode && savedUiMode !== 'primary' && savedUiMode !== 'retro') {
  try {
    localStorage.setItem(UI_MODE_KEY, 'primary');
  } catch {
    // ignore storage errors
  }
}

const initialGlowIntensity = (() => {
  const n = Number(localStorage.getItem(GLOW_INTENSITY_KEY));
  return Number.isFinite(n) && localStorage.getItem(GLOW_INTENSITY_KEY) !== null
    ? Math.max(0, Math.min(100, n))
    : 35;
})();
const initialGlowBlur = (() => {
  const n = Number(localStorage.getItem(GLOW_BLUR_KEY));
  return Number.isFinite(n) && localStorage.getItem(GLOW_BLUR_KEY) !== null
    ? Math.max(24, Math.min(96, n))
    : 64;
})();
const initialAutoAccent = localStorage.getItem(AUTO_ACCENT_KEY) === '1';

if (typeof document !== 'undefined') {
  document.documentElement.dataset.uiMode = initialUiMode;
}

function loadFullScreenConfig(): FullScreenConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(FULLSCREEN_CONFIG_KEY) ?? 'null') as Partial<FullScreenConfig> | null;
    if (!raw) return DEFAULT_FULLSCREEN_CONFIG;
    const playerMode: FullScreenPlayerMode =
      raw.playerMode && VALID_PLAYER_MODES.includes(raw.playerMode) ? raw.playerMode : 'classic';
    const stageStyle: FullScreenStageStyle =
      raw.stageStyle && VALID_STAGE_STYLES.includes(raw.stageStyle) ? raw.stageStyle : 'a';
    return { ...DEFAULT_FULLSCREEN_CONFIG, ...raw, playerMode, stageStyle };
  } catch {
    return DEFAULT_FULLSCREEN_CONFIG;
  }
}

export const useUi = create<UiState>()((set) => ({
  sidePanel: null,
  toggleSidePanel: (panel) => set((s) => ({ sidePanel: s.sidePanel === panel ? null : panel })),
  closeSidePanel: () => set({ sidePanel: null }),
  fullScreen: false,
  setFullScreen: (fullScreen) => set({ fullScreen }),
  drawerOpen: false,
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  installBannerDismissed: sessionStorage.getItem(BANNER_KEY) === '1',
  dismissInstallBanner: () => {
    sessionStorage.setItem(BANNER_KEY, '1');
    set({ installBannerDismissed: true });
  },

  sleepTimerOpen: false,
  setSleepTimerOpen: (sleepTimerOpen) => set({ sleepTimerOpen }),
  equalizerOpen: false,
  setEqualizerOpen: (equalizerOpen) => set({ equalizerOpen }),
  miniPlayerOpen: false,
  setMiniPlayerOpen: (miniPlayerOpen) => set({ miniPlayerOpen }),
  toggleMiniPlayer: () => set((s) => ({ miniPlayerOpen: !s.miniPlayerOpen })),
  themeModalOpen: false,
  setThemeModalOpen: (themeModalOpen) => set({ themeModalOpen }),
  shortcutsOpen: false,
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  commandPaletteOpen: false,
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  shareTrack: null,
  setShareTrack: (shareTrack) => set({ shareTrack }),

  visualizerMode: initialVisualizer,
  setVisualizerMode: (visualizerMode) => {
    const safe = VALID_VISUALIZERS.includes(visualizerMode) ? visualizerMode : 'bars';
    localStorage.setItem(VISUALIZER_KEY, safe);
    set({ visualizerMode: safe });
  },
  cycleVisualizerMode: () => {
    set((s) => {
      const nextIdx = (VALID_VISUALIZERS.indexOf(s.visualizerMode) + 1) % VALID_VISUALIZERS.length;
      const nextMode = VALID_VISUALIZERS[nextIdx] ?? 'bars';
      localStorage.setItem(VISUALIZER_KEY, nextMode);
      return { visualizerMode: nextMode };
    });
  },

  fullScreenConfig: loadFullScreenConfig(),
  setFullScreenConfig: (patch) =>
    set((s) => {
      const next = { ...s.fullScreenConfig, ...patch };
      localStorage.setItem(FULLSCREEN_CONFIG_KEY, JSON.stringify(next));
      return { fullScreenConfig: next };
    }),
  resetFullScreenConfig: () => {
    localStorage.setItem(FULLSCREEN_CONFIG_KEY, JSON.stringify(DEFAULT_FULLSCREEN_CONFIG));
    set({ fullScreenConfig: DEFAULT_FULLSCREEN_CONFIG });
  },

  ambientGlowIntensity: initialGlowIntensity,
  ambientGlowBlur: initialGlowBlur,
  autoAccentFromArt: initialAutoAccent,
  setAmbientGlowIntensity: (intensity) => {
    const clamped = Math.max(0, Math.min(100, Math.round(intensity)));
    localStorage.setItem(GLOW_INTENSITY_KEY, String(clamped));
    set({ ambientGlowIntensity: clamped });
  },
  setAmbientGlowBlur: (blur) => {
    const clamped = Math.max(24, Math.min(96, Math.round(blur)));
    localStorage.setItem(GLOW_BLUR_KEY, String(clamped));
    set({ ambientGlowBlur: clamped });
  },
  setAutoAccentFromArt: (enabled) => {
    localStorage.setItem(AUTO_ACCENT_KEY, enabled ? '1' : '0');
    set({ autoAccentFromArt: enabled });
  },

  uiMode: initialUiMode,
  pendingUiMode: null,
  requestUiModeSwitch: (mode) =>
    set((s) => (s.uiMode === mode ? { pendingUiMode: null } : { pendingUiMode: mode })),
  cancelUiModeSwitch: () => set({ pendingUiMode: null }),
  confirmUiModeSwitchAndRestart: () => {
    const target = useUi.getState().pendingUiMode;
    if (!target) return;
    localStorage.setItem(UI_MODE_KEY, target);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.uiMode = target;
      syncThemeColorMeta();
    }
    set({ uiMode: target, pendingUiMode: null, themeModalOpen: false });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  },
}));

// For browser-driven tests, next to __bcPlayer.
if (import.meta.env.DEV) Object.assign(window, { __bcUi: useUi });
