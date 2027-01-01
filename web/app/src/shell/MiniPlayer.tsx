import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  PictureInPicture2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackwardIcon,
  ForwardIcon,
  PauseIcon,
  PlayIcon,
} from '@/components/icons/Transport';
import { AudioVisualizer } from '@/components/music/AudioVisualizer';
import { LogoMark } from '@/components/icons/LogoMark';
import { sizedArtwork } from '@/lib/artwork';
import { triggerTactileFeedback } from '@/lib/haptics';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { useScrubber } from './useScrubber';

function clampPosition(x: number, y: number, cardW: number, cardH: number) {
  const maxX = Math.max(12, window.innerWidth - Math.min(cardW, window.innerWidth - 24) - 12);
  const maxY = Math.max(12, window.innerHeight - Math.min(cardH, window.innerHeight - 24) - 12);
  return {
    x: Math.max(12, Math.min(maxX, x)),
    y: Math.max(12, Math.min(maxY, y)),
  };
}

export function MiniPlayer() {
  const miniPlayerOpen = useUi((s) => s.miniPlayerOpen);
  const setMiniPlayerOpen = useUi((s) => s.setMiniPlayerOpen);
  const setFullScreen = useUi((s) => s.setFullScreen);
  const uiMode = useUi((s) => s.uiMode);
  const visualizerMode = useUi((s) => s.visualizerMode);
  const isRetro = uiMode === 'retro';

  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const hasTrack = nowPlaying !== null;
  const { togglePlay, next, previous } = usePlayer.getState();

  const [expanded, setExpanded] = useState(false);
  const [pos, setPos] = useState({ x: 20, y: 92 });
  const isDragging = useRef(false);
  const dragStart = useRef({ mouseX: 0, mouseY: 0, startX: 0, startY: 0 });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const { bar, elapsed, remaining, handlers } = useScrubber();

  const reclamp = useCallback(() => {
    const el = cardRef.current;
    const width = el?.offsetWidth ?? 340;
    const height = el?.offsetHeight ?? (expanded ? 420 : 184);
    setPos((prev) => clampPosition(prev.x, prev.y, width, height));
  }, [expanded]);

  useEffect(() => {
    if (!miniPlayerOpen) return;
    reclamp();
    window.addEventListener('resize', reclamp);
    window.addEventListener('orientationchange', reclamp);
    return () => {
      window.removeEventListener('resize', reclamp);
      window.removeEventListener('orientationchange', reclamp);
    };
  }, [miniPlayerOpen, expanded, reclamp]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, input, a, [role="slider"], [data-scrubber]')) return;
    isDragging.current = true;
    dragStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: pos.x,
      startY: pos.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    const dx = dragStart.current.mouseX - e.clientX;
    const dy = dragStart.current.mouseY - e.clientY;
    const el = cardRef.current;
    const width = el?.offsetWidth ?? 340;
    const height = el?.offsetHeight ?? 200;
    setPos(clampPosition(dragStart.current.startX + dx, dragStart.current.startY + dy, width, height));
  };

  const handlePointerUp = () => {
    isDragging.current = false;
  };

  const toggleNativePip = async () => {
    try {
      const activeVideo = document.querySelector('video') as HTMLVideoElement | null;
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (activeVideo) {
        await activeVideo.requestPictureInPicture();
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        if (ctx && nowPlaying?.artworkUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = sizedArtwork(nowPlaying.artworkUrl, 400);
          img.onload = async () => {
            ctx.drawImage(img, 0, 0, 400, 400);
            const stream = canvas.captureStream();
            const tempVideo = document.createElement('video');
            tempVideo.srcObject = stream;
            tempVideo.muted = true;
            await tempVideo.play();
            await tempVideo.requestPictureInPicture();
          };
        }
      }
    } catch (err) {
      console.warn('PiP not supported or cancelled:', err);
    }
  };

  if (!miniPlayerOpen || !hasTrack) return null;

  const headerBtn = isRetro
    ? 'grid size-6 cursor-pointer place-items-center rounded-[5px] text-white/90 transition-colors hover:bg-white/22 hover:text-white active:scale-92'
    : 'grid size-6 cursor-pointer place-items-center rounded-full text-white/70 transition-colors hover:bg-white/14 hover:text-white active:scale-92';

  return (
    <div
      ref={cardRef}
      data-mini-player=""
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        right: `${pos.x}px`,
        bottom: `${pos.y}px`,
      }}
      className={`fixed z-(--z-modal) w-[min(340px,calc(100vw-24px))] animate-zoom cursor-grab overflow-hidden text-primary select-none active:cursor-grabbing ${
        isRetro
          ? 'rounded-[14px] border-[1.5px] border-(--retro-bevel)'
          : 'rounded-[22px] border border-white/16 bg-[linear-gradient(155deg,rgba(24,26,32,0.82),rgba(12,13,18,0.88))] [backdrop-filter:saturate(2.1)_blur(34px)]'
      }`}
      role="region"
      aria-label="Floating Mini Player"
    >
      {/* Top chrome bar */}
      <div
        className={`flex items-center justify-between px-3.5 py-2 ${
          isRetro
            ? 'border-b border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
            : 'border-b border-white/[0.08] bg-white/[0.03]'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${
              isRetro
                ? playing
                  ? 'bg-white animate-pulse'
                  : 'bg-white/60'
                : playing
                  ? 'bg-key animate-pulse shadow-[0_0_8px_var(--keyColor)]'
                  : 'bg-white/40'
            }`}
            aria-hidden="true"
          />
          <span
            className={`text-[10px] font-bold tracking-[0.14em] uppercase ${
              isRetro ? 'text-white [text-shadow:0_1px_1px_rgba(0,0,0,0.3)]' : 'text-white/75'
            }`}
          >
            {isRetro ? 'iPod Mini Deck' : 'Mini Player'}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void toggleNativePip()}
            className={headerBtn}
            title="Picture in Picture"
            aria-label="Picture in Picture"
          >
            <PictureInPicture2 size={13} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={headerBtn}
            title={expanded ? 'Compact view' : 'Expand artwork'}
            aria-label={expanded ? 'Compact view' : 'Expand artwork'}
          >
            {expanded ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
          <button
            type="button"
            onClick={() => {
              setMiniPlayerOpen(false);
              setFullScreen(true);
            }}
            className={headerBtn}
            title="Open Full Screen Player"
            aria-label="Open Full Screen Player"
          >
            <ArrowUpRight size={14} />
          </button>
          <button
            type="button"
            onClick={() => setMiniPlayerOpen(false)}
            className={headerBtn}
            title="Close Mini Player"
            aria-label="Close Mini Player"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Main interior deck */}
      <div className={isRetro ? 'm-2.5 retro-lcd-well p-2.5' : 'p-3.5'}>
        {expanded && (
          <div
            className={`relative mb-3 aspect-square w-full overflow-hidden ${
              isRetro
                ? 'rounded-[8px] border border-(--retro-bevel) shadow-sm'
                : 'rounded-[14px] border border-white/12 shadow-[0_12px_30px_rgba(0,0,0,0.45)]'
            }`}
          >
            {nowPlaying.artworkUrl ? (
              <img
                src={sizedArtwork(nowPlaying.artworkUrl, 400)}
                alt=""
                referrerPolicy="no-referrer"
                className="size-full object-cover"
                decoding="async"
              />
            ) : (
              <div className="grid size-full place-items-center bg-joe text-tertiary">
                <LogoMark size={38} />
              </div>
            )}
            {visualizerMode !== 'off' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-14 items-end bg-gradient-to-t from-black/75 via-black/25 to-transparent p-2.5">
                <AudioVisualizer mode={visualizerMode} barCount={20} className="h-7 w-full" />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          {!expanded && (
            <button
              type="button"
              onClick={() => setFullScreen(true)}
              aria-label="Open full screen player"
              className={`relative size-12 shrink-0 cursor-pointer overflow-hidden bg-joe transition-transform active:scale-95 ${
                isRetro
                  ? 'rounded-[6px] border border-(--retro-bevel) shadow-xs'
                  : 'rounded-[10px] border border-white/14 shadow-md'
              }`}
            >
              {nowPlaying.artworkUrl ? (
                <img
                  src={sizedArtwork(nowPlaying.artworkUrl, 96)}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                  decoding="async"
                />
              ) : (
                <span className="grid size-full place-items-center text-tertiary">
                  <LogoMark size={20} />
                </span>
              )}
            </button>
          )}

          <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
            <span className={`truncate type-body-emphasized ${isRetro ? 'text-primary' : 'text-white'}`}>
              {nowPlaying.title}
            </span>
            <span className={`truncate type-caption-2 ${isRetro ? 'text-secondary' : 'text-white/65'}`}>
              {nowPlaying.artist}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback('tap');
                previous();
              }}
              disabled={!hasTrack}
              className={`grid size-7 cursor-pointer place-items-center rounded-full transition-all active:scale-90 disabled:opacity-35 ${
                isRetro
                  ? 'retro-hw-btn'
                  : 'text-white/75 hover:bg-white/12 hover:text-white'
              }`}
              aria-label="Previous"
            >
              <BackwardIcon size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback('tap');
                togglePlay();
              }}
              disabled={!hasTrack}
              className={`grid size-8.5 cursor-pointer place-items-center rounded-full text-white transition-all hover:brightness-108 active:scale-92 disabled:opacity-35 ${
                isRetro
                  ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_2px_6px_rgba(0,0,0,0.28)]'
                  : 'bg-key shadow-[0_4px_14px_color-mix(in_srgb,var(--keyColor)_45%,transparent)]'
              }`}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
            </button>
            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback('tap');
                next();
              }}
              disabled={!hasTrack}
              className={`grid size-7 cursor-pointer place-items-center rounded-full transition-all active:scale-90 disabled:opacity-35 ${
                isRetro
                  ? 'retro-hw-btn'
                  : 'text-white/75 hover:bg-white/12 hover:text-white'
              }`}
              aria-label="Next"
            >
              <ForwardIcon size={18} />
            </button>
          </div>
        </div>

        {/* Scrubber */}
        <div className="mt-2.5">
          <div className="group/hit flex h-3.5 cursor-pointer touch-none items-center" data-scrubber {...handlers}>
            <div
              className={`relative h-1 w-full overflow-hidden rounded-full transition-[height] duration-150 group-hover/hit:h-1.5 ${
                isRetro ? 'bg-black/15 shadow-inner' : 'bg-white/15'
              }`}
              aria-hidden="true"
            >
              <div
                ref={bar}
                className={`relative size-full origin-left scale-x-(--progress) [--progress:0] ${
                  isRetro
                    ? 'bg-gradient-to-b from-[#5bb0ff] to-[#146ef5]'
                    : 'bg-key shadow-[0_0_8px_color-mix(in_srgb,var(--keyColor)_65%,transparent)]'
                }`}
              />
            </div>
          </div>
          <div
            className={`mt-0.5 flex justify-between text-[10px] leading-[12px] font-medium tabular-nums ${
              isRetro ? 'text-secondary' : 'text-white/50'
            }`}
          >
            <span ref={elapsed}>0:00</span>
            <span ref={remaining}>0:00</span>
          </div>
        </div>

        {!expanded && visualizerMode !== 'off' && (
          <div className="mt-1.5 h-3.5 overflow-hidden rounded-full opacity-80">
            <AudioVisualizer mode={visualizerMode} barCount={22} className="h-full w-full" />
          </div>
        )}
      </div>
    </div>
  );
}
