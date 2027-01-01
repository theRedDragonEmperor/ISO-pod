import { AlertTriangle, Check, Copy, RotateCcw, RotateCw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scope?: 'app' | 'route';
}

interface ErrorBoundaryState {
  error: Error | null;
  copied: boolean;
}

/**
 * Theme-matched recovery boundary for both the app root and individual lazy routes.
 * Wrapping `<Outlet />` separately keeps audio playing even if a page chunk throws.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null, copied: false };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error, copied: false };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ISO pod ErrorBoundary:${this.props.scope ?? 'app'}]`, error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ error: null, copied: false });
  };

  private handleCopy = async () => {
    const err = this.state.error;
    if (!err || typeof navigator === 'undefined' || !navigator.clipboard) return;
    const text = `ISO pod Error (${this.props.scope ?? 'app'})\n${err.name}: ${err.message}\n${err.stack ?? ''}`.trim();
    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  override render() {
    const { error, copied } = this.state;
    if (!error) return this.props.children;

    const isRoute = this.props.scope === 'route';
    const isRetro =
      typeof document !== 'undefined' && document.documentElement.dataset.uiMode === 'retro';

    return (
      <div
        role="alert"
        className={`flex items-center justify-center p-4 ${isRoute ? 'min-h-[60dvh]' : 'min-h-dvh bg-page text-primary'}`}
      >
        <div
          className={`w-full max-w-md overflow-hidden p-5 sm:p-6 ${
            isRetro
              ? 'rounded-card-sm border-[1.5px] border-divider shadow-[0_12px_32px_rgba(0,0,0,0.28)]'
              : 'rounded-2xl border border-white/15 bg-quinary/85 shadow-glass backdrop-blur-2xl'
          }`}
          style={
            isRetro
              ? { background: 'linear-gradient(180deg, var(--retro-lcd), var(--retro-lcd-lo))' }
              : undefined
          }
        >
          <div className="mb-3 flex items-center gap-3">
            <span
              className={`grid size-10 shrink-0 place-items-center text-white ${
                isRetro
                  ? 'rounded-md bg-gradient-to-b from-[#5bb0ff] to-[#146ef5] shadow-inner'
                  : 'rounded-full bg-key/90 shadow-md'
              }`}
            >
              <AlertTriangle size={20} />
            </span>
            <div>
              <h2 className="type-title-3-emphasized text-primary">
                {isRoute ? 'This view hit a snag' : 'Something went wrong'}
              </h2>
              <p className="type-caption text-secondary">
                {isRoute
                  ? 'Your playback queue is safe — try again or switch tabs.'
                  : 'ISO pod ran into an unexpected error.'}
              </p>
            </div>
          </div>

          <p className="mb-4 max-h-24 overflow-auto rounded-control border border-divider bg-quaternary/60 px-3 py-2 font-mono text-[11px] leading-relaxed text-secondary">
            {error.message || 'Unknown error'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-key-bg px-3.5 type-callout-emphasized text-white transition hover:brightness-110 active:scale-95"
            >
              <RotateCcw size={14} />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-divider bg-quaternary px-3.5 type-callout-emphasized text-primary transition hover:brightness-110 active:scale-95"
            >
              <RotateCw size={14} />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={() => void this.handleCopy()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-divider bg-quinary px-3 type-callout text-secondary transition hover:text-primary active:scale-95"
            >
              {copied ? <Check size={14} className="text-green" /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy Error'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
