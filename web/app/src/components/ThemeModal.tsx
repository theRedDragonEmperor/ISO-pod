import { Check, Monitor, Moon, Palette, Sun, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useThemeSettings, type ColorSchemeMode } from '@/lib/theme';
import { APP_UI_MODES, useUi, type AppUiMode } from '@/state/ui';

interface ThemeModalProps {
  open: boolean;
  onClose: () => void;
}

function ModePreview({ id }: { id: AppUiMode }) {
  if (id === 'retro') {
    return (
      <div
        className="mb-2 flex h-14 flex-col justify-between overflow-hidden rounded-md border border-[#8e96a6] p-1.5"
        style={{ background: 'linear-gradient(180deg, #f4f6fa, #c8ceda)' }}
        aria-hidden="true"
      >
        <div
          className="flex h-6 items-center justify-between rounded-[4px] border border-[#8e96a6] px-1.5 text-[8px] font-bold text-[#101622]"
          style={{ background: 'linear-gradient(180deg, #edf4fb, #d9e6f3)', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.18)' }}
        >
          <span>LCD</span>
          <span className="h-1.5 w-8 rounded-pill bg-[#146ef5]" />
        </div>
        <div className="flex items-center justify-center gap-2">
          <span className="size-3.5 rounded-full border border-[#8e96a6] bg-white/80" />
          <span className="h-3.5 w-7 rounded-pill border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] to-[#146ef5]" />
          <span className="size-3.5 rounded-full border border-[#8e96a6] bg-white/80" />
        </div>
      </div>
    );
  }
  return (
    <div
      className="relative mb-2 flex h-14 flex-col justify-between overflow-hidden rounded-lg border border-white/20 p-1.5"
      style={{
        background:
          'radial-gradient(circle at 20% 20%, rgba(250,36,60,0.45), transparent 55%), radial-gradient(circle at 85% 80%, rgba(124,58,237,0.4), transparent 55%), #121218',
      }}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between rounded-[6px] border border-white/20 bg-white/10 px-1.5 py-1 backdrop-blur-md">
        <span className="size-3 rounded-[3px] bg-white/40" />
        <span className="h-1 w-10 rounded-pill bg-white/45" />
      </div>
      <div className="mx-auto flex h-3.5 w-4/5 items-center justify-between rounded-pill border border-white/20 bg-white/12 px-2">
        <span className="h-1 w-6 rounded-pill bg-[#fa243c]" />
        <span className="size-2 rounded-full bg-white/80" />
      </div>
    </div>
  );
}

export function ThemeModal({ open, onClose }: ThemeModalProps) {
  const { scheme, amoled, setColorScheme, setAmoledBlack } = useThemeSettings();
  const uiMode = useUi((s) => s.uiMode);
  const requestUiModeSwitch = useUi((s) => s.requestUiModeSwitch);
  const activeModeMeta = APP_UI_MODES.find((m) => m.id === uiMode) ?? APP_UI_MODES[0]!;
  const ambientGlowIntensity = useUi((s) => s.ambientGlowIntensity);
  const ambientGlowBlur = useUi((s) => s.ambientGlowBlur);
  const setAmbientGlowIntensity = useUi((s) => s.setAmbientGlowIntensity);
  const setAmbientGlowBlur = useUi((s) => s.setAmbientGlowBlur);
  const autoAccentFromArt = useUi((s) => s.autoAccentFromArt);
  const setAutoAccentFromArt = useUi((s) => s.setAutoAccentFromArt);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const schemeOptions: { id: ColorSchemeMode; label: string; Icon: typeof Sun }[] = [
    { id: 'system', label: 'System', Icon: Monitor },
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) grid animate-fade place-items-center bg-scrim p-3 pb-[max(12px,var(--safe-bottom))] backdrop-blur-md sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="flex max-h-[min(740px,calc(100dvh-24px))] w-[min(520px,100%)] animate-spring-popup flex-col overflow-hidden rounded-2xl border border-divider bg-page/92 shadow-glass backdrop-blur-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Theme Customizer"
      >
        <header className="flex items-center justify-between border-b border-divider px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-full bg-quinary text-key">
              <Palette size={18} />
            </div>
            <div>
              <h2 className="type-title-2-emphasized text-primary">Themes &amp; Styling</h2>
              <p className="type-caption-2 text-tertiary">
                {activeModeMeta.label} • {activeModeMeta.schemeName}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="grid size-[30px] cursor-pointer place-items-center rounded-full bg-quinary text-secondary hover:text-primary active:scale-95 transition-all"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </header>

        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
          {/* Finalized 2-UI Visual Switcher */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="type-caption-2 font-semibold tracking-wider text-tertiary uppercase">
                App UI Style (2 Editions)
              </span>
              <span className="type-caption-2 text-tertiary">Restart required</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {APP_UI_MODES.map((opt) => {
                const isSelected = uiMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => requestUiModeSwitch(opt.id)}
                    className={`flex cursor-pointer flex-col items-stretch rounded-xl border p-2.5 text-left transition-all ${
                      isSelected ? 'border-key bg-key/10 ring-1 ring-key/40' : 'border-divider bg-quinary/60 hover:bg-quaternary'
                    }`}
                  >
                    <ModePreview id={opt.id} />
                    <span className="flex items-center justify-between type-callout-medium text-primary">
                      <span>{opt.label}</span>
                      {isSelected && <Check size={14} className="text-key" />}
                    </span>
                    <span className="mt-0.5 type-caption-2 text-tertiary">{opt.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Mode Toggle (System/Light/Dark) */}
          <div>
            <span className="mb-2 block type-caption-2 font-semibold tracking-wider text-tertiary uppercase">
              Appearance Mode
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-control bg-quaternary p-1">
              {schemeOptions.map(({ id, label, Icon }) => {
                const active = scheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setColorScheme(id)}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-md py-2 type-callout-medium transition-all ${
                      active ? 'bg-key text-white shadow-sm' : 'text-secondary hover:text-primary'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pure AMOLED Black Mode Switch */}
          <div className="rounded-xl border border-divider bg-quinary/80 p-3.5">
            <label className="flex cursor-pointer items-center justify-between">
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="type-callout-medium text-primary">Pure AMOLED Pitch Black</span>
                  <span className="rounded-sm border border-white/20 bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">
                    OLED 0%
                  </span>
                </div>
                <span className="mt-0.5 type-caption-2 text-tertiary">
                  Absolute #000000 true black for maximum battery savings and contrast
                </span>
              </div>
              <input
                type="checkbox"
                checked={amoled}
                onChange={(e) => setAmoledBlack(e.target.checked)}
                className="size-5 cursor-pointer rounded-sm accent-key"
              />
            </label>
          </div>

          {/* Ambient Album Glow */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="type-caption-2 font-semibold tracking-wider text-tertiary uppercase">
                Ambient Album Glow
              </span>
              <span className="type-caption-2 font-semibold text-key">
                {ambientGlowIntensity === 0 ? 'Off' : `${ambientGlowIntensity}%`}
              </span>
            </div>
            <div className="space-y-3 rounded-xl border border-divider bg-quinary/60 p-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-secondary">Glow Intensity</span>
                  <span className="font-semibold tabular-nums text-primary">{ambientGlowIntensity}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={ambientGlowIntensity}
                  aria-label="Ambient album glow intensity"
                  onChange={(e) => setAmbientGlowIntensity(parseInt(e.target.value, 10))}
                  className="h-1.5 w-full cursor-pointer touch-none appearance-none rounded-pill bg-quaternary accent-key"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-secondary">Background Blur</span>
                  <span className="font-semibold tabular-nums text-primary">{ambientGlowBlur}px</span>
                </div>
                <input
                  type="range"
                  min="24"
                  max="96"
                  step="4"
                  value={ambientGlowBlur}
                  aria-label="Ambient album glow blur"
                  onChange={(e) => setAmbientGlowBlur(parseInt(e.target.value, 10))}
                  className="h-1.5 w-full cursor-pointer touch-none appearance-none rounded-pill bg-quaternary accent-key"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-divider/60 pt-2">
                <div>
                  <div className="type-callout text-primary">Auto Accent from Album Art</div>
                  <div className="type-caption-2 text-tertiary">Dynamically tint buttons &amp; highlights from cover art</div>
                </div>
                <input
                  type="checkbox"
                  checked={autoAccentFromArt}
                  onChange={(e) => setAutoAccentFromArt(e.target.checked)}
                  className="size-4 cursor-pointer rounded-sm accent-key"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
