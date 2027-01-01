import { AudioLines, Maximize, Minimize, Moon, Palette, Share2, Sliders, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import {
  BackwardIcon,
  ForwardIcon,
  LyricsActiveIcon,
  LyricsIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  RepeatOneIcon,
  ShuffleIcon,
  UpNextIcon,
} from '@/components/icons/Transport';
import { AudioVisualizer } from '@/components/music/AudioVisualizer';
import { ExplicitBadge } from '@/components/music/ExplicitBadge';
import { FavoriteButton } from '@/components/music/FavoriteButton';
import { TrackMenu } from '@/components/music/TrackMenu';
import { albumHref } from '@/components/music/links';
import { MotionArtwork } from '@/components/music/MotionArtwork';
import { VideoSurface } from '@/components/music/VideoSurface';
import { useTrackMotion } from '@/data/apple/motionArt';
import { sizedArtwork } from '@/lib/artwork';
import { triggerTactileFeedback } from '@/lib/haptics';
import { isIosDevice } from '@/lib/platform';
import { usePlayer } from '@/state/player';
import { useSleepTimer } from '@/state/sleepTimer';
import { useUi } from '@/state/ui';
import { useHasVideo, useVideo } from '@/state/video';
import { Credits, PageLink, pageLink } from './Lcd';
import { LyricsPanel } from './LyricsPanel';
import { MeshBackdrop } from './MeshBackdrop';
import { albumPageFor } from './nowPlayingLinks';
import { UpNext } from './UpNext';
import { MixWindowHighlight } from './NerdStats';
import { useScrubber } from './useScrubber';
import { usePlayerGestures } from './usePlayerGestures';
import { useWakeLock } from './useWakeLock';
import { VideoQuality } from './VideoQuality';
import { fadeForVolume, VolumeControl } from './VolumeControl';

function useBrowserFullScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener('fullscreenchange', onChange);
      return () => document.removeEventListener('fullscreenchange', onChange);
    },
    () => document.fullscreenElement !== null,
  );
}

// made by TheRedDragon
/** Live clock string (`HH:MM`) for the Retro iPod LCD status bar. */
function useMiniClock(): string {
  const format = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const [clock, setClock] = useState(format);
  useEffect(() => {
    const id = window.setInterval(() => setClock(format()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return clock;
}

/** Seek line under the track details: glowing glass bar in primary, glossy Aqua LCD bar in retro. */
function Scrubber({ isRetro }: { isRetro: boolean }) {
  const { bar, elapsed, remaining, mixLabel, dragging, handlers } = useScrubber();
  return (
    <div className="group/scrub mt-3.5" data-dragging={dragging || undefined}>
      {/* A taller hit area than the line it carries. */}
      <div className="group/hit flex h-5 cursor-pointer touch-none items-center" {...handlers}>
        <div
          className={`relative h-1.5 flex-1 overflow-hidden rounded-pill transition-[height] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/hit:h-2.5 group-data-dragging/scrub:h-2.5 ${
            isRetro ? 'border border-[#8e96a6]/60 bg-black/15 shadow-inner' : 'bg-white/18'
          }`}
          aria-hidden="true"
        >
          <MixWindowHighlight />
          <div
            ref={bar}
            className={`relative size-full origin-left scale-x-(--progress) transition-[background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] [--progress:0] ${
              isRetro
                ? 'bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8]'
                : 'bg-white/85 group-hover/hit:bg-key group-data-dragging/scrub:bg-key shadow-[0_0_12px_var(--keyColor)]'
            }`}
          />
        </div>
      </div>
      <div className={`relative mt-1 flex justify-between type-[600_11px/14px] tabular-nums ${isRetro ? 'text-secondary' : 'text-white/65'}`}>
        <span ref={elapsed} />
        <span ref={mixLabel} className="pointer-events-none absolute inset-x-0 text-center text-key opacity-0" aria-hidden="true">
          Mixing
        </span>
        <span ref={remaining} />
      </div>
    </div>
  );
}

const transportButton =
  'grid place-items-center rounded-full transition-[background-color,transform,color,opacity,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] enabled:hover:scale-106 enabled:active:scale-92 disabled:opacity-35';
const toggle = `${transportButton} size-9 text-tertiary aria-pressed:text-key aria-pressed:bg-key/14`;
const skip = `${transportButton} size-12 text-primary`;

/** Shuffle, previous, play/pause, next, repeat — Liquid Glass deck or raised brushed-metal hardware keys. */
function Transport({ isRetro }: { isRetro: boolean }) {
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState();

  return (
    <div
      className={`mx-auto mt-[clamp(10px,1.8vh,18px)] mb-0 flex w-[min(100%,340px)] items-center justify-between ${
        isRetro
          ? 'rounded-pill border border-[#8e96a6]/80 bg-gradient-to-b from-white/55 to-black/15 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_4px_12px_rgba(0,0,0,0.16)]'
          : 'h-15'
      }`}
    >
      <button
        className={isRetro ? `${toggle} size-9 retro-hw-btn aria-pressed:text-blue` : `${toggle} enabled:hover:bg-white/10`}
        aria-label="Shuffle"
        aria-pressed={shuffle}
        onClick={() => {
          triggerTactileFeedback('tap');
          toggleShuffle();
        }}
      >
        <ShuffleIcon size={24} />
      </button>
      <button
        className={isRetro ? `${transportButton} size-11 retro-hw-btn` : `${skip} bg-white/6 enabled:hover:bg-white/14`}
        disabled={!hasTrack}
        aria-label="Previous"
        onClick={() => {
          triggerTactileFeedback('tap');
          previous();
        }}
      >
        <BackwardIcon size={30} />
      </button>
      <button
        className={`${transportButton} hero-play-btn size-14`}
        disabled={!hasTrack}
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => {
          triggerTactileFeedback('tap');
          togglePlay();
        }}
      >
        {playing ? <PauseIcon size={36} /> : <PlayIcon size={36} />}
      </button>
      <button
        className={isRetro ? `${transportButton} size-11 retro-hw-btn` : `${skip} bg-white/6 enabled:hover:bg-white/14`}
        disabled={!hasTrack}
        aria-label="Next"
        onClick={() => {
          triggerTactileFeedback('tap');
          next();
        }}
      >
        <ForwardIcon size={30} />
      </button>
      <button
        className={isRetro ? `${toggle} size-9 retro-hw-btn aria-pressed:text-blue` : `${toggle} enabled:hover:bg-white/10`}
        aria-label={repeat === 'one' ? 'Repeat one' : repeat === 'all' ? 'Repeat all' : 'Repeat'}
        aria-pressed={repeat !== 'off'}
        onClick={() => {
          triggerTactileFeedback('tap');
          cycleRepeat();
        }}
      >
        {repeat === 'one' ? <RepeatOneIcon size={24} /> : <RepeatIcon size={24} />}
      </button>
    </div>
  );
}

// Close, browser full screen, the column toggles and the speaker, in the corners.
const chromeButton =
  'grid size-8.5 max-md:size-11 place-items-center rounded-full text-secondary transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-quinary hover:text-primary active:scale-92';
const chrome = `absolute z-1 ${chromeButton}`;
const artworkLayer = 'absolute inset-0 size-full rounded-[inherit] object-cover opacity-0 transition-opacity duration-300 ease-in';
const ios = isIosDevice();

/** How long the pointer can rest before a playing music video hides its controls. */
const IDLE_MS = 3000;

/**
 * The full-screen player (report §7): the artwork on the left with the
 * track's names, the seek line and the transport under it; the lyrics, the
 * same am-lyrics panel as the side panel's, on the right; all over a mesh
 * gradient of the artwork's colours. With the lyrics closed, the artwork
 * column sits in the middle on its own, as Apple's does.
 *
 * A music video plays as Apple's do: on its own, it fills the window with
 * the names and transport over its foot, fading out while the pointer rests;
 * beside the lyrics or Up Next, it takes the artwork's place at 16:9.
 */
export function FullScreenPlayer() {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  // The queue's row for what's playing: it carries the album and each artist's channel.
  const track = usePlayer((s) => {
    const entry = s.queue[s.index]?.track;
    return entry && entry.videoId === s.nowPlaying?.videoId ? entry : null;
  });
  // Apple's animated sleeve over the cover, as the phone's now-playing shows it.
  const motion = useTrackMotion(nowPlaying?.title, nowPlaying?.artist, track?.album?.name);
  const { pathname } = useLocation();
  const openedAt = useRef(pathname);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const setFullScreen = useUi((s) => s.setFullScreen);
  const uiMode = useUi((s) => s.uiMode);
  const visualizerMode = useUi((s) => s.visualizerMode);
  const cycleVisualizerMode = useUi((s) => s.cycleVisualizerMode);
  const setSleepTimerOpen = useUi((s) => s.setSleepTimerOpen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);
  const setThemeModalOpen = useUi((s) => s.setThemeModalOpen);
  const timerPreset = useSleepTimer((s) => s.preset);
  const video = useHasVideo(nowPlaying?.videoId);
  // The right-hand column: the lyrics, Up Next, or nothing. Lyrics toggle bottom left, Up Next bottom right.
  // A music video opens on its own, without the lyrics.
  const [panel, setPanel] = useState<'lyrics' | 'queue' | null>(() =>
    nowPlaying && useVideo.getState().videoId === nowPlaying.videoId ? null : 'lyrics',
  );
  // Once the listener picks a column, a video arriving late doesn't take it away.
  const picked = useRef(false);
  const [idle, setIdle] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const [hudHint, setHudHint] = useState<string | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const showHudHint = (label: string) => {
    setHudHint(label);
    if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setHudHint(null), 1100);
  };
  useEffect(() => {
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, []);
  const browserFullScreen = useBrowserFullScreen();
  const { gestureHint, gestureHandlers } = usePlayerGestures({
    enabled: nowPlaying !== null,
    onSwipeUp: () => {
      togglePanel('lyrics');
      return panel === 'lyrics' ? 'Lyrics Closed' : 'Lyrics';
    },
    onSwipeDown: () => {
      setFullScreen(false);
    },
  });
  const close = useRef<HTMLButtonElement>(null);
  // Whether this player put the page in the browser's full screen, so closing it leaves it again.
  const enteredBrowserFullScreen = useRef(false);

  // The column follows the toggle alone: whether this track has lyrics, and
  // from which provider, is the panel's own business to say.
  const showLyrics = panel === 'lyrics';
  const showQueue = panel === 'queue';
  const togglePanel = (p: 'lyrics' | 'queue') => {
    picked.current = true;
    setPanel((on) => (on === p ? null : p));
  };

  useEffect(() => {
    if (video && !picked.current) setPanel(null);
  }, [video]);

  const wake = () => {
    setIdle(false);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), IDLE_MS);
  };
  useEffect(() => {
    wake();
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    return () => {
      if (enteredBrowserFullScreen.current && document.fullscreenElement) void document.exitFullscreen();
      opener?.focus({ preventScroll: true });
    };
  }, []);

  // A title, artist or album link went somewhere: get out of the way so the page shows.
  useEffect(() => {
    if (pathname !== openedAt.current) setFullScreen(false);
  }, [pathname, setFullScreen]);

  // Nothing left to show once the queue ends.
  useEffect(() => {
    if (!nowPlaying) setFullScreen(false);
  }, [nowPlaying, setFullScreen]);

  const toggleBrowserFullScreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      // The whole page, not this overlay: menus and dialogs portal to <body> and must stay visible.
      void document.documentElement.requestFullscreen().then(
        () => (enteredBrowserFullScreen.current = true),
        () => undefined,
      );
    }
  };

  if (!nowPlaying) return null;
  const { videoId, title, artist } = nowPlaying;
  const album = track?.album ?? null;
  // With a right-hand column (Lyrics or Up Next).
  const column = showLyrics || showQueue;
  // A music video on its own fills the window.
  const theater = video && !column;
  // ...and hides the controls and the pointer while it plays undisturbed.
  const hidden = theater && playing && idle ? ' pointer-events-none opacity-0' : '';

  const isRetro = uiMode === 'retro';
  useWakeLock(playing && showLyrics);
  const clockText = useMiniClock();
  const qualityBadge = nowPlaying.stream?.codec
    ? `${nowPlaying.stream.codec.toUpperCase()}${nowPlaying.stream.bitrateKbps ? ` · ${nowPlaying.stream.bitrateKbps}k` : ''}`
    : nowPlaying.streamInfo?.toUpperCase() || null;

  const themeCardClass = isRetro
    ? ' retro-ipod-screen p-0'
    : ' glass-stage-card border border-white/18 bg-black/28 p-5 max-md:p-3.5 backdrop-blur-lg';

  return (
    <div
      // Over everything but menus and dialogs, which portal above it. The on-dark colours come from tokens.css (data-full-screen).
      // --art, the artwork's side: Apple's 461px at 1440px wide, and never taller than the screen leaves room for.
      className="fixed inset-0 z-[calc(var(--z-contextual-menus)-2)] isolate flex flex-col animate-enter overflow-hidden text-primary [--art:clamp(140px,min(25vw,calc(100dvh-410px)),360px)] motion-reduce:[animation-name:fade-in] max-md:[--art:clamp(120px,min(62vw,calc(100dvh-390px)),300px)]"
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      data-full-screen
      data-ui-mode={uiMode}
      data-paused={!playing || undefined}
      onPointerMove={wake}
      onPointerDown={wake}
      onKeyDown={(e) => {
        wake();
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        const k = e.key.toLowerCase();
        if (k === 'l') {
          e.preventDefault();
          togglePanel('lyrics');
          showHudHint(showLyrics ? 'Lyrics Off' : 'Lyrics On');
        } else if (k === 'f' && document.fullscreenEnabled && !ios) {
          e.preventDefault();
          toggleBrowserFullScreen();
          showHudHint(browserFullScreen ? 'Exit Full Screen' : 'Full Screen');
        }
      }}
      style={theater && playing && idle ? { cursor: 'none' } : undefined}
    >
      {!isRetro && (
        <>
          <MeshBackdrop artworkUrl={nowPlaying.artworkUrl} playing={playing} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-2 opacity-65 transition-colors duration-500"
            style={{
              background:
                'radial-gradient(circle at 18% 22%, color-mix(in srgb, var(--keyColor) 36%, transparent), transparent 62%), radial-gradient(circle at 82% 78%, color-mix(in srgb, var(--keyColor) 24%, transparent), transparent 58%)',
            }}
          />
        </>
      )}
      {theater && (
        <div className="absolute inset-0 animate-fade-in bg-black">
          <VideoSurface fit="contain" className="size-full" />
        </div>
      )}

      {/* Band 1: Dedicated non-overlapping top header bar */}
      <header
        className={`relative z-30 flex shrink-0 items-center justify-between gap-2 px-[max(16px,var(--safe-left))] pt-[max(12px,var(--safe-top))] pr-[max(16px,var(--safe-right))] pb-3 transition-opacity duration-300${hidden} ${
          isRetro
            ? 'border-b border-[#8e96a6]/55 bg-gradient-to-b from-white/14 to-black/16 shadow-[0_2px_10px_rgba(0,0,0,0.18)]'
            : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            ref={close}
            className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors ${
              isRetro
                ? 'retro-hw-btn'
                : 'border border-white/14 bg-black/30 text-white/85 backdrop-blur-md hover:bg-black/45 hover:text-white'
            }`}
            aria-label="Close"
            onClick={() => setFullScreen(false)}
          >
            <X size={18} />
          </button>
        </div>

        {/* Center engraved status plate on wide viewports */}
        <div className="pointer-events-none hidden min-w-0 items-center gap-2 lg:flex">
          {isRetro ? (
            <span className="rounded-sm border border-[#8e96a6]/55 bg-black/8 px-2.5 py-1 text-[10px] font-bold tracking-[0.2em] text-secondary uppercase shadow-inner">
              ISO pod • Hi-Fi Deck
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/12 bg-black/28 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-white/75 uppercase backdrop-blur-md">
              <span className={`size-1.5 rounded-full ${playing ? 'bg-key animate-pulse' : 'bg-white/40'}`} aria-hidden="true" />
              <span>{playing ? 'Now Playing' : 'Paused'}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {video && <VideoQuality className={hidden} />}
          {document.fullscreenEnabled && !ios && (
            <button
              className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors ${
                isRetro
                  ? 'retro-hw-btn'
                  : 'border border-white/14 bg-black/30 text-white/85 backdrop-blur-md hover:bg-black/45 hover:text-white'
              }`}
              aria-label={browserFullScreen ? 'Exit full screen' : 'Enter full screen'}
              onClick={toggleBrowserFullScreen}
            >
              {browserFullScreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          )}
        </div>
      </header>

      {/* Band 2: Spacious non-overlapping main stage */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className={
            theater
              ? `absolute inset-x-0 bottom-0 flex justify-center bg-[linear-gradient(to_top,rgb(0_0_0/0.72),rgb(0_0_0/0.35)_55%,transparent)] px-6 pt-28 pb-6 transition-opacity duration-300${hidden}`
              : `fullscreen-body grid h-full min-h-0 items-center justify-center gap-x-[clamp(32px,5.5vw,96px)] px-[clamp(20px,6vw,96px)] py-3 max-md:px-4 max-md:py-2 ${
                  column
                    ? 'grid-cols-[var(--art)_minmax(0,44vw)] max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[minmax(0,1fr)_auto] max-md:items-stretch max-md:gap-y-3'
                    : 'grid-cols-[var(--art)]'
                }`
          }
          data-lyrics={column || undefined}
          onTouchStart={(e) => {
            swipeStartY.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (swipeStartY.current === null) return;
            const dy = (e.changedTouches[0]?.clientY ?? swipeStartY.current) - swipeStartY.current;
            swipeStartY.current = null;
            if (dy > 96 && !column) setFullScreen(false);
          }}
        >
          <section
            className={
              theater
                ? 'flex w-[min(720px,100%)] min-w-0 flex-col relative touch-none select-none'
                : `fullscreen-player-col relative flex max-h-full w-(--art) min-w-0 flex-col overflow-y-auto touch-none select-none${themeCardClass}${
                    column ? ' max-md:order-2 max-md:w-full' : ''
                  }`
            }
              aria-label="Player"
              {...gestureHandlers}
            >
          {(hudHint ?? gestureHint) && (
            <div
              className="pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-1 text-xs font-medium text-white shadow-md backdrop-blur-md"
              aria-live="polite"
            >
              {hudHint ?? gestureHint}
            </div>
          )}
          {!theater && isRetro && (
            <div className="retro-ipod-topbar flex items-center justify-between gap-2 px-3.5 py-2 text-[10px] font-bold tracking-[0.12em] uppercase">
              <div className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full bg-white/90 shadow-xs" aria-hidden="true" />
                <span>{playing ? 'Now Playing' : 'Paused'}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                {qualityBadge && (
                  <span className="rounded-sm bg-black/22 px-1.5 py-0.5 text-[9px] tracking-[0.08em]">
                    {qualityBadge}
                  </span>
                )}
                <span>{clockText}</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-2.5 w-4.5 items-center rounded-[2px] border border-white/85 p-[1px]"
                >
                  <span className="h-full w-3/4 rounded-[1px] bg-white" />
                </span>
              </div>
            </div>
          )}
          {!theater && !isRetro && qualityBadge && (
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/18 bg-black/32 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.1em] text-white/95 uppercase backdrop-blur-md">
                <span className={`size-1.5 rounded-full ${playing ? 'bg-key animate-pulse' : 'bg-white/50'}`} aria-hidden="true" />
                <span>{qualityBadge}</span>
              </span>
              <span className="rounded-pill bg-black/22 px-2 py-0.5 text-[10px] font-medium tracking-[0.12em] text-white/75 uppercase backdrop-blur-sm">
                {playing ? 'Liquid Glass' : 'Paused'}
              </span>
            </div>
          )}
          <div className={isRetro && !theater ? 'p-4 pb-2' : ''}>
          <div className="fullscreen-header-row flex flex-col">
            {/* Shrinks a touch while paused, as Apple's does. Beside a column, stays visible as a compact square above the title on phones. */}
            <div
              className={`fullscreen-art relative mx-auto rounded-[10px] transition-[scale,border-radius] duration-450 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none${
                column ? ' w-full max-md:mb-3 max-md:w-[clamp(64px,12dvh,104px)]' : ' w-full'
              }${video ? ' aspect-video overflow-hidden bg-black' : ' aspect-square'}${playing ? '' : ' scale-92'}${theater ? ' hidden' : ''}`}
            >
              {nowPlaying.artworkUrl && (
                <>
                  <img
                    key={`glow-${nowPlaying.artworkUrl}`}
                    // The radiosity glow: a small copy, blurred and saturated, behind the artwork.
                    className={`${artworkLayer} -z-1 translate-y-2 scale-96 blur-[20px] saturate-200 data-loaded:opacity-40${playing ? ' animate-artwork-pulse' : ''}`}
                    src={sizedArtwork(nowPlaying.artworkUrl, 60)}
                    alt=""
                    referrerPolicy="no-referrer"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
                  />
                  <div className="absolute inset-0 rounded-[inherit]">
                    <img
                      key={nowPlaying.artworkUrl}
                      className={`${artworkLayer} bg-[#ffffff12] shadow-[0_4px_10px_#0000001a] data-loaded:opacity-100`}
                      src={sizedArtwork(nowPlaying.artworkUrl, 600)}
                      alt=""
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
                    />
                    {/* Apple's motion artwork, over the cover once it's playing. */}
                    {motion && (
                      <MotionArtwork
                        key={motion.url}
                        motion={motion}
                        className="absolute inset-0 size-full rounded-[inherit] object-cover opacity-0 transition-opacity duration-600 ease-in data-ready:opacity-100"
                        playing={playing}
                      />
                    )}
                  </div>
                </>
              )}
              {video && !theater && <VideoSurface className="absolute inset-0" />}
            </div>

            <div className={`fullscreen-track-details flex items-center gap-3${theater ? '' : ' mt-[clamp(16px,2.6vh,32px)]'}${column ? ' max-md:mt-0' : ''}`}>
              {/* As the mini player's: the title opens the album, each credited name its artist. */}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex min-w-0 items-center">
                  <PageLink
                    className={`min-w-0 max-w-full self-start truncate type-[700_18px/23px] tracking-[-0.015em] ${pageLink}`}
                    href={albumHref(album?.id ?? null)}
                    resolve={() => albumPageFor(videoId, album, [title, artist].filter(Boolean).join(' '))}
                  >
                    {title}
                  </PageLink>
                  {track?.explicit && <ExplicitBadge size={14} />}
                </div>
                <span className="truncate type-title-3 text-secondary">
                  {artist && <Credits videoId={videoId} line={artist} artists={track?.artists ?? []} className={pageLink} />}
                  {artist && album?.name && ' — '}
                  {album?.name && (
                    <PageLink
                      className={pageLink}
                      href={albumHref(album.id ?? null)}
                      resolve={() => albumPageFor(videoId, album, [title, artist].filter(Boolean).join(' '))}
                    >
                      {album.name}
                    </PageLink>
                  )}
                </span>
              </div>
              <FavoriteButton
                videoId={nowPlaying.videoId}
                className={`grid size-8 flex-none place-items-center rounded-full transition-colors ${
                  isRetro
                    ? 'retro-hw-btn'
                    : 'border border-white/12 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                }`}
                size={18}
              />
              {track && (
                <button
                  type="button"
                  aria-label="Share Song & Lyrics"
                  title="Share Song & Lyrics Card"
                  onClick={() => useUi.getState().setShareTrack(track)}
                  className={`grid size-8 flex-none place-items-center rounded-full transition-colors ${
                    isRetro
                      ? 'retro-hw-btn'
                      : 'border border-white/12 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                  }`}
                >
                  <Share2 size={16} />
                </button>
              )}
              {track && (
                <TrackMenu
                  track={track}
                  className={`grid size-8 flex-none place-items-center rounded-full transition-colors ${
                    isRetro
                      ? 'retro-hw-btn'
                      : 'border border-white/12 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                  }`}
                  placement="above-end"
                />
              )}
            </div>
          </div>

          </div>

          <div className={`fullscreen-controls-col flex min-w-0 flex-col ${isRetro && !theater ? 'px-4 pt-1 pb-4' : ''}`}>
            <Scrubber isRetro={isRetro} />
            <Transport isRetro={isRetro} />
            {visualizerMode !== 'off' && (
              <div
                className={`fullscreen-visualizer-wrap mt-3.5 w-full overflow-hidden rounded-[12px] px-3 py-2 animate-fade-in ${
                  isRetro
                    ? 'border border-[#8e96a6]/55 bg-black/14 shadow-inner'
                    : 'border border-white/10 bg-white/[0.04] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                }`}
              >
                <AudioVisualizer mode={visualizerMode} className="h-9 w-full" barCount={28} />
              </div>
            )}
          </div>
        </section>

        {showLyrics && (
          <section
            className="fullscreen-lyrics-shell flex h-[min(100%,640px)] max-h-full min-h-0 animate-fade-in flex-col overflow-hidden self-center max-md:h-full [@media(orientation:landscape)_and_(max-height:580px)]:h-full"
            aria-label="Lyrics"
          >
            {isRetro ? (
              <div className="retro-ipod-topbar flex shrink-0 items-center justify-between gap-2 px-3.5 py-2 text-[10px] font-bold tracking-[0.12em] uppercase [@media(orientation:landscape)_and_(max-height:580px)]:py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className={`inline-block size-2 rounded-full ${playing ? 'bg-white animate-pulse' : 'bg-white/60'}`} aria-hidden="true" />
                  <span>Lyrics</span>
                </div>
                <span className="rounded-sm bg-black/22 px-1.5 py-0.5 text-[9px] tracking-[0.08em]">
                  Live Sync
                </span>
              </div>
            ) : (
              <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-4 py-2 text-[10px] font-bold tracking-[0.14em] text-white/65 uppercase [@media(orientation:landscape)_and_(max-height:580px)]:py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className={`inline-block size-1.5 rounded-full ${playing ? 'bg-key animate-pulse' : 'bg-white/35'}`} aria-hidden="true" />
                  <span>Lyrics</span>
                </div>
                <span className="rounded-pill border border-white/10 bg-white/[0.07] px-2 py-0.5 text-[9px] text-white/82">
                  Synced
                </span>
              </div>
            )}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <LyricsPanel variant="full" />
            </div>
          </section>
        )}
        {showQueue && (
          <section
            className="fullscreen-lyrics-shell flex h-[min(100%,640px)] max-h-full min-h-0 animate-fade-in flex-col overflow-hidden self-center max-md:h-full [@media(orientation:landscape)_and_(max-height:580px)]:h-full"
            aria-label="Up Next"
          >
            {isRetro ? (
              <div className="retro-ipod-topbar flex shrink-0 items-center justify-between gap-2 px-3.5 py-2 text-[10px] font-bold tracking-[0.12em] uppercase [@media(orientation:landscape)_and_(max-height:580px)]:py-1.5">
                <span>Up Next</span>
                <span className="rounded-sm bg-black/22 px-1.5 py-0.5 text-[9px] tracking-[0.08em]">Queue</span>
              </div>
            ) : (
              <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-4 py-2 text-[10px] font-bold tracking-[0.14em] text-white/65 uppercase [@media(orientation:landscape)_and_(max-height:580px)]:py-1.5">
                <span>Up Next</span>
                <span className="rounded-pill border border-white/10 bg-white/[0.07] px-2 py-0.5 text-[9px] text-white/82">
                  Queue
                </span>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-1 [mask-image:linear-gradient(180deg,#000_calc(100%-48px),transparent)]">
              <UpNext />
            </div>
          </section>
        )}
        </div>
      </div>

      {/* Band 3: Dedicated balanced bottom dock */}
      <footer
        className={`relative z-20 flex shrink-0 items-center justify-between gap-2 px-[max(16px,var(--safe-left))] pt-2.5 pr-[max(16px,var(--safe-right))] pb-[max(12px,var(--safe-bottom))] transition-opacity duration-300${hidden} ${
          isRetro
            ? 'border-t border-[#8e96a6]/55 bg-gradient-to-b from-black/10 to-black/22 shadow-[0_-2px_10px_rgba(0,0,0,0.16)]'
            : ''
        }`}
      >
        <div
          className={`flex items-center gap-1 ${
            isRetro
              ? ''
              : 'rounded-pill border border-white/12 bg-black/32 px-1.5 py-1 shadow-[0_10px_28px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl'
          }`}
        >
          <button
            className={`${chromeButton} relative ${
              isRetro
                ? showLyrics
                  ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                  : 'retro-hw-btn'
                : showLyrics
                  ? 'bg-white/16 text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label="Lyrics"
            title="Lyrics (L)"
            aria-pressed={showLyrics}
            onClick={() => togglePanel('lyrics')}
          >
            {showLyrics ? <LyricsActiveIcon size={17} /> : <LyricsIcon size={17} />}
            {showLyrics && !isRetro && (
              <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-key" aria-hidden="true" />
            )}
          </button>

          <button
            className={`relative flex h-8.5 max-md:h-11 items-center justify-center gap-1.5 rounded-full transition-all duration-150 active:scale-94 cursor-pointer ${
              visualizerMode !== 'off' ? 'px-2.5' : 'w-8.5 max-md:w-11'
            } ${
              isRetro
                ? visualizerMode !== 'off'
                  ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                  : 'retro-hw-btn'
                : visualizerMode !== 'off'
                  ? 'bg-white/12 text-white hover:bg-white/18'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label={`Visualizer (${visualizerMode})`}
            title={`Visualizer: ${visualizerMode.toUpperCase()} (Click to cycle)`}
            onClick={() => {
              cycleVisualizerMode();
              const next = useUi.getState().visualizerMode;
              showHudHint(`Visualizer: ${next === 'off' ? 'Off' : next[0]!.toUpperCase() + next.slice(1)}`);
            }}
          >
            <AudioLines size={16} className={visualizerMode !== 'off' && !isRetro ? 'text-key' : undefined} />
            {visualizerMode !== 'off' && (
              <span className="hidden text-[11px] font-semibold capitalize sm:inline">
                {visualizerMode}
              </span>
            )}
          </button>

          <button
            className={`${chromeButton} relative ${
              isRetro
                ? timerPreset !== 'off'
                  ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                  : 'retro-hw-btn'
                : timerPreset !== 'off'
                  ? 'bg-white/14 text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label="Sleep Timer"
            title="Sleep Timer"
            onClick={() => setSleepTimerOpen(true)}
          >
            <Moon size={16} />
            {timerPreset !== 'off' && (
              <span className={`absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ${isRetro ? 'bg-white' : 'bg-key'}`} />
            )}
          </button>

          <button
            className={`${chromeButton} ${
              isRetro ? 'retro-hw-btn' : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label="Equalizer"
            title="Equalizer & Bass Boost"
            onClick={() => setEqualizerOpen(true)}
          >
            <Sliders size={16} />
          </button>

          <button
            className={`${chromeButton} ${
              isRetro ? 'retro-hw-btn' : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label="Themes & Styling"
            title="Themes & Accent Colors"
            onClick={() => setThemeModalOpen(true)}
          >
            <Palette size={16} />
          </button>
        </div>

        {/* Right dock: Up Next + Volume */}
        <div
          className={`group/actions relative flex items-center gap-1 [--volume-gap:36px] transition-opacity duration-300 ${
            isRetro
              ? ''
              : 'rounded-pill border border-white/12 bg-black/32 px-1.5 py-1 shadow-[0_10px_28px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl'
          }`}
          data-volume-open={volumeOpen || undefined}
          onPointerLeave={() => setVolumeOpen(false)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVolumeOpen(false);
          }}
        >
          <button
            className={`${chromeButton} ${fadeForVolume} relative ${
              isRetro
                ? showQueue
                  ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                  : 'retro-hw-btn'
                : showQueue
                  ? 'bg-white/16 text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
            aria-label="Up Next"
            title="Up Next (Q)"
            aria-pressed={showQueue}
            onClick={() => togglePanel('queue')}
          >
            <UpNextIcon size={17} />
            {showQueue && !isRetro && (
              <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-key" aria-hidden="true" />
            )}
          </button>
          {!ios && (
            <VolumeControl
              open={volumeOpen}
              onOpen={() => setVolumeOpen(true)}
              className={`${chromeButton} ${isRetro ? 'retro-hw-btn' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              iconSize={16}
            />
          )}
        </div>
      </footer>
    </div>
  );
}
