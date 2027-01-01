import { useEffect, useRef } from 'react';
import { VolumeIcon } from '@/components/icons/Transport';
import { useDacAudio } from '@/state/dacAudio';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { nextVolumeFromWheel } from './wheelVolume';

/** What the volume capsule slides in over: neighbouring controls fade out cleanly while open. */
export const fadeForVolume =
  'transition-opacity duration-150 group-data-volume-open/actions:pointer-events-none group-data-volume-open/actions:opacity-0';

interface VolumeControlProps {
  open: boolean;
  onOpen: () => void;
  /** The speaker button's own styling, so it aligns with surrounding buttons. */
  className: string;
  iconSize?: number;
}

/**
 * Mouse-wheel volume over the control (native passive:false listener so
 * scrolling adjusts volume smoothly without scrolling the underlying page).
 */
function useVolumeWheel(onStep: () => void) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { dacDirectMode, lockUnityVolume } = useDacAudio.getState();
      if (dacDirectMode && lockUnityVolume) return;
      const { volume, setVolume } = usePlayer.getState();
      const next = nextVolumeFromWheel(volume, e.deltaY);
      if (next === volume) return;
      e.preventDefault();
      onStep();
      setVolume(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onStep]);
  return ref;
}

export function VolumeControl({ open, onOpen, className, iconSize = 18 }: VolumeControlProps) {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const setVolume = usePlayer((s) => s.setVolume);
  const toggleMute = usePlayer((s) => s.toggleMute);
  const dacDirectMode = useDacAudio((s) => s.dacDirectMode);
  const lockUnityVolume = useDacAudio((s) => s.lockUnityVolume);
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';
  const unityLocked = dacDirectMode && lockUnityVolume;
  const level = muted ? 0 : unityLocked ? 1 : volume;
  const pct = Math.round(level * 100);
  const wheelRef = useVolumeWheel(onOpen);

  return (
    <span
      ref={wheelRef}
      className="relative inline-flex shrink-0 items-center"
      onPointerEnter={onOpen}
    >
      {/* Anchored strictly to the LEFT of the speaker button — never collides with the icon */}
      <div
        data-open={open || undefined}
        className={`absolute top-1/2 right-[calc(100%+8px)] z-30 flex h-8 w-[142px] -translate-y-1/2 items-center gap-2 rounded-full px-2.5 transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          open
            ? 'pointer-events-auto translate-x-0 opacity-100'
            : 'pointer-events-none translate-x-2 opacity-0'
        } ${
          isRetro
            ? 'retro-lcd-well border border-(--retro-bevel) shadow-[0_6px_16px_rgba(0,0,0,0.28)]'
            : 'border border-white/15 bg-black/72 shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-xl'
        }`}
      >
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={level}
          disabled={unityLocked}
          aria-label={unityLocked ? 'Volume locked at 0 dB (100%)' : 'Volume'}
          title={unityLocked ? 'Unity Hardware Volume Lock (0 dB) active — adjust volume on your DAC' : `Volume ${pct}%`}
          tabIndex={open ? 0 : -1}
          style={{
            background: isRetro
              ? `linear-gradient(to right, #146ef5 ${pct}%, rgba(16,22,34,0.18) ${pct}%)`
              : `linear-gradient(to right, var(--keyColor, #fa243c) ${pct}%, rgba(255,255,255,0.2) ${pct}%)`,
          }}
          className={`volume-range h-[4px] min-w-0 flex-1 appearance-none rounded-full outline-none ${
            unityLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
          }`}
          onInput={(e) => {
            if (!unityLocked) setVolume(Number(e.currentTarget.value));
          }}
          onChange={(e) => {
            if (!unityLocked) setVolume(Number(e.currentTarget.value));
          }}
        />
        <span
          className={`w-[28px] shrink-0 text-right text-[10px] font-semibold tabular-nums ${
            isRetro ? 'text-primary' : 'text-white/85'
          }`}
          aria-hidden="true"
        >
          {pct}%
        </span>
      </div>

      <button
        type="button"
        className={className}
        aria-label={muted ? 'Unmute' : 'Mute'}
        aria-pressed={muted}
        onClick={(e) => {
          e.stopPropagation();
          toggleMute();
        }}
        onPointerEnter={onOpen}
        onFocus={onOpen}
      >
        <VolumeIcon level={level} size={iconSize} />
      </button>
    </span>
  );
}
