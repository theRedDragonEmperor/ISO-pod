import { Wifi, WifiOff, X } from 'lucide-react';
import { useSlowNetwork } from '@/state/slowNetwork';
import { useUi, type AppUiMode } from '@/state/ui';

function slowToastTheme(uiMode: AppUiMode): {
  shell: string;
  badge: string;
  bar: string;
} {
  if (uiMode === 'retro') {
    return {
      shell:
        'rounded-control border-[1.5px] border-divider bg-elevated/95 shadow-[0_10px_28px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.4)]',
      badge: 'rounded-sm bg-gradient-to-b from-[#ff9f0a] to-[#e07b00] text-white shadow-inner',
      bar: 'bg-blue',
    };
  }
  return {
    shell:
      'rounded-2xl border border-white/20 bg-elevated/86 shadow-[0_16px_40px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-2xl',
    badge: 'rounded-full bg-[#ff9f0a] text-white shadow-[0_0_12px_rgba(255,159,10,0.4)]',
    bar: 'bg-[#ff9f0a]',
  };
}

/** Displays a random network-related joke popup whenever the connection is slow or buffering stalls. */
export function SlowNetworkToast() {
  const toast = useSlowNetwork((s) => s.jokeToast);
  const dismiss = useSlowNetwork((s) => s.dismissJoke);
  const uiMode = useUi((s) => s.uiMode);

  if (!toast) return null;
  const theme = slowToastTheme(uiMode);
  const isOnline = toast.kind === 'online';
  const isOffline = toast.kind === 'offline';
  const Icon = isOnline ? Wifi : WifiOff;
  const badgeClass = isOnline
    ? 'rounded-full bg-[#30d158] text-white shadow-[0_0_12px_rgba(48,209,88,0.45)]'
    : isOffline
      ? 'rounded-full bg-[#ff453a] text-white shadow-[0_0_12px_rgba(255,69,58,0.45)]'
      : theme.badge;
  const barClass = isOnline ? 'bg-[#30d158]' : isOffline ? 'bg-[#ff453a]' : theme.bar;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-[calc(var(--player-pill-height)+var(--player-bottom-offset)+var(--safe-bottom)+14px)] z-[calc(var(--z-modal)+1)] w-[min(360px,calc(100vw-28px))] max-md:right-1/2 max-md:translate-x-1/2 max-md:bottom-[calc(var(--mobile-tab-bar-height)+var(--mini-player-height)+var(--safe-bottom)+14px)]"
    >
      <div className={`pointer-events-auto relative overflow-hidden px-3.5 py-2.5 animate-spring-popup ${theme.shell}`}>
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 grid size-8 shrink-0 place-items-center ${badgeClass}`}>
            <Icon size={15} className="animate-pulse" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-bold tracking-[0.14em] text-secondary uppercase">
              {toast.reason}
            </div>
            <div className="mt-0.5 type-callout font-medium leading-snug text-primary">
              {toast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss network notice"
            className="grid size-6 shrink-0 place-items-center rounded-full text-tertiary hover:bg-quaternary hover:text-primary transition-colors cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
        <div className="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-quaternary">
          <div
            className={`h-full origin-left ${barClass}`}
            style={{ animation: 'slow-net-progress 6s linear forwards' }}
          />
        </div>
        <style>{`@keyframes slow-net-progress { from { transform: scaleX(1); } to { transform: scaleX(0); } }`}</style>
      </div>
    </div>
  );
}
