// Registers <am-lyrics>.
import '@uimaxbai/am-lyrics/am-lyrics.js';
import { Check, ChevronDown, Copy, Download, Languages, Loader2, Minus, Plus, Settings2, Share2, Speech } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useCanvas } from '@/data/spotify/canvas';
import { getBridge } from '@/extension/bridge';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
import { LyricClock } from '@/lyrics/clock';
import { buildLyricFilename, downloadTextFile, ttmlToLrc, ttmlToPlainText } from '@/lyrics/export';
import { onUngrantedChange, ungrantedOrigins } from '@/lyrics/http';
import { shareOrDownloadLyricCard } from '@/lyrics/lyricCard';
import { parseTtml } from '@/lyrics/parse';
import type { SourceState } from '@/lyrics/repository';
import { enabledSources, useLyricsSettings, type LyricRevealEffect } from '@/lyrics/settings';
import { sourceById, type LyricsSourceId } from '@/lyrics/sources';
import { translateTexts, translateTtml } from '@/lyrics/translate';
import { useLyrics, useLyricsUi } from '@/lyrics/useLyrics';
import { getAudio, getPlayhead, usePlayer } from '@/state/player';
import { useThemeSettings } from '@/lib/theme';
import { useUi, type AppUiMode } from '@/state/ui';
import { LyricsSettings } from './LyricsSettings';

type AmLyricsElement = HTMLElement & {
  currentTime: number;
  ttml?: string;
  interpolate: boolean;
  autoScroll: boolean;
  highlightColor: string;
  fontFamily?: string;
  noAutoAlternates?: boolean;
  showTranslation?: boolean;
  showRomanization?: boolean;
  downloadFormat?: string;
  toggleRomanization?: () => void;
  toggleTranslation?: () => void;
  downloadLyrics?: () => void;
  fetchLyrics?: () => void;
  requestUpdate?: () => void;
  updateComplete?: Promise<unknown>;
};

/**
 * am-lyrics' own footer offers to fetch from its own providers; ours decide
 * (prompt §10.2). It stays in the layout, only unseen: am-lyrics measures its
 * scroll range to the footer, and `display: none` collapsed that range to zero,
 * so the lyrics never scrolled.
 */
const HIDE_FOOTER = '.lyrics-footer { visibility: hidden !important; pointer-events: none !important; }';

/** The phone's lyric typeface (@font-face in styles/global.css), then the app's. */
const LYRIC_FONT = "'ISOpod SF Pro Display', 'DM Sans', system-ui, sans-serif";

function lyricFontForUi(uiMode: AppUiMode): string {
  if (uiMode === 'retro') {
    return "'Lucida Grande', 'Trebuchet MS', 'ISOpod SF Pro Display', system-ui, sans-serif";
  }
  return LYRIC_FONT;
}

function lyricRevealCss(effect: LyricRevealEffect | 'off', accent: string, isRetro = false): string {
  if (effect === 'off') {
    return `
      .lyrics-line {
        transition: opacity 220ms ease !important;
        transform: none !important;
      }
      .lyrics-line.active:not(.lyrics-gap),
      .lyrics-line.lyrics-activest:not(.lyrics-gap) {
        animation: none !important;
        transform: none !important;
      }
    `;
  }

  // All reveal effects animate ONLY the outer .lyrics-line box so am-lyrics'
  // internal word/syllable/masked-word-wipe geometry stays 100% intact.
  const lineBase = `
    .lyrics-line.active:not(.lyrics-gap),
    .lyrics-line.lyrics-activest:not(.lyrics-gap) {
      transition: background-color 220ms ease, border-color 220ms ease, box-shadow 260ms ease !important;
      will-change: transform, opacity;
      text-shadow: none !important;
    }
  `;

  switch (effect) {
    case 'fluid':
      return `${lineBase}
        @keyframes isopod-fluid-reveal {
          0% {
            opacity: 0.42;
            transform: scale(0.972) translate3d(0, 9px, 0);
          }
          100% {
            opacity: 1;
            transform: scale(1.028) translate3d(0, 0, 0);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-fluid-reveal 480ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    case 'typewriter':
      return `${lineBase}
        @keyframes isopod-typewriter-wipe {
          0% {
            -webkit-clip-path: inset(0 100% 0 0);
            clip-path: inset(0 100% 0 0);
            opacity: 0.72;
          }
          100% {
            -webkit-clip-path: inset(0 0% 0 0);
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-typewriter-wipe 580ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          transform: scale(1.02) translate3d(0, 0, 0);
        }
      `;
    case 'karaoke':
      return `${lineBase}
        @keyframes isopod-karaoke-enter {
          0% { opacity: 0.5; transform: scale(0.978) translate3d(0, 5px, 0); }
          100% { opacity: 1; transform: scale(1.028) translate3d(0, -1px, 0); }
        }
        @keyframes isopod-karaoke-sweep {
          0% { transform: scaleX(0) translateZ(0); opacity: 0.45; }
          100% { transform: scaleX(1) translateZ(0); opacity: 1; }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          position: relative;
          padding-bottom: 8px !important;
          animation: isopod-karaoke-enter 420ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
        .lyrics-line.active:not(.lyrics-gap)::after,
        .lyrics-line.lyrics-activest:not(.lyrics-gap)::after {
          content: '';
          position: absolute;
          left: 10px;
          right: 10px;
          bottom: 2px;
          height: 2.5px;
          border-radius: 999px;
          background: linear-gradient(90deg, ${accent}, ${isRetro ? '#5bb0ff' : `color-mix(in srgb, ${accent} 32%, #ffffff)`});
          transform-origin: left center;
          pointer-events: none;
          animation: isopod-karaoke-sweep 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `;
    case 'liquid-fill':
      return `${lineBase}
        @keyframes isopod-liquid-mask {
          0% {
            -webkit-mask-position: 100% 0;
            mask-position: 100% 0;
          }
          100% {
            -webkit-mask-position: 0% 0;
            mask-position: 0% 0;
          }
        }
        @keyframes isopod-liquid-enter {
          0% { opacity: 0.6; transform: scale(0.985) translate3d(0, 5px, 0); }
          100% { opacity: 1; transform: scale(1.028) translate3d(0, 0, 0); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 45%, rgba(0, 0, 0, 0.28) 55%, rgba(0, 0, 0, 0.28) 100%);
          mask-image: linear-gradient(90deg, #000 0%, #000 45%, rgba(0, 0, 0, 0.28) 55%, rgba(0, 0, 0, 0.28) 100%);
          -webkit-mask-size: 220% 100%;
          mask-size: 220% 100%;
          -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
          animation:
            isopod-liquid-enter 420ms cubic-bezier(0.22, 1, 0.36, 1) both,
            isopod-liquid-mask 1050ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    case 'kinetic':
      return `${lineBase}
        @keyframes isopod-kinetic-pop {
          0% {
            opacity: 0.35;
            transform: scale(0.93) translate3d(-10px, 9px, 0) rotate(-1.2deg);
          }
          58% {
            opacity: 1;
            transform: scale(1.045) translate3d(2px, -1.5px, 0) rotate(0.3deg);
          }
          100% {
            opacity: 1;
            transform: scale(1.028) translate3d(0, 0, 0) rotate(0deg);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-kinetic-pop 500ms cubic-bezier(0.34, 1.56, 0.64, 1) both !important;
        }
      `;
    case 'flip-up':
      return `${lineBase}
        @keyframes isopod-flip-up {
          0% {
            opacity: 0.18;
            transform: translate3d(0, 20px, 0) scale(0.985);
            -webkit-clip-path: inset(0 0 100% 0);
            clip-path: inset(0 0 100% 0);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1.024);
            -webkit-clip-path: inset(0 0 0% 0);
            clip-path: inset(0 0 0% 0);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-flip-up 460ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    case 'curtain':
      return `${lineBase}
        @keyframes isopod-curtain-open {
          0% {
            opacity: 0.28;
            -webkit-clip-path: inset(0 50% 0 50%);
            clip-path: inset(0 50% 0 50%);
            transform: scale(0.97) translate3d(0, 0, 0);
          }
          100% {
            opacity: 1;
            -webkit-clip-path: inset(0 0% 0 0%);
            clip-path: inset(0 0% 0 0%);
            transform: scale(1.028) translate3d(0, 0, 0);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-curtain-open 520ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    case 'echo-drift':
      return `${lineBase}
        @keyframes isopod-echo-drift {
          0% {
            opacity: 0.2;
            transform: translate3d(-16px, 2px, 0) scale(0.985);
          }
          65% {
            opacity: 0.96;
            transform: translate3d(2px, 0, 0) scale(1.028);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1.028);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-echo-drift 540ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    default:
      return '';
  }
}

function lyricAnimationsForUi(
  uiMode: AppUiMode,
  revealEffect: LyricRevealEffect | 'off' = 'fluid',
  accent = '#fa243c',
  focusCurrentLine = true,
): string {
  const isRetro = uiMode === 'retro';
  const reduced =
    '@media (prefers-reduced-motion: reduce) { .lyrics-container, .lyrics-line, .lyrics-line.active, .lyrics-line.lyrics-activest, .lyrics-line.active::after, .lyrics-line.lyrics-activest::after, .lyrics-gap.active { animation: none !important; transition: none !important; transform: none !important; clip-path: none !important; -webkit-mask-image: none !important; mask-image: none !important; } }';
  const baseStage = `
    @keyframes lp-stage-in {
      from { opacity: 0; transform: translate3d(0, 10px, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    .lyrics-container {
      scroll-behavior: smooth;
      animation: lp-stage-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
      padding-inline: 10px !important;
    }
    .lyrics-translation-container,
    .lyrics-romanization-container {
      display: block !important;
      opacity: 0.84 !important;
      color: var(--lyplus-text-secondary, ${isRetro ? '#465063' : 'rgba(255, 255, 255, 0.72)'}) !important;
      font-size: 0.58em !important;
      line-height: 1.38 !important;
      letter-spacing: 0.005em !important;
      margin-top: 6px !important;
      font-weight: 500 !important;
    }
  `;
  const focusOnlyCss = focusCurrentLine
    ? `
      .lyrics-container:has(.lyrics-line.active:not(.lyrics-gap), .lyrics-line.lyrics-activest:not(.lyrics-gap)) .lyrics-line:not(.active):not(.lyrics-activest):not(.lyrics-gap.active) {
        opacity: 0 !important;
        pointer-events: none !important;
        transform: scale(0.955) translate3d(0, 4px, 0) !important;
      }
      .lyrics-container:has(.lyrics-gap.active) .lyrics-line:not(.lyrics-gap.active):not(.post-active-line):not(.next-active-line) {
        opacity: 0.14 !important;
        transform: scale(0.96) !important;
      }
      .lyrics-container:has(.lyrics-gap.active) .lyrics-line.post-active-line,
      .lyrics-container:has(.lyrics-gap.active) .lyrics-line.next-active-line {
        opacity: 0.38 !important;
        transform: scale(0.985) translate3d(0, 2px, 0) !important;
      }
    `
    : '';
  const effectOverride = lyricRevealCss(revealEffect, accent, isRetro) + focusOnlyCss;
  if (isRetro) {
    return `
      ${baseStage}
      .lyrics-line {
        transition:
          transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
          opacity 260ms ease,
          background-color 240ms ease,
          border-color 240ms ease,
          box-shadow 260ms ease !important;
        border-radius: 10px;
        padding: 6px 12px !important;
        margin: 2px 0 !important;
        border: 1px solid transparent;
        width: fit-content;
        max-width: 100%;
      }
      .lyrics-line.active:not(.lyrics-gap),
      .lyrics-line.lyrics-activest:not(.lyrics-gap) {
        transform: scale(1.018) translate3d(3px, 0, 0);
        background: linear-gradient(180deg, rgba(91, 176, 255, 0.3), rgba(20, 110, 245, 0.16));
        border-color: rgba(20, 110, 245, 0.34);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 2px 10px rgba(20, 110, 245, 0.18);
        text-shadow: none !important;
      }
      .lyrics-line:not(.active):not(.lyrics-gap):hover {
        background: rgba(20, 110, 245, 0.08) !important;
        opacity: 0.88 !important;
      }
      .lyrics-gap {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 12px 6px !important;
        margin: 4px 0 !important;
        width: auto !important;
        align-self: flex-start;
      }
      ${effectOverride}
      ${reduced}
    `;
  }
  return `
    ${baseStage}
    .lyrics-line {
      transition:
        transform 440ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 380ms cubic-bezier(0.22, 1, 0.36, 1),
        background-color 220ms ease !important;
      border-radius: 12px;
      padding: 5px 10px !important;
      margin: 0 !important;
    }
    .lyrics-line.active:not(.lyrics-gap),
    .lyrics-line.lyrics-activest:not(.lyrics-gap) {
      transform: scale(1.028) translate3d(0, 0, 0);
      text-shadow: none !important;
    }
    .lyrics-gap {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      padding: 12px 10px !important;
      margin: 4px 0 !important;
    }
    ${effectOverride}
    ${reduced}
  `;
}

function readLyricColors(uiMode: AppUiMode): { highlight: string; base: string; muted: string; accent: string } {
  if (typeof document === 'undefined') {
    return { highlight: '#ffffff', base: 'rgba(255,255,255,0.92)', muted: 'rgba(255,255,255,0.45)', accent: '#fa243c' };
  }
  const styles = getComputedStyle(document.documentElement);
  const keyAccent = styles.getPropertyValue('--keyColor').trim() || '#fa243c';
  if (uiMode === 'primary') {
    return { highlight: '#ffffff', base: 'rgba(255,255,255,0.92)', muted: 'rgba(255,255,255,0.45)', accent: keyAccent };
  }
  const ink = styles.getPropertyValue('--systemPrimary').trim() || '#101622';
  const muted = styles.getPropertyValue('--systemSecondary').trim() || '#465063';
  return {
    highlight: '#146EF5',
    base: ink,
    muted,
    accent: '#146EF5',
  };
}

let lyricFont: Promise<void> | null = null;
let lyricFontLoaded = false;

/**
 * Both weights, fetched once. am-lyrics measures its lines for the scroll and
 * the wipe, so it's only built once the face is in: built earlier, it laid
 * out in the fallback and then jumped when the font arrived. A slow network
 * gives up after 1.5 s and lets the fallback show.
 */
function loadLyricFont(): Promise<void> {
  lyricFont ??= Promise.race([
    Promise.all([document.fonts.load(`700 28px ${LYRIC_FONT}`), document.fonts.load(`400 28px ${LYRIC_FONT}`)]),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ])
    .catch(() => undefined)
    .then(() => {
      lyricFontLoaded = true;
    });
  return lyricFont;
}

function useLyricFont(): boolean {
  const [ready, setReady] = useState(lyricFontLoaded);
  useEffect(() => {
    if (!ready) void loadLyricFont().then(() => setReady(true));
  }, [ready]);
  return ready;
}

/**
 * am-lyrics fades the four lines either side of the current one (0.7, 0.58,
 * 0.46) and leaves every line past them at its base 0.8, so the fifth line on
 * came back brighter. Those stay at the farthest step. Gaps keep their own
 * opacity, and the library's !important rules (scrolling by hand, unsynced
 * lyrics) still win.
 */
const FAR_LINES =
  '.lyrics-line:not(.active):not(.pre-active):not(.lyrics-activest):not(.post-active-line):not(.next-active-line)' +
  ':not(.prev-2):not(.prev-3):not(.next-2):not(.next-3):not(.lyrics-gap) { opacity: 0.46; }';

const HIDE_HEADER = `
  /* Made by Rohan JM aka TheRedDragon */
  .lyrics-header {
    display: none !important;
  }
`;

/**
 * Apple Music-inspired fluid line transitions: active line gently scales with
 * a soft luminous radiosity aura, inactive lines step cleanly in opacity without
 * muddy blur, syllable highlights illuminate smoothly, and hover provides tactile feedback.
 */
const LYRIC_ANIMATIONS = `
  @keyframes isopod-line-reveal {
    0% {
      opacity: 0.6;
      transform: scale(0.982) translate3d(0, 7px, 0);
    }
    100% {
      opacity: 1;
      transform: scale(1.032) translate3d(0, 0, 0);
    }
  }

  @keyframes isopod-subline-reveal {
    0% {
      opacity: 0;
      transform: translate3d(0, 5px, 0);
    }
    100% {
      opacity: 0.82;
      transform: translate3d(0, 0, 0);
    }
  }

  .lyrics-line {
    transform-origin: left center;
    transition:
      transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.36s cubic-bezier(0.22, 1, 0.36, 1),
      text-shadow 0.36s ease !important;
    cursor: pointer;
    border-radius: 10px;
    padding: 4px 8px;
    margin: -4px -8px;
  }

  /* Promote only the active line to its own compositor layer (avoids 100+ idle GPU layers per song) */
  .lyrics-line.active,
  .lyrics-line.lyrics-activest {
    transform: scale(1.032) translate3d(0, 0, 0);
    opacity: 1;
    will-change: transform, opacity;
  }

  /* Staggered soft reveal for translation / romanization lines */
  .lyrics-line.active .lyrics-translation,
  .lyrics-line.active .lyrics-romanization,
  .lyrics-line.active .lyrics-translation-container,
  .lyrics-line.active .lyrics-romanization-container,
  .lyrics-line.lyrics-activest .lyrics-translation,
  .lyrics-line.lyrics-activest .lyrics-romanization,
  .lyrics-line.lyrics-activest .lyrics-translation-container,
  .lyrics-line.lyrics-activest .lyrics-romanization-container {
    animation: isopod-subline-reveal 0.38s cubic-bezier(0.16, 1, 0.3, 1) 70ms both;
  }

  /* Immediate neighboring lines: gentle depth & motion cues */
  .lyrics-line.pre-active {
    transform: scale(0.98) translate3d(0, -2px, 0);
    opacity: 0.56 !important;
    filter: none !important;
  }

  .lyrics-line.post-active-line,
  .lyrics-line.next-active-line {
    transform: scale(0.985) translate3d(0, 2px, 0);
    opacity: 0.62 !important;
    filter: none !important;
  }

  /* Farther lines: clean opacity step, no muddy blur */
  .lyrics-line:not(.active):not(.pre-active):not(.lyrics-activest):not(.post-active-line):not(.next-active-line):not(.lyrics-gap) {
    transform: scale(0.965) translate3d(0, 0, 0);
    opacity: 0.34 !important;
    filter: none !important;
  }

  /* Tactile interactive hover: gentle brightening without twitching */
  .lyrics-line:not(.active):not(.lyrics-gap):hover {
    opacity: 0.85 !important;
    background: rgba(255, 255, 255, 0.05);
  }

  /* Active press feedback on click to seek */
  .lyrics-line:active {
    transform: scale(0.985) translate3d(0, 0, 0) !important;
    transition-duration: 0.1s !important;
  }

  /* Instrumental gap dancing dots: restrained, balanced soft breathing wave */
  .lyrics-gap {
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    min-height: 28px !important;
    opacity: 0.72;
  }
  .lyrics-gap.active {
    animation: isopod-gap-pulse 1.9s cubic-bezier(0.45, 0, 0.55, 1) infinite !important;
  }
  @keyframes isopod-gap-pulse {
    0%, 100% {
      opacity: 0.62;
      transform: scale(0.98) translate3d(0, 0, 0);
    }
    50% {
      opacity: 1;
      transform: scale(1.05) translate3d(0, -1px, 0);
    }
  }

  /* Keep am-lyrics' internal word/syllable/masked-word-wipe engine untouched so
     sung syllables never collapse, double-paint, or leak glowing shadows. */
  .lyrics-line .lyrics-syllable.masked-word-wipe,
  .lyrics-line .lyrics-syllable span.char.masked-word-wipe {
    position: relative !important;
  }
  .lyrics-line .lyrics-syllable,
  .lyrics-line .lyrics-syllable span.char,
  .lyrics-line .masked-word-wipe::before {
    text-shadow: none !important;
  }

  @media (prefers-reduced-motion: reduce) {
    .lyrics-line {
      transition: opacity 0.2s ease !important;
      transform: none !important;
      animation: none !important;
    }
    .lyrics-line.active,
    .lyrics-line.lyrics-activest,
    .lyrics-line.active .lyrics-translation,
    .lyrics-line.active .lyrics-romanization,
    .lyrics-gap.active {
      animation: none !important;
    }
  }
`;

/**
 * The full-screen player's sizing (report §7): its line size, set on the host
 * by breakpoint, replaces all three of am-lyrics' container tiers, and the
 * current line sits a third of the way down. Scoped to `data-full`, so the
 * side panel keeps the library's own sizes.
 */
const FULL_SIZE =
  ':host([data-full]) .lyrics-container { --lyplus-font-size-base: var(--isopod-lyric-size, 32px);' +
  ' --am-lyrics-line-height: 1.24; --am-lyrics-line-spacing: calc(var(--isopod-lyric-size, 32px) * 0.68);' +
  ' --lyrics-scroll-padding-top: 28%; --am-lyrics-inline-padding: 8px; }';

interface LyricsControlsHandle {
  toggleRomanization: () => boolean;
  download: (format: 'auto' | 'lrc' | 'ttml' | 'plain') => void;
}

/**
 * am-lyrics, exactly as it is, fed our TTML and a steered clock (prompt §10.2).
 * The clock reads the media time each frame, stamps the reading with when it
 * was taken, and is told about every seek and track change: the "lyric clock
 * dates readings by sample time" lesson. No React state per frame: the time is
 * written straight onto the element.
 */
function LyricsView({
  ttml,
  full,
  controlsRef,
}: {
  ttml: string;
  full: boolean;
  controlsRef: RefObject<LyricsControlsHandle | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const element = useRef<AmLyricsElement | null>(null);
  const themeSheetRef = useRef<CSSStyleSheet | null>(null);
  const deck = usePlayer((s) => s.deck);
  const mixing = usePlayer((s) => s.mixing);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId);
  const autoTranslate = useLyricsSettings((s) => s.autoTranslate);
  const translateLang = useLyricsSettings((s) => s.translateLang);
  const syncOffsetMs = useLyricsSettings((s) => s.syncOffsetMs);
  const perSongOffsets = useLyricsSettings((s) => s.perSongOffsets);
  const effectiveOffsetMs = (videoId && perSongOffsets[videoId] !== undefined) ? perSongOffsets[videoId]! : syncOffsetMs;
  const revealAnimationsEnabled = useLyricsSettings((s) => s.revealAnimationsEnabled);
  const revealEffect = useLyricsSettings((s) => s.revealEffect);
  const focusCurrentLine = useLyricsSettings((s) => s.focusCurrentLine);
  const uiMode = useUi((s) => s.uiMode);
  const { scheme, preset, amoled } = useThemeSettings();
  const [displayTtml, setDisplayTtml] = useState(ttml);

  useEffect(() => {
    setDisplayTtml(ttml);
    if (!autoTranslate) return;
    const abort = new AbortController();
    void translateTtml(ttml, translateLang, abort.signal)
      .then((next) => {
        if (!abort.signal.aborted) setDisplayTtml(next);
      })
      .catch(() => {
        // Keep original lyrics visible when translation fails or aborts.
      });
    return () => abort.abort();
  }, [ttml, autoTranslate, translateLang]);

  // Created by hand, with its TTML set before it's attached: am-lyrics starts
  // loading the moment it connects, and through React the properties arrive
  // a beat later, so its first load went to its own providers with no title
  // and finished after ours, wiping it.
  useEffect(() => {
    const el = document.createElement('am-lyrics') as AmLyricsElement;
    el.noAutoAlternates = autoTranslate;
    el.showTranslation = autoTranslate;
    el.ttml = displayTtml;
    el.interpolate = true;
    el.autoScroll = true;
    const colors = readLyricColors(uiMode);
    el.highlightColor = colors.highlight;
    el.fontFamily = lyricFontForUi(uiMode);
    el.className = 'block min-h-0 flex-1 overflow-hidden';
    el.style.setProperty('--am-lyrics-highlight-color', colors.highlight);
    el.style.setProperty('--lyplus-text-primary', colors.base);
    el.style.setProperty('--lyplus-text-secondary', colors.muted);
    el.toggleAttribute('data-full', full);
    const onLineClick = (event: Event) => {
      const timestamp = (event as CustomEvent<{ timestamp: number }>).detail?.timestamp;
      if (typeof timestamp === 'number') usePlayer.getState().seek(timestamp / 1000);
    };
    el.addEventListener('line-click', onLineClick);
    host.current?.append(el);
    element.current = el;
    const unmounted = new AbortController();
    void Promise.resolve(el.updateComplete).then(() => {
      const root = el.shadowRoot;
      if (!root) return;
      const baseCss = HIDE_FOOTER + HIDE_HEADER + FAR_LINES + FULL_SIZE + LYRIC_ANIMATIONS;
      const themeCss = lyricAnimationsForUi(
        uiMode,
        revealAnimationsEnabled ? revealEffect : 'off',
        colors.accent,
        focusCurrentLine,
      );
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(baseCss);
        const themeSheet = new CSSStyleSheet();
        themeSheet.replaceSync(themeCss);
        themeSheetRef.current = themeSheet;
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet, themeSheet];
      } catch {
        const baseStyle = document.createElement('style');
        baseStyle.textContent = baseCss;
        const themeStyle = document.createElement('style');
        themeStyle.setAttribute('data-isopod-theme-lyrics', '');
        themeStyle.textContent = themeCss;
        root.append(baseStyle, themeStyle);
      }
    });
    return () => {
      unmounted.abort();
      el.removeEventListener('line-click', onLineClick);
      el.remove();
      element.current = null;
    };
    // Mounted once; a new provider's TTML is handed over below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync lyric font, contrast colors, and reveal effect whenever UI style, palette, theme, or reveal setting changes.
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const colors = readLyricColors(uiMode);
    el.fontFamily = lyricFontForUi(uiMode);
    el.highlightColor = colors.highlight;
    el.style.setProperty('--am-lyrics-highlight-color', colors.highlight);
    el.style.setProperty('--lyplus-text-primary', colors.base);
    el.style.setProperty('--lyplus-text-secondary', colors.muted);
    const themeCss = lyricAnimationsForUi(
      uiMode,
      revealAnimationsEnabled ? revealEffect : 'off',
      colors.accent,
      focusCurrentLine,
    );
    if (themeSheetRef.current) {
      themeSheetRef.current.replaceSync(themeCss);
    } else {
      const fallbackStyle = el.shadowRoot?.querySelector('style[data-isopod-theme-lyrics]');
      if (fallbackStyle) fallbackStyle.textContent = themeCss;
    }
  }, [uiMode, scheme, preset, amoled, revealAnimationsEnabled, revealEffect, focusCurrentLine]);

  useEffect(() => {
    const el = element.current;
    if (!el) return;
    el.noAutoAlternates = autoTranslate && translateLang === 'hinglish';
    el.showTranslation = autoTranslate;
    if (el.ttml !== displayTtml) {
      el.ttml = displayTtml;
      el.fetchLyrics?.();
    }
    el.requestUpdate?.();
  }, [displayTtml, autoTranslate, translateLang]);

  useEffect(() => {
    const audio = getAudio();
    const el = element.current;
    if (!audio || !el) return;
    if (mixing) {
      // A loop mix plays the song from a deck while its element sits paused:
      // follow the mix's playhead, which loops and moves at the ramped tempo.
      // A loop's wrap (or the handover) is a jump on purpose, not drift to steer out.
      const start = getPlayhead()?.sec ?? audio.currentTime;
      const clock = new LyricClock(start * 1000);
      let discontinuity = 0;
      let last = start;
      let frame = 0;
      const tick = () => {
        const now = performance.now();
        const sec = getPlayhead()?.sec ?? last;
        if (sec < last - 0.15 || sec > last + 1) discontinuity++;
        last = sec;
        const rawMs = clock.frame(now, Math.trunc(sec * 1000), now, discontinuity);
        el.currentTime = Math.max(0, rawMs + effectiveOffsetMs);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    }
    const clock = new LyricClock(audio.currentTime * 1000);
    let discontinuity = 0;
    let frame = 0;
    const tick = () => {
      const now = performance.now();
      // The reading and its stamp are taken together.
      const rawMs = clock.frame(now, Math.trunc(audio.currentTime * 1000), now, discontinuity);
      el.currentTime = Math.max(0, rawMs + effectiveOffsetMs);
      frame = requestAnimationFrame(tick);
    };
    const hold = () => {
      cancelAnimationFrame(frame);
      const ms = audio.currentTime * 1000;
      clock.hold(ms, performance.now());
      el.currentTime = Math.max(0, ms + effectiveOffsetMs);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      clock.restart();
      frame = requestAnimationFrame(tick);
    };
    const onSeeking = () => {
      discontinuity++;
      if (audio.paused) hold();
    };
    const onPlaying = () => {
      discontinuity++;
      resume();
    };
    const onVisibility = () => {
      if (!document.hidden && !audio.paused) {
        discontinuity++;
        resume();
      }
    };
    audio.addEventListener('seeking', onSeeking);
    audio.addEventListener('seeked', onSeeking);
    audio.addEventListener('pause', hold);
    audio.addEventListener('waiting', hold);
    audio.addEventListener('play', resume);
    audio.addEventListener('playing', onPlaying);
    document.addEventListener('visibilitychange', onVisibility);
    if (audio.paused) hold();
    else resume();
    return () => {
      cancelAnimationFrame(frame);
      audio.removeEventListener('seeking', onSeeking);
      audio.removeEventListener('seeked', onSeeking);
      audio.removeEventListener('pause', hold);
      audio.removeEventListener('waiting', hold);
      audio.removeEventListener('play', resume);
      audio.removeEventListener('playing', onPlaying);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [deck, videoId, ttml, mixing, effectiveOffsetMs]);

  useEffect(() => {
    controlsRef.current = {
      toggleRomanization: () => {
        const el = element.current;
        if (!el?.toggleRomanization) return false;
        el.toggleRomanization();
        return Boolean(el.showRomanization);
      },
      download: (format) => {
        const el = element.current;
        if (!el) return;
        el.downloadFormat = format;
        el.downloadLyrics?.();
      },
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={host}
        className={
          full
            ? 'flex min-h-0 flex-1 animate-[fade-in_380ms_ease-out] px-1 [mask-image:linear-gradient(180deg,transparent_0px,#000_26px,#000_86%,transparent)]'
            : 'flex min-h-0 flex-1 animate-[fade-in_380ms_ease-out] px-1 [mask-image:linear-gradient(180deg,transparent_0px,#000_22px,#000_90%,transparent)]'
        }
      />
    </div>
  );
}

function useUngranted(): string[] {
  return useSyncExternalStore(onUngrantedChange, () => [...ungrantedOrigins].join(','), () => '')
    .split(',')
    .filter(Boolean);
}

const NO_STATES: Partial<Record<LyricsSourceId, SourceState>> = {};

/**
 * Single sleek integrated toolbar for lyrics: provider switcher, romanization,
 * translation, sync offset, copy, export menu (.lrc / .ttml / .txt), share card & settings.
 */
function LyricsToolbar({
  current,
  full,
  controlsRef,
  hasLyrics,
}: {
  current: LyricsSourceId | null;
  full: boolean;
  controlsRef: RefObject<LyricsControlsHandle | null>;
  hasLyrics: boolean;
}) {
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? '');
  const states = useLyricsUi((s) => s.states[videoId]) ?? NO_STATES;
  const picked = useLyricsUi((s) => s.picked[videoId]);
  const pick = useLyricsUi((s) => s.pick);
  const autoTranslate = useLyricsSettings((s) => s.autoTranslate);
  const translateLang = useLyricsSettings((s) => s.translateLang);
  const setAutoTranslate = useLyricsSettings((s) => s.setAutoTranslate);
  const setTranslateLang = useLyricsSettings((s) => s.setTranslateLang);
  const syncOffsetMs = useLyricsSettings((s) => s.syncOffsetMs);
  const perSongOffsets = useLyricsSettings((s) => s.perSongOffsets);
  const setSongSyncOffset = useLyricsSettings((s) => s.setSongSyncOffset);
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const lyricsQuery = useLyrics();
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';

  const [providerAnchor, setProviderAnchor] = useState<HTMLElement | null>(null);
  const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
  const [settings, setSettings] = useState(false);
  const [romanizedOn, setRomanizedOn] = useState(false);
  const [sharingCard, setSharingCard] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);

  const closeProvider = useCallback(() => setProviderAnchor(null), []);
  const closeExport = useCallback(() => setExportAnchor(null), []);
  const label = current ? sourceById(current)?.label : 'Lyrics';
  const activeOffset = videoId && perSongOffsets[videoId] !== undefined ? perSongOffsets[videoId]! : syncOffsetMs;

  useEffect(() => {
    setRomanizedOn(false);
  }, [videoId, current]);

  const handleCopyLyrics = async () => {
    if (!lyricsQuery.data?.ttml) return;
    const text = ttmlToPlainText(lyricsQuery.data.ttml);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLyrics(true);
      window.setTimeout(() => setCopiedLyrics(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadLrc = () => {
    if (!lyricsQuery.data?.ttml) return;
    const lrc = ttmlToLrc(lyricsQuery.data.ttml, {
      title: nowPlaying?.title,
      artist: nowPlaying?.artist,
      offsetMs: activeOffset,
    });
    const filename = buildLyricFilename(nowPlaying?.artist, nowPlaying?.title, 'lrc');
    downloadTextFile(filename, lrc, 'text/plain;charset=utf-8');
  };

  const handleDownloadPlain = () => {
    if (!lyricsQuery.data?.ttml) return;
    const text = ttmlToPlainText(lyricsQuery.data.ttml);
    if (!text) return;
    const filename = buildLyricFilename(nowPlaying?.artist, nowPlaying?.title, 'txt');
    downloadTextFile(filename, text, 'text/plain;charset=utf-8');
  };

  const handleShareCard = async () => {
    if (!nowPlaying || !lyricsQuery.data?.ttml || sharingCard) return;
    setSharingCard(true);
    try {
      const lines = parseTtml(lyricsQuery.data.ttml);
      const posMs = (getPlayhead()?.sec ?? getAudio()?.currentTime ?? 0) * 1000 + activeOffset;
      let activeIdx = 0;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i]!.timeMs <= posMs) activeIdx = i;
        else break;
      }
      const lineText = lines[activeIdx]?.text || lines[0]?.text || nowPlaying.title;
      let translationText: string | null = null;
      if (autoTranslate && lineText) {
        const [tr] = await translateTexts([lineText], translateLang).catch(() => [null]);
        if (tr && tr.toLowerCase() !== lineText.toLowerCase()) translationText = tr;
      }
      await shareOrDownloadLyricCard({
        title: nowPlaying.title,
        artist: nowPlaying.artist,
        artworkUrl: nowPlaying.artworkUrl,
        lineText,
        translationText,
      });
    } finally {
      setSharingCard(false);
    }
  };

  const chip = isRetro
    ? 'retro-hw-btn text-primary hover:brightness-105'
    : 'border border-white/10 bg-white/[0.06] text-white/82 hover:bg-white/[0.14] hover:text-white';
  const chipActive = isRetro
    ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
    : 'border border-white/22 bg-key-bg text-white shadow-[0_2px_10px_color-mix(in_srgb,var(--keyColor)_36%,transparent)]';
  const ghostIcon = isRetro
    ? 'grid size-7 shrink-0 cursor-pointer place-items-center rounded-[7px] text-secondary transition-colors hover:bg-black/8 hover:text-primary disabled:opacity-35'
    : 'grid size-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-white/70 transition-colors hover:bg-white/12 hover:text-white disabled:opacity-35';

  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b ${
        isRetro ? 'border-[#8e96a6]/45 bg-black/[0.04]' : 'border-white/[0.08] bg-white/[0.025]'
      } ${
        full
          ? 'px-3.5 py-2 [@media(orientation:landscape)_and_(max-height:580px)]:py-1.5'
          : 'px-3.5 pt-3 pb-2 pr-12 sm:px-4 sm:pt-3.5 sm:pr-13'
      }`}
    >
      {/* Left: provider dropdown + romanization + translation */}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={`inline-flex h-7 min-w-0 max-w-[132px] cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-semibold transition-colors ${chip}`}
          aria-haspopup="menu"
          onClick={(e) => setProviderAnchor(e.currentTarget)}
        >
          <span className="truncate">{label}</span>
          <ChevronDown size={12} className="shrink-0 opacity-75" />
        </button>

        {hasLyrics && (
          <>
            <button
              type="button"
              title="Toggle Romanization"
              aria-label="Toggle romanization"
              aria-pressed={romanizedOn}
              onClick={() => {
                const next = controlsRef.current?.toggleRomanization() ?? false;
                setRomanizedOn(next);
              }}
              className={`grid size-7 cursor-pointer place-items-center rounded-[7px] transition-colors ${
                romanizedOn ? chipActive : chip
              }`}
            >
              <Speech size={13.5} aria-hidden />
            </button>
            <button
              type="button"
              title={autoTranslate ? `Translation on (${translateLang === 'hinglish' ? 'Hinglish' : 'English'})` : 'Turn on lyrics translation'}
              aria-label="Toggle translation"
              aria-pressed={autoTranslate}
              onClick={() => setAutoTranslate(!autoTranslate)}
              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11px] font-semibold transition-colors ${
                autoTranslate ? chipActive : chip
              }`}
            >
              <Languages size={13} aria-hidden />
              <span>{translateLang === 'hinglish' ? 'Hinglish' : 'EN'}</span>
            </button>
            {autoTranslate && (
              <select
                aria-label="Translation language"
                value={translateLang}
                onChange={(e) => setTranslateLang(e.target.value)}
                className={`h-7 cursor-pointer rounded-[7px] px-1.5 text-[11px] font-medium outline-none ${
                  isRetro
                    ? 'border border-[#8e96a6]/60 bg-white/60 text-primary'
                    : 'border border-white/14 bg-black/35 text-white hover:bg-black/50'
                }`}
              >
                <option value="en">EN</option>
                <option value="hinglish">Hinglish</option>
              </select>
            )}
          </>
        )}
      </div>

      {/* Right: sync offset + copy + unified export menu + share card + settings */}
      <div className="flex shrink-0 items-center gap-1">
        {videoId && hasLyrics && (
          <div
            className={`inline-flex h-7 items-center rounded-[7px] px-0.5 text-[10.5px] font-medium ${
              isRetro
                ? 'border border-[#8e96a6]/50 bg-black/[0.06] text-secondary'
                : 'border border-white/10 bg-white/[0.05] text-white/75'
            }`}
          >
            <button
              type="button"
              className="grid size-5 cursor-pointer place-items-center rounded transition-colors hover:bg-white/14 hover:text-primary"
              title="Delay lyrics (-100ms for this song)"
              aria-label="Delay lyrics 100ms"
              onClick={() => setSongSyncOffset(videoId, activeOffset - 100)}
            >
              <Minus size={10} />
            </button>
            <button
              type="button"
              className="min-w-[36px] cursor-pointer px-0.5 text-center tabular-nums transition-colors hover:text-primary"
              title="Per-song lyric offset (click to reset)"
              onClick={() => setSongSyncOffset(videoId, null)}
            >
              {activeOffset >= 0 ? `+${activeOffset}` : activeOffset}ms
            </button>
            <button
              type="button"
              className="grid size-5 cursor-pointer place-items-center rounded transition-colors hover:bg-white/14 hover:text-primary"
              title="Advance lyrics (+100ms for this song)"
              aria-label="Advance lyrics 100ms"
              onClick={() => setSongSyncOffset(videoId, activeOffset + 100)}
            >
              <Plus size={10} />
            </button>
          </div>
        )}
        {hasLyrics && (
          <>
            <button
              type="button"
              className={ghostIcon}
              aria-label="Copy plain lyrics"
              title="Copy Plain Lyrics"
              onClick={() => void handleCopyLyrics()}
            >
              {copiedLyrics ? <Check size={14} className="text-green" /> : <Copy size={13.5} />}
            </button>
            <button
              type="button"
              className={ghostIcon}
              aria-label="Export lyrics"
              aria-haspopup="menu"
              title="Download / Export Lyrics"
              onClick={(e) => setExportAnchor(e.currentTarget)}
            >
              <Download size={14} />
            </button>
            <button
              type="button"
              disabled={sharingCard}
              className={ghostIcon}
              aria-label="Share lyric card"
              title="Share / Download Lyric Quote Card (PNG)"
              onClick={() => void handleShareCard()}
            >
              <Share2 size={13.5} />
            </button>
          </>
        )}
        <button
          type="button"
          className={ghostIcon}
          aria-label="Lyric settings"
          title="Lyric settings"
          onClick={() => setSettings(true)}
        >
          <Settings2 size={15} />
        </button>
      </div>

      {providerAnchor && (
        <Menu anchor={providerAnchor} placement="below-end" onClose={closeProvider} label="Lyrics provider">
          <MenuItem checked={!picked} onSelect={() => (closeProvider(), pick(videoId, null))}>
            Best available
          </MenuItem>
          <MenuSeparator />
          <MenuHeader>Providers</MenuHeader>
          {enabledSources().map((id) => {
            const state = states[id];
            return (
              <MenuItem
                key={id}
                checked={picked === id}
                trailing={
                  state === 'pending' ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : state === 'found' ? (
                    <Check size={13} />
                  ) : state === 'missing' ? (
                    <Minus size={13} />
                  ) : undefined
                }
                onSelect={() => (closeProvider(), pick(videoId, id))}
              >
                {sourceById(id)?.label}
              </MenuItem>
            );
          })}
          <MenuSeparator />
          <MenuItem onSelect={() => (closeProvider(), setSettings(true))}>Lyric Settings…</MenuItem>
        </Menu>
      )}
      {exportAnchor && (
        <Menu anchor={exportAnchor} placement="below-end" onClose={closeExport} label="Export lyrics">
          <MenuHeader>Export Format</MenuHeader>
          <MenuItem onSelect={() => (closeExport(), handleDownloadLrc())}>Synced Lyrics (.lrc)</MenuItem>
          <MenuItem onSelect={() => (closeExport(), controlsRef.current?.download('ttml'))}>Timed XML (.ttml)</MenuItem>
          <MenuItem onSelect={() => (closeExport(), handleDownloadPlain())}>Plain Text (.txt)</MenuItem>
        </Menu>
      )}
      {settings && <LyricsSettings onClose={() => setSettings(false)} />}
    </div>
  );
}

function PermissionNotice({ origins }: { origins: string[] }) {
  const names = origins.map((o) => new URL(o).host.replace(/^www\./, ''));
  return (
    <div className="mx-4 my-1.5 flex items-center gap-2.5 rounded-[10px] bg-quinary px-2.5 py-2 type-callout text-secondary">
      <span>
        {names.slice(0, 2).join(', ')}
        {names.length > 2 ? ` and ${names.length - 2} more` : ''} need the extension’s permission.
      </span>
      <button
        className="flex-none type-callout-emphasized text-key"
        // The notice stays until the extension confirms the grant (checked when this tab comes back).
        onClick={() => void getBridge()?.call('lyrics.requestPermissions', { origins })}
      >
        Allow
      </button>
    </div>
  );
}

/**
 * The track's Spotify Canvas behind the lyrics, dimmed so they stay legible.
 * Muted and looping, it fades in once it can play and pauses with the music.
 *
 * The blur runs on a quarter-size video that is then scaled up 4×: a 3px blur
 * there reads as about 12px on screen for a sixteenth of the pixels, which is
 * what keeps a blurred, playing video cheap. The 5% overscan on each side
 * keeps the soft edges out of view.
 */
function CanvasBackdrop({ url }: { url: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  useEffect(() => setReady(false), [url]);
  useEffect(() => {
    const el = video.current;
    if (!el || !ready) return;
    if (playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [playing, ready]);
  return (
    <video
      ref={video}
      key={url}
      className="absolute top-[-5%] left-[-5%] -z-1 size-[27.5%] origin-[0_0] scale-400 object-cover opacity-0 blur-[3px] transition-opacity duration-600 [mask-image:linear-gradient(to_bottom,rgb(0_0_0/1),rgb(0_0_0/0.85))] data-ready:opacity-85"
      data-ready={ready || undefined}
      src={url}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      onCanPlay={() => setReady(true)}
      onError={() => setReady(false)}
    />
  );
}

const panel = 'group/panel relative isolate flex min-h-0 flex-1 flex-col overflow-hidden';
// The full-screen player's column (report §7): lines 26px, then 30px from 980px, 36px from 1320px and 42px from 1680px.
const fullSizes =
  '[--isopod-lyric-size:26px] min-[980px]:[--isopod-lyric-size:30px] min-[1320px]:[--isopod-lyric-size:36px] min-[1680px]:[--isopod-lyric-size:42px]';

/**
 * The lyrics, with their provider picker and empty states: the side panel
 * (report §7), and the right-hand column of the full-screen player, where the
 * lines are larger and the player's mesh stands in for the Canvas.
 */
export function LyricsPanel({ variant = 'panel' }: { variant?: 'panel' | 'full' }) {
  const lyrics = useLyrics();
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? '');
  // A provider picked by hand that came back with nothing is named in the
  // empty state: the lyrics didn't go missing, this one provider hasn't got them.
  const picked = useLyricsUi((s) => s.picked[videoId]);
  const ungranted = useUngranted();
  const canvas = useCanvas();
  const fontReady = useLyricFont();
  const controlsRef = useRef<LyricsControlsHandle | null>(null);
  const result = lyrics.data;
  const full = variant === 'full';
  const empty = full
    ? 'flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center type-title-3 text-secondary'
    : 'flex flex-1 flex-col items-center justify-center gap-2 px-6 pb-20 text-center type-[400_12px/16px] text-secondary';
  const emptyTitle = full ? 'type-title-1-emphasized text-primary' : 'type-[600_12px/16px]';

  return (
    <div className={full ? `${panel} ${fullSizes}` : panel}>
      {canvas && variant === 'panel' && <CanvasBackdrop url={canvas} />}
      <LyricsToolbar
        current={result?.source ?? null}
        full={full}
        controlsRef={controlsRef}
        hasLyrics={Boolean(result)}
      />
      {/* Only worth raising when nothing was found: then the hosts behind the extension might have it. */}
      {ungranted.length > 0 && !result && !lyrics.isFetching && <PermissionNotice origins={ungranted} />}
      {!hasTrack ? (
        <div className={empty}>
          <p className={emptyTitle}>No lyrics available</p>
          <p>Play a song to see its lyrics here.</p>
        </div>
      ) : (lyrics.isPending && lyrics.fetchStatus !== 'idle') || (result && !fontReady) ? (
        <div className={empty}>
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : result ? (
        <LyricsView ttml={result.ttml} full={full} controlsRef={controlsRef} />
      ) : picked ? (
        <div className={empty}>
          <p className={emptyTitle}>Not on {sourceById(picked)?.label ?? 'this provider'}</p>
          <p>This provider hasn’t got this song. Pick another, or Best available, in the list above.</p>
        </div>
      ) : (
        <div className={empty}>
          <p className={emptyTitle}>No lyrics available</p>
          <p>None of the lyric providers has this song. Try another in the list above.</p>
        </div>
      )}
    </div>
  );
}
