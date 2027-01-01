import { useEffect, useState } from 'react';
import { LogoMark } from '@/components/icons/LogoMark';
import { sizedArtwork } from '@/lib/artwork';
import { setStartupSplashActive } from '@/state/dacAudio';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

/** Subtle time-of-day atmospheric backdrop gradients for the Liquid Glass startup screen. */
function timeOfDayGradient(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    // Dawn / Morning: warm rose-amber mist over deep slate
    return 'radial-gradient(circle at 22% 18%, rgba(250, 36, 60, 0.28), transparent 52%), radial-gradient(circle at 80% 78%, rgba(251, 146, 60, 0.22), transparent 56%), linear-gradient(155deg, #101119 0%, #171420 55%, #0c0d14 100%)';
  }
  if (hour >= 11 && hour < 17) {
    // Daytime: crisp cobalt & crimson frosted depth
    return 'radial-gradient(circle at 20% 22%, rgba(250, 36, 60, 0.26), transparent 54%), radial-gradient(circle at 82% 24%, rgba(56, 189, 248, 0.18), transparent 55%), linear-gradient(155deg, #0d111a 0%, #13131d 55%, #0a0b11 100%)';
  }
  if (hour >= 17 && hour < 21) {
    // Evening: twilight violet & crimson aura
    return 'radial-gradient(circle at 24% 20%, rgba(250, 36, 60, 0.3), transparent 54%), radial-gradient(circle at 78% 76%, rgba(124, 58, 237, 0.24), transparent 56%), linear-gradient(155deg, #100d19 0%, #181020 55%, #0a0910 100%)';
  }
  // Night: obsidian crimson-plum glow
  return 'radial-gradient(circle at 50% 34%, rgba(250, 36, 60, 0.26), transparent 52%), radial-gradient(circle at 78% 82%, rgba(124, 58, 237, 0.18), transparent 56%), linear-gradient(160deg, #07070c 0%, #100b14 55%, #060609 100%)';
}

const LCD_SEGMENTS = Array.from({ length: 14 }, (_, i) => i);

/**
 * Dual-edition startup splash screen tailored to the active UI style:
 * - Glassmorphism (`primary`): Frosted Liquid Glass orb, dynamic album-tint / time-of-day backdrop,
 *   minimal wordmark, and thin glass progress sweep.
 * - Retro iPod (`retro`): Full-screen backlit Aqua LCD boot screen inside a brushed anodized
 *   aluminum plate with laser-etched logo & segmented hardware progress bar.
 */
export function StartupScreen() {
  const uiMode = useUi((s) => s.uiMode);
  const artworkUrl = usePlayer((s) => s.nowPlaying?.artworkUrl ?? null);
  const [phase, setPhase] = useState<'visible' | 'exiting' | 'gone'>('visible');
  const [clockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
  );
  const [glassBg] = useState(timeOfDayGradient);

  useEffect(() => {
    setStartupSplashActive(true);
    return () => setStartupSplashActive(false);
  }, []);

  useEffect(() => {
    if (phase === 'exiting' || phase === 'gone') {
      setStartupSplashActive(false);
    }
  }, [phase]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const exitDelay = reduced ? 280 : 1450;
    const unmountDelay = reduced ? 520 : 1850;
    const t1 = window.setTimeout(() => setPhase('exiting'), exitDelay);
    const t2 = window.setTimeout(() => setPhase('gone'), unmountDelay);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (phase === 'gone') return null;

  const exiting = phase === 'exiting';
  const dismiss = () => setPhase('exiting');

  // Retro iPod Edition: Full-screen backlit Aqua LCD + brushed aluminum laser-etched chassis
  if (uiMode === 'retro') {
    return (
      <div
        role="status"
        aria-label="Loading ISO pod"
        onClick={dismiss}
        className={`fixed inset-0 z-[9999] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden px-5 py-8 transition-[opacity,transform] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          exiting ? 'pointer-events-none scale-[1.02] opacity-0' : 'scale-100 opacity-100'
        }`}
        style={{
          background:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 3px), linear-gradient(180deg, var(--retro-metal-hi, #f7f8fa) 0%, var(--retro-metal, #e3e6ec) 50%, var(--retro-metal-lo, #c3c8d4) 100%)',
          color: 'var(--retro-ink, #101622)',
        }}
      >
        {/* Top & bottom anodized bevel highlights */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-white/60" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-black/20" />

        {/* Soft Aqua ambient reflection behind the LCD screen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute size-[min(92vw,580px)] rounded-full bg-[radial-gradient(circle,rgba(91,176,255,0.22),transparent_66%)] blur-2xl"
        />

        {/* Responsive Backlit Aqua LCD Boot Screen */}
        <div
          className="relative flex w-[min(460px,100%)] flex-col overflow-hidden rounded-[18px] border-2 animate-[retro-lcd-boot_420ms_cubic-bezier(0.16,1,0.3,1)_both]"
          style={{
            background:
              'repeating-linear-gradient(0deg, rgba(20,110,245,0.04) 0px, rgba(20,110,245,0.04) 1px, transparent 1px, transparent 3px), linear-gradient(180deg, var(--retro-lcd, #edf4fb) 0%, var(--retro-lcd-lo, #d9e6f3) 100%)',
            borderColor: 'var(--retro-bevel, #8e96a6)',
            boxShadow:
              'var(--retro-recess, inset 0 3px 10px rgba(16,22,34,0.2)), 0 0 0 4px var(--retro-metal-hi, #f8f9fb), 0 0 0 5px var(--retro-bevel, #8e96a6), 0 24px 56px rgba(16,22,34,0.28)',
          }}
        >
          {/* Glossy Aqua Status Bar */}
          <div
            className="flex items-center justify-between gap-2 px-4 py-2 text-[10px] font-bold tracking-[0.14em] text-white uppercase"
            style={{
              background: 'linear-gradient(180deg, #5bb0ff 0%, #146ef5 55%, #0c4fb8 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.48), 0 1px 2px rgba(0,0,0,0.25)',
              textShadow: '0 1px 1px rgba(0,0,0,0.35)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-white/95 shadow-xs" aria-hidden="true" />
              <span>ISO pod • Boot</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span>{clockText}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-2.5 w-4.5 items-center rounded-[2px] border border-white/85 p-[1px]"
              >
                <span className="h-full w-4/5 rounded-[1px] bg-white" />
              </span>
            </div>
          </div>

          {/* LCD Inner Content */}
          <div className="flex flex-col items-center px-6 py-9 text-center sm:py-11">
            {/* Laser-etched brushed metal emblem plate */}
            <div
              className="relative grid size-22 place-items-center overflow-hidden rounded-[22px] border shadow-[0_6px_16px_rgba(16,22,34,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(0,0,0,0.12)]"
              style={{
                background:
                  'linear-gradient(145deg, var(--retro-metal-hi, #f8f9fb) 0%, var(--retro-metal, #e3e6ec) 52%, var(--retro-metal-lo, #c3c8d4) 100%)',
                borderColor: 'var(--retro-bevel, #8e96a6)',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/55 to-transparent animate-[startup-sheen_1.05s_ease-in-out_150ms_1_forwards]"
              />
              <LogoMark size={56} className="relative opacity-90 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]" />
            </div>

            <h1 className="mt-5 text-[30px] font-extrabold leading-none tracking-[-0.02em]">
              ISO pod
            </h1>
            <p className="mt-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase opacity-70">
              Pure Sound &bull; Hi-Fi Deck
            </p>

            {/* Segmented Backlit Aqua Progress Bar */}
            <div
              aria-hidden="true"
              className="mt-7 flex w-full max-w-[260px] gap-1 rounded-[7px] border p-1 shadow-inner"
              style={{
                borderColor: 'var(--retro-bevel, #8e96a6)',
                backgroundColor: 'rgba(16, 22, 34, 0.1)',
              }}
            >
              {LCD_SEGMENTS.map((idx) => (
                <span
                  key={idx}
                  className="h-3 flex-1 rounded-[2px] opacity-0 animate-[startup-logo_180ms_ease-out_forwards]"
                  style={{
                    background: 'linear-gradient(180deg, #5bb0ff 0%, #146ef5 60%, #0c4fb8 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), 0 0 6px rgba(20,110,245,0.35)',
                    animationDelay: `${idx * 85}ms`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Laser-etched chassis footer inscription */}
        <p className="relative mt-6 text-[10px] font-bold tracking-[0.22em] uppercase opacity-55">
          Brushed Aluminum &bull; Aqua LCD
        </p>
      </div>
    );
  }

  // Glassmorphism Edition: Frosted Liquid Glass orb, ambient artwork / time-of-day glow, minimal Apple fade-in
  return (
    <div
      role="status"
      aria-label="Loading ISO pod"
      onClick={dismiss}
      className={`fixed inset-0 z-[9999] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden px-6 transition-[opacity,transform] duration-420 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'pointer-events-none scale-[1.03] opacity-0' : 'scale-100 opacity-100'
      }`}
      style={{ background: glassBg }}
    >
      {/* Subtle dynamic album-art tint when a previous session track is restored */}
      {artworkUrl && (
        <img
          src={sizedArtwork(artworkUrl, 120)}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-28 blur-[88px] saturate-150"
        />
      )}

      {/* Soft crimson-obsidian ambient aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute size-[min(78vw,440px)] rounded-full bg-[radial-gradient(circle,rgba(250,36,60,0.28)_0%,rgba(124,58,237,0.12)_48%,transparent_72%)] blur-[64px] animate-[startup-glow_1.8s_ease-in-out_infinite_alternate]"
      />

      {/* Minimal Frosted Liquid Glass Stage */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Frosted translucent emblem orb */}
        <div className="relative grid size-28 place-items-center overflow-hidden rounded-full border border-white/24 bg-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.48),0_0_48px_-8px_rgba(250,36,60,0.42),inset_0_1px_0_rgba(255,255,255,0.42),inset_0_-1px_0_rgba(255,255,255,0.08)] backdrop-blur-3xl animate-[startup-logo_520ms_cubic-bezier(0.16,1,0.3,1)_both]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-[startup-sheen_1.05s_ease-in-out_180ms_1_forwards]"
          />
          <LogoMark size={74} className="relative drop-shadow-[0_6px_20px_rgba(250,36,60,0.35)]" />
        </div>

        {/* Crisp minimal wordmark */}
        <div className="mt-7 flex flex-col items-center gap-1.5 text-center animate-[startup-text_480ms_cubic-bezier(0.16,1,0.3,1)_120ms_both]">
          <h1 className="text-[32px] font-bold leading-none tracking-[-0.03em] text-white">
            ISO <span className="text-[#ff455d]">pod</span>
          </h1>
          <p className="text-[11px] font-medium tracking-[0.24em] text-white/60 uppercase">
            Pure Sound &bull; Pocket Hi-Fi
          </p>
        </div>

        {/* Thin frosted glass progress sweep */}
        <div
          aria-hidden="true"
          className="mt-8 h-[3px] w-44 overflow-hidden rounded-full border border-white/12 bg-white/10 backdrop-blur-md"
        >
          <div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-white/75 via-[#ff556d] to-white/95 animate-[editorial-rule_1.28s_cubic-bezier(0.22,1,0.36,1)_both]"
            style={{ boxShadow: '0 0 12px rgba(250, 36, 60, 0.55)' }}
          />
        </div>
      </div>
    </div>
  );
}
