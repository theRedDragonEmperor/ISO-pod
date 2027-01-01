import { Maximize2, Moon, Palette, PictureInPicture, Share2, Sliders, SlidersHorizontal } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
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
import { FavoriteButton } from '@/components/music/FavoriteButton';
import { triggerTactileFeedback } from '@/lib/haptics';
import { isIosDevice } from '@/lib/platform';
import type { Track } from '@/data/music/types';
import { usePlayer } from '@/state/player';
import { formatSleepTimerRemaining, useSleepTimer } from '@/state/sleepTimer';
import { useUi } from '@/state/ui';
import { Lcd } from './Lcd';
import { usePlayerGestures } from './usePlayerGestures';
import { fadeForVolume, VolumeControl } from './VolumeControl';

const control =
  'grid place-items-center rounded-full disabled:opacity-35 transition-[transform,background-color,color,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-106 active:scale-92 cursor-pointer';
const toggle = `${control} size-7 text-secondary aria-pressed:text-key aria-pressed:bg-key/12 hover:bg-primary/8`;
const transport = `${control} size-8 text-primary hover:bg-primary/8`;
const primaryTransport = `${control} size-9 bg-primary/12 text-primary hover:bg-primary/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]`;
const action =
  'grid size-8 place-items-center rounded-full text-primary aria-pressed:text-key aria-pressed:bg-key/12 hover:bg-primary/8 transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-106 active:scale-92 cursor-pointer';
// The actions the volume level slides in over: they fade out while it's open.
const fading = `${action} ${fadeForVolume}`;

const ios = isIosDevice();
// made by TheRedDragon

/** Sleek contextual popover keeping the floating PlayerBar spacious and uncrowded. */
function QuickToolsMenu({ className, track }: { className?: string; track: Track | null }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const setSleepTimerOpen = useUi((s) => s.setSleepTimerOpen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);
  const setThemeModalOpen = useUi((s) => s.setThemeModalOpen);
  const toggleMiniPlayer = useUi((s) => s.toggleMiniPlayer);
  const miniPlayerOpen = useUi((s) => s.miniPlayerOpen);
  const setFullScreen = useUi((s) => s.setFullScreen);
  const setShareTrack = useUi((s) => s.setShareTrack);
  const timerPreset = useSleepTimer((s) => s.preset);
  const timerRemainingSec = useSleepTimer((s) => s.remainingSec);
  const close = useCallback(() => setAnchor(null), []);

  return (
    <>
      <button
        className={`${className} relative`}
        aria-label="Audio & Display Tools"
        title="Audio & Display Tools"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        data-open={anchor !== null || undefined}
        onClick={(e) => {
          e.stopPropagation();
          setAnchor(anchor ? null : e.currentTarget);
        }}
      >
        <SlidersHorizontal size={16} />
        {timerPreset !== 'off' && (
          <span className="absolute top-1.5 right-1 size-1.5 rounded-full bg-key shadow-[0_0_6px_var(--keyColor)]" />
        )}
      </button>
      {anchor && (
        <Menu anchor={anchor} placement="above-end" onClose={close} label="Audio & Playback Tools">
          <MenuHeader>Audio & Display</MenuHeader>
          <MenuItem
            icon={<Moon size={15} />}
            onSelect={() => {
              close();
              setSleepTimerOpen(true);
            }}
            trailing={
              timerPreset !== 'off' ? (
                <span className="font-mono text-[11px] font-semibold text-key">
                  {formatSleepTimerRemaining(timerRemainingSec, timerPreset)}
                </span>
              ) : undefined
            }
          >
            Sleep Timer
          </MenuItem>
          <MenuItem
            icon={<Sliders size={15} />}
            onSelect={() => {
              close();
              setEqualizerOpen(true);
            }}
          >
            Equalizer & Bass
          </MenuItem>
          <MenuItem
            icon={<Palette size={15} />}
            onSelect={() => {
              close();
              setThemeModalOpen(true);
            }}
          >
            Themes & Colors
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={<PictureInPicture size={15} />}
            onSelect={() => {
              close();
              toggleMiniPlayer();
            }}
          >
            {miniPlayerOpen ? 'Close Mini Player' : 'Floating Mini Player'}
          </MenuItem>
          {track && (
            <>
              <MenuItem
                icon={<Share2 size={15} />}
                onSelect={() => {
                  close();
                  setShareTrack(track);
                }}
              >
                Share Song & Lyrics
              </MenuItem>
              <MenuItem
                icon={<Maximize2 size={15} />}
                onSelect={() => {
                  close();
                  setFullScreen(true);
                }}
              >
                Full Screen Player
              </MenuItem>
            </>
          )}
        </Menu>
      )}
    </>
  );
}

/** The floating glass player pill (iPad 768px+ & Desktop). */
export function PlayerBar() {
  const sidePanel = useUi((s) => s.sidePanel);
  const toggleSidePanel = useUi((s) => s.toggleSidePanel);
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? null);
  // The queue's entry for what's playing.
  const track = usePlayer((s) => {
    const entry = s.queue[s.index]?.track;
    return entry && entry.videoId === s.nowPlaying?.videoId ? entry : null;
  });
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const setFullScreen = useUi((s) => s.setFullScreen);
  const uiMode = useUi((s) => s.uiMode);
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState();
  const [volumeOpen, setVolumeOpen] = useState(false);
  const isPanelOpen = sidePanel !== null;
  const isRetro = uiMode === 'retro';
  const { gestureHint, gestureHandlers } = usePlayerGestures({
    enabled: hasTrack,
    onSwipeUp: () => {
      setFullScreen(true);
      return 'Full Screen';
    },
    onSwipeDown: () => {
      toggleSidePanel('lyrics');
      return sidePanel === 'lyrics' ? 'Lyrics Closed' : 'Lyrics';
    },
  });

  return (
    <div
      className="pointer-events-none absolute right-(--safe-right) bottom-[calc(var(--player-bottom-offset)+var(--safe-bottom))] left-[calc(var(--web-navigation-width)+var(--safe-left))] z-[calc(var(--z-web-chrome)-1)] flex justify-center px-3 md:px-4 lg:px-5 transition-[padding-inline-end] duration-(--duration-panel) ease-panel md:data-[panel-open=true]:pe-[calc(var(--side-panel-width)+16px)] lg:data-[panel-open=true]:pe-[calc(var(--side-panel-width)+24px)] max-md:hidden"
      data-panel-open={isPanelOpen}
    >
      <div
        className={`glass-pill group/pill pointer-events-auto relative grid h-(--player-pill-height) w-[min(920px,100%)] max-w-[920px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden px-3 md:px-3.5 lg:gap-3 lg:px-4 transition-[width,height,border-radius,box-shadow] duration-300 touch-none select-none ${
          isRetro ? 'rounded-[14px]' : 'rounded-pill'
        }`}
        role="region"
        aria-label="Player"
        {...gestureHandlers}
      >
        {gestureHint && (
          <div
            className="pointer-events-none absolute top-1 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white shadow-sm backdrop-blur-md"
            aria-live="polite"
          >
            {gestureHint}
          </div>
        )}

        {/* Left: compact, balanced transport cluster */}
        <div className="flex shrink-0 items-center gap-1 lg:gap-1.5">
          <button
            className={`${toggle} ${isPanelOpen ? 'hidden' : 'max-xl:hidden'}`}
            aria-label="Shuffle"
            aria-pressed={shuffle}
            onClick={toggleShuffle}
          >
            <ShuffleIcon size={24} />
          </button>
          <button
            className={isRetro ? `${control} size-8 retro-hw-btn` : transport}
            disabled={!hasTrack}
            aria-label="Previous"
            onClick={() => {
              triggerTactileFeedback('tap');
              previous();
            }}
          >
            <BackwardIcon size={22} />
          </button>
          <button
            className={
              isRetro
                ? `${control} size-9 bg-gradient-to-b from-[#5bb0ff] to-[#146ef5] text-white border border-[#0c4fb8] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_2px_6px_rgba(0,0,0,0.28)]`
                : primaryTransport
            }
            disabled={!hasTrack}
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={() => {
              triggerTactileFeedback('tap');
              togglePlay();
            }}
          >
            {playing ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
          </button>
          <button
            className={isRetro ? `${control} size-8 retro-hw-btn` : transport}
            disabled={!hasTrack}
            aria-label="Next"
            onClick={() => {
              triggerTactileFeedback('tap');
              next();
            }}
          >
            <ForwardIcon size={22} />
          </button>
          <button
            className={`${toggle} ${isPanelOpen ? 'hidden' : 'max-xl:hidden'}`}
            aria-label={repeat === 'one' ? 'Repeat one' : repeat === 'all' ? 'Repeat all' : 'Repeat'}
            aria-pressed={repeat !== 'off'}
            onClick={cycleRepeat}
          >
            {repeat === 'one' ? <RepeatOneIcon size={24} /> : <RepeatIcon size={24} />}
          </button>
        </div>

        {/* Center: spacious non-overlapping LCD readout */}
        <div className="h-full min-w-0 flex-1 overflow-hidden">
          <Lcd />
        </div>

        {/* Right: clean max-5 action cluster so LCD never crushes */}
        <div
          className="group/actions relative flex shrink-0 items-center justify-end gap-0.5 lg:gap-1"
          data-volume-open={volumeOpen || undefined}
          onPointerLeave={() => setVolumeOpen(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setVolumeOpen(false);
          }}
        >
          <FavoriteButton videoId={videoId} className={`${fading} max-lg:hidden`} />
          <button
            className={fading}
            aria-label="Lyrics"
            title="Lyrics (L)"
            aria-pressed={sidePanel === 'lyrics'}
            onClick={() => toggleSidePanel('lyrics')}
          >
            {sidePanel === 'lyrics' ? <LyricsActiveIcon size={18} /> : <LyricsIcon size={18} />}
          </button>
          <button
            className={fading}
            aria-label="Up Next"
            title="Up Next (Q)"
            aria-pressed={sidePanel === 'up-next'}
            onClick={() => toggleSidePanel('up-next')}
          >
            <UpNextIcon size={18} />
          </button>
          {!ios && <VolumeControl open={volumeOpen} onOpen={() => setVolumeOpen(true)} className={action} />}
          <QuickToolsMenu className={action} track={track} />
        </div>
      </div>
    </div>
  );
}
