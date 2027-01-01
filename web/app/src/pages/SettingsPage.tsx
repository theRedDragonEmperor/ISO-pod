import { ArrowDown, ArrowUp, Check, ChevronRight, Download, Globe, Layers, Monitor, Moon, Palette, Pause, Play, RotateCcw, Sun, Trash2, Upload, Users } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent, type ComponentType, type ReactNode } from 'react';
import { MdOutlineExtension } from 'react-icons/md';
import { SiApplemusic, SiYoutubemusic } from 'react-icons/si';
import { PageHeader } from '@/components/PageHeader';
import { PrefetchLink } from '@/components/PrefetchLink';
import type { AudioQualityTier } from '@/data/sources/addonClient';
import { useAddons } from '@/data/sources/addonsStore';
import { useExtension } from '@/extension/useExtension';
import { useYtAuth } from '@/extension/useYtAuth';
import { setProxyUrl, testProxyHealth, useProxyUrl } from '@/lib/iosProxy';
import { isIosDevice, isStandalonePwa } from '@/lib/platform';
import { useThemeSettings, type ColorSchemeMode } from '@/lib/theme';
import { useParty } from '@/party/useParty';
import { LYRIC_REVEAL_EFFECTS, useLyricsSettings, type LyricRevealEffect } from '@/lyrics/settings';
import { useHistorySettings } from '@/playback/historyReporting';
import { Select } from '@/components/Select';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { formatBytes, useOfflineCache } from '@/data/music/offlineCache';
import { useEqualizer } from '@/state/equalizer';
import { getActiveAudioUrl, usePlayer } from '@/state/player';
import { APP_UI_MODES, useUi, type VisualizerMode } from '@/state/ui';
import { AppleMusicIntegration, AppleMusicToggles, CanvasToggle, LyricSourcesAccess, Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

const LyricsSettings = lazy(() => import('@/shell/LyricsSettings').then((m) => ({ default: m.LyricsSettings })));

/** An integration's coloured glyph, as on the Extension page. */
function Glyph({ Icon, color, ink }: { Icon: ComponentType<{ size?: number }>; color: string; ink?: string }) {
  return (
    <span className={settingsUi.integrationIcon} style={{ backgroundColor: color, ...(ink && { color: ink }) }}>
      <Icon size={15} />
    </span>
  );
}

/** A row that opens a page of its own. */
function LinkRow({ to, icon, title, value }: { to: string; icon?: ReactNode; title: string; value?: string | null }) {
  return (
    <PrefetchLink to={to} className={`${icon ? settingsUi.integration : settingsUi.integrationPlain} ${settingsUi.linkRow}`}>
      {icon}
      <span className={settingsUi.integrationName}>{title}</span>
      <span className={settingsUi.value}>
        {value}
        <ChevronRight size={16} />
      </span>
    </PrefetchLink>
  );
}

function youtubeText(auth: ReturnType<typeof useYtAuth>): string {
  if (auth.state === 'checking') return 'Checking…';
  if (auth.state === 'unavailable') return 'Needs the extension';
  const { browserSignedIn, connected, active } = auth.auth;
  if (!browserSignedIn) return 'Not signed in';
  if (!connected) return 'Disconnected';
  return active ? active.name : 'Signed in';
}

const ios = isIosDevice();
const standalone = isStandalonePwa();

function IosProxySettings() {
  const activeProxy = useProxyUrl();
  const [draft, setDraft] = useState(activeProxy ?? '');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = setProxyUrl(draft);
    if (!draft.trim()) {
      setStatus({ ok: true, message: 'Cleared custom proxy URL.' });
      return;
    }
    if (!saved) {
      setStatus({ ok: false, message: 'Enter a valid https:// worker URL.' });
      return;
    }
    setTesting(true);
    const result = await testProxyHealth(saved);
    setTesting(false);
    setStatus(result);
  };

  return (
    <>
      <h2 className={settingsUi.sectionHeader}>iOS &amp; Proxy Streaming</h2>
      <section className={settingsUi.group}>
        <div className={settingsUi.integration}>
          <Glyph Icon={Globe} color="#007aff" />
          <span className={settingsUi.integrationName}>Proxy Status</span>
          <span className={settingsUi.value}>
            {activeProxy === '/api/proxy' ? 'Built-in (/api/proxy)' : activeProxy ? 'Custom proxy' : ios ? 'Needed on iOS' : 'Optional'}
          </span>
        </div>
        <form className="relative flex flex-wrap items-center gap-2 px-4 py-3 hairline-[16px]" onSubmit={save}>
          <input
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://isopod-ios-proxy.workers.dev"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="iOS Cloudflare Worker proxy URL"
            className="min-w-0 flex-1 rounded-[8px] border-0 bg-quaternary px-3 py-2 type-body text-primary placeholder:text-tertiary"
          />
          <button
            type="submit"
            disabled={testing}
            className="h-9 rounded-[8px] bg-key-bg px-3.5 type-body-emphasized text-white disabled:opacity-50"
          >
            {testing ? 'Testing…' : 'Save & Test'}
          </button>
        </form>
        {status && (
          <p className={`px-4 pb-3 type-callout ${status.ok ? 'text-green' : 'text-key'}`}>{status.message}</p>
        )}
      </section>
      <p className={settingsUi.footer}>
        Deploy <code>web/ios-proxy</code> to Cloudflare Workers so iPhone and iPad Safari can stream YouTube Music and lyrics without a desktop extension.
        {ios && !standalone && ' For the full-screen app experience, tap Share → Add to Home Screen in Safari.'}
      </p>
    </>
  );
}

function AudioSourcesSettings() {
  const {
    addons,
    quality,
    losslessOutput,
    builtinLossless,
    addAddon,
    removeAddon,
    toggleAddon,
    moveAddon,
    testAddon,
    setQuality,
    setLosslessOutput,
    setBuiltinLossless,
  } = useAddons();
  const [urlInput, setUrlInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setAdding(true);
    setFeedback(null);
    try {
      const added = await addAddon(urlInput);
      setUrlInput('');
      setFeedback({ ok: true, message: `Added ${added.name} (v${added.version}).` });
    } catch (error) {
      setFeedback({ ok: false, message: error instanceof Error ? error.message : String(error) });
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <h2 className={settingsUi.sectionHeader}>Audio Sources</h2>
      <section className={settingsUi.group}>
        <label className={settingsUi.controlRow}>
          <span>Preferred Quality</span>
          <Select<AudioQualityTier>
            label="Preferred Quality"
            value={quality}
            options={[
              { value: 'LOSSLESS', label: 'Hi-Res Lossless' },
              { value: 'HIGH', label: 'High (320kbps)' },
              { value: 'LOW', label: 'Data Saver' },
            ]}
            onChange={setQuality}
          />
        </label>
        <Toggle
          label="My output supports lossless"
          detail="Allow lossless streams from sources that require lossless capability checks."
          checked={losslessOutput}
          onChange={setLosslessOutput}
        />
        <Toggle
          label="Built-in Hi-Res Lossless (Auto FLAC)"
          detail="Automatically try built-in 16-bit/24-bit Hi-Res FLAC streams before falling back to YouTube / Audius."
          checked={builtinLossless}
          onChange={setBuiltinLossless}
        />
        {addons.map((addon, idx) => (
          <div key={addon.id} className="relative flex flex-wrap items-center justify-between gap-2 px-4 py-3 hairline-[16px]">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Glyph Icon={Layers} color="#5856d6" />
              <div className="min-w-0 flex-1">
                <div className="truncate type-title-3 text-primary">
                  {addon.name} <span className="type-callout text-secondary">v{addon.version}</span>
                </div>
                <div className="truncate type-callout text-secondary">{addon.url}</div>
                {addon.lastError && <div className="truncate type-callout text-key">{addon.lastError}</div>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                className="grid size-8 place-items-center rounded-[6px] text-secondary hover:bg-quaternary hover:text-primary disabled:opacity-30"
                aria-label={`Move ${addon.name} up`}
                disabled={idx === 0}
                onClick={() => moveAddon(idx, -1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-[6px] text-secondary hover:bg-quaternary hover:text-primary disabled:opacity-30"
                aria-label={`Move ${addon.name} down`}
                disabled={idx === addons.length - 1}
                onClick={() => moveAddon(idx, 1)}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className={settingsUi.inlineButton}
                onClick={async () => {
                  const res = await testAddon(addon.id);
                  setFeedback(res);
                }}
              >
                Test
              </button>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-[6px] text-secondary hover:bg-quaternary hover:text-key"
                aria-label={`Remove ${addon.name}`}
                onClick={() => removeAddon(addon.id)}
              >
                <Trash2 size={15} />
              </button>
              <input
                type="checkbox"
                className={settingsUi.switch}
                aria-label={`Enable ${addon.name}`}
                checked={addon.enabled}
                onChange={() => toggleAddon(addon.id)}
              />
            </div>
          </div>
        ))}
        <form className="relative flex flex-wrap items-center gap-2 px-4 py-3 hairline-[16px]" onSubmit={handleAdd}>
          <input
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://your-addon-source.example.com"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            aria-label="Add audio source module URL"
            className="min-w-0 flex-1 rounded-[8px] border-0 bg-quaternary px-3 py-2 type-body text-primary placeholder:text-tertiary"
          />
          <button
            type="submit"
            disabled={adding || !urlInput.trim()}
            className="h-9 rounded-[8px] bg-key-bg px-3.5 type-body-emphasized text-white disabled:opacity-50"
          >
            {adding ? 'Adding…' : 'Add Source'}
          </button>
        </form>
        {feedback && (
          <p className={`px-4 pb-3 type-callout ${feedback.ok ? 'text-green' : 'text-key'}`}>{feedback.message}</p>
        )}
      </section>
      <p className={settingsUi.footer}>
        Pluggable HTTP audio sources are tried in order for Hi-Res FLAC/ALAC playback, with YouTube Music as automatic fallback.
      </p>
    </>
  );
}

/** Appearance mode (System/Light/Dark), AMOLED black, and fixed UI signature palette. */
function AppearanceThemeSettings() {
  const { scheme, amoled, systemDark, setColorScheme, setAmoledBlack } = useThemeSettings();
  const uiMode = useUi((s) => s.uiMode);
  const requestUiModeSwitch = useUi((s) => s.requestUiModeSwitch);
  const schemeOptions: { id: ColorSchemeMode; label: string; Icon: typeof Sun }[] = [
    { id: 'system', label: `System · ${systemDark ? 'Dark' : 'Light'}`, Icon: Monitor },
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
  ];

  const activeModeMeta = APP_UI_MODES.find((m) => m.id === uiMode) ?? APP_UI_MODES[0]!;
  const windowShellStyle = uiMode === 'retro' ? 'rounded-card-sm' : 'rounded-2xl backdrop-blur-xl';

  return (
    <>
      <h2 className={settingsUi.sectionHeader}>App UI Look</h2>
      <section className={`${settingsUi.group} ${windowShellStyle} transition-all`}>
        <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex flex-col">
            <span className="type-title-3 text-primary">
              Active Interface: {activeModeMeta.label}
            </span>
            <span className="type-callout text-secondary">
              Choose between our 2 signature editions (asks confirmation &amp; restarts app).
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`flex gap-1 p-1 ${
                uiMode === 'retro'
                  ? 'rounded-control border border-divider bg-quaternary shadow-inner'
                  : 'rounded-pill border border-white/10 bg-quaternary/90 backdrop-blur-md'
              }`}
              role="group"
              aria-label="App UI style"
            >
              {APP_UI_MODES.map((opt) => {
                const active = uiMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => requestUiModeSwitch(opt.id)}
                    style={active ? { background: opt.accentBg } : undefined}
                    className={[
                      'inline-flex h-8 cursor-pointer items-center px-3.5 type-callout transition-all',
                      uiMode === 'retro' ? 'rounded-[7px]' : 'rounded-pill',
                      active ? 'font-semibold text-white shadow-sm' : 'text-secondary hover:text-primary',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fixed Theme Colour Scheme Summary */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 px-4 py-3 hairline-[16px]">
          <div className="flex flex-col">
            <span className="type-callout-medium text-primary">Theme Colour Scheme</span>
            <span className="type-caption-1 text-secondary">{activeModeMeta.schemeName}</span>
          </div>
          <div className="flex items-center gap-1.5" aria-label={`${activeModeMeta.label} colour palette`}>
            {activeModeMeta.swatches.map((hex) => (
              <span
                key={hex}
                title={hex}
                className="size-5 rounded-full border border-white/20 shadow-xs"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </section>

      <h2 className={settingsUi.sectionHeader}>Appearance &amp; Colour Scheme</h2>
      <section className={settingsUi.group}>
        <div className={`${settingsUi.row} flex-wrap gap-3`}>
          <span className="flex items-center gap-2">
            <Palette size={16} className="text-key" aria-hidden />
            <span className={settingsUi.rowText}>
              <span>Theme Mode</span>
              <span className={settingsUi.rowDetail}>Follows iOS/system appearance or pins Light/Dark.</span>
            </span>
          </span>
          <div className="flex flex-wrap gap-1 rounded-[10px] bg-quaternary p-1" role="group" aria-label="Theme mode">
            {schemeOptions.map(({ id, label, Icon }) => {
              const active = scheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setColorScheme(id)}
                  className={[
                    'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] px-2.5 type-callout transition-colors',
                    active ? 'bg-key-bg font-semibold text-white shadow-sm' : 'text-secondary hover:text-primary',
                  ].join(' ')}
                >
                  <Icon size={14} aria-hidden />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pure AMOLED Black Mode */}
        <div className="relative flex items-center justify-between px-4 py-3 hairline-[16px]">
          <div className="flex min-w-0 flex-1 flex-col pr-4">
            <div className="flex items-center gap-2">
              <span className="type-title-3 text-primary">Pure AMOLED Pitch Black</span>
              <span className="rounded bg-black px-1.5 py-0.5 text-[10px] font-bold text-white border border-white/20">
                OLED
              </span>
            </div>
            <span className="type-callout text-secondary">
              True #000000 black background for maximum contrast and battery efficiency on OLED displays.
            </span>
          </div>
          <input
            type="checkbox"
            className={settingsUi.switch}
            aria-label="Pure AMOLED Pitch Black"
            checked={amoled}
            onChange={(e) => setAmoledBlack(e.target.checked)}
          />
        </div>

        {/* Fixed Signature Color Scheme */}
        <div className="relative p-4 hairline-[16px]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="type-callout text-secondary">Signature Color Scheme</p>
            <span className="rounded-[6px] bg-key-bg/15 px-2 py-0.5 text-[11px] font-semibold text-key">
              Fixed
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-[10px] border border-key bg-quaternary px-3.5 py-3">
            <span
              className="relative flex size-9 shrink-0 items-center justify-center rounded-[8px] border border-white/15 shadow-inner"
              style={{
                background: `linear-gradient(135deg, ${activeModeMeta.swatches[0]} 48%, ${activeModeMeta.swatches[1]} 48%)`,
              }}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate type-body-emphasized text-primary">
                {activeModeMeta.label} • {activeModeMeta.schemeName}
              </span>
              <span className="block truncate type-callout text-secondary">
                Fixed signature palette locked for {activeModeMeta.label} UI.
              </span>
            </span>
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-key-bg text-white" aria-hidden>
              <Check size={12} strokeWidth={3} />
            </span>
          </div>
        </div>
      </section>

      <p className={settingsUi.footer}>
        Changes apply immediately across the player and navigation chrome. Retro iPod automatically enables click-wheel ticks and haptics.
      </p>
    </>
  );
}

const VISUALIZER_PREVIEWS: readonly { id: VisualizerMode; label: string }[] = [
  { id: 'bars', label: 'Rainbow Bars' },
  { id: 'wave', label: 'Beat Waves' },
  { id: 'pulse', label: 'Beat Pulse' },
  { id: 'off', label: 'Off' },
];

function VisualizerPreviewGlyph({ mode }: { mode: VisualizerMode }) {
  switch (mode) {
    case 'bars':
      return (
        <svg viewBox="0 0 64 24" className="h-6 w-16" aria-hidden="true">
          <rect x="4" y="10" width="5" height="12" rx="2" fill="#ff3b5c" className="viz-preview-bar" style={{ animationDelay: '0ms' }} />
          <rect x="12" y="6" width="5" height="16" rx="2" fill="#ff9f1c" className="viz-preview-bar" style={{ animationDelay: '120ms' }} />
          <rect x="20" y="8" width="5" height="14" rx="2" fill="#ffd166" className="viz-preview-bar" style={{ animationDelay: '240ms' }} />
          <rect x="28" y="3" width="5" height="19" rx="2" fill="#06d6a0" className="viz-preview-bar" style={{ animationDelay: '360ms' }} />
          <rect x="36" y="7" width="5" height="15" rx="2" fill="#38bdf8" className="viz-preview-bar" style={{ animationDelay: '180ms' }} />
          <rect x="44" y="5" width="5" height="17" rx="2" fill="#a855f7" className="viz-preview-bar" style={{ animationDelay: '300ms' }} />
          <rect x="52" y="9" width="5" height="13" rx="2" fill="#ec4899" className="viz-preview-bar" style={{ animationDelay: '90ms' }} />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 64 24" className="h-6 w-16" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="viz-wave-g" x1="0" y1="0" x2="64" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ff3b5c" />
              <stop offset="35%" stopColor="#f59e0b" />
              <stop offset="68%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <path d="M2 12 C 12 3, 20 21, 32 12 C 44 3, 52 21, 62 12" stroke="url(#viz-wave-g)" strokeWidth="2.4" strokeLinecap="round" className="viz-preview-wave" />
          <path d="M2 12 C 14 19, 24 5, 34 12 C 46 19, 54 6, 62 12" stroke="#38bdf8" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" className="viz-preview-wave" style={{ animationDelay: '450ms' }} />
        </svg>
      );
    case 'pulse':
      return (
        <svg viewBox="0 0 64 24" className="h-6 w-16" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="12" rx="22" ry="8.5" stroke="#a855f7" strokeOpacity="0.6" strokeWidth="1.5" className="viz-preview-ring" style={{ animationDelay: '400ms' }} />
          <ellipse cx="32" cy="12" rx="14" ry="5.5" stroke="#38bdf8" strokeOpacity="0.85" strokeWidth="1.8" className="viz-preview-ring" />
          <line x1="16" y1="12" x2="48" y2="12" stroke="#ff3b5c" strokeWidth="2.6" strokeLinecap="round" className="viz-preview-wave" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 24" className="h-6 w-16" fill="none" aria-hidden="true">
          <line x1="12" y1="12" x2="52" y2="12" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
        </svg>
      );
  }
}

const DEMO_LYRIC_LINES = [
  'Feel the night drift through the glass',
  'Every beat lights up the room',
  'Singing louder as the bass drops in',
] as const;

const LYRIC_EFFECT_DESCRIPTIONS: Record<LyricRevealEffect, string> = {
  fluid: 'Gentle vertical glide with soft luminous glow.',
  'liquid-fill': 'Gradient highlight sweeps across the text itself.',
  karaoke: 'Crisp lift paired with a left-to-right progress bar.',
  typewriter: 'Clipped character reveal with a blinking cursor.',
  kinetic: 'Snappy spring-overshoot pop with subtle tilt.',
  'flip-up': 'Clean masked slide-up from below the baseline.',
  curtain: 'Symmetrical outward reveal opening from center.',
  'echo-drift': 'Horizontal glide-shimmer with soft trailing echo.',
};

function LyricRevealPreviewGlyph({ effect }: { effect: LyricRevealEffect }) {
  switch (effect) {
    case 'typewriter':
      return (
        <div className="flex h-6 items-center justify-center gap-0.5 text-[13px] font-bold tracking-tight" aria-hidden="true">
          <span className="lyric-preview-type">Lyric</span>
          <span className="inline-block h-4 w-[2px] bg-key animate-pulse" />
        </div>
      );
    case 'karaoke':
      return (
        <div className="flex h-6 flex-col items-center justify-center gap-0.5" aria-hidden="true">
          <span className="text-[12px] font-bold leading-none">Lyric</span>
          <span className="lyric-preview-karaoke-bar h-[2.5px] w-10 rounded-full bg-gradient-to-r from-key via-key/70 to-white/60" />
        </div>
      );
    case 'liquid-fill':
      return (
        <div className="flex h-6 items-center justify-center" aria-hidden="true">
          <span className="lyric-preview-liquid text-[13px] font-bold tracking-tight">Lyric</span>
        </div>
      );
    case 'kinetic':
      return (
        <div className="flex h-6 items-center justify-center" aria-hidden="true">
          <span className="lyric-preview-kinetic inline-block text-[13px] font-bold tracking-tight">Lyric</span>
        </div>
      );
    case 'flip-up':
      return (
        <div className="flex h-6 items-center justify-center overflow-hidden" aria-hidden="true">
          <span className="lyric-preview-flip-up inline-block text-[13px] font-bold tracking-tight">Lyric</span>
        </div>
      );
    case 'curtain':
      return (
        <div className="flex h-6 items-center justify-center" aria-hidden="true">
          <span className="lyric-preview-curtain inline-block text-[13px] font-bold tracking-tight">Lyric</span>
        </div>
      );
    case 'echo-drift':
      return (
        <div className="flex h-6 items-center justify-center" aria-hidden="true">
          <span className="lyric-preview-echo-drift inline-block text-[13px] font-bold tracking-tight">Lyric</span>
        </div>
      );
    default:
      return (
        <div className="flex h-6 items-center justify-center" aria-hidden="true">
          <span className="lyric-preview-fluid text-[13px] font-bold drop-shadow-[0_0_8px_var(--keyColor,#fa243c)]">Lyric</span>
        </div>
      );
  }
}

function LyricAnimationDemoStage({ effect, replayKey }: { effect: LyricRevealEffect; replayKey: number }) {
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';
  const [playing, setPlaying] = useState(true);
  const [lineIndex, setLineIndex] = useState(0);
  const [manualReplay, setManualReplay] = useState(0);

  useEffect(() => {
    setLineIndex(0);
  }, [effect, replayKey]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setLineIndex((i) => (i + 1) % DEMO_LYRIC_LINES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [playing, effect, replayKey]);

  const prev = DEMO_LYRIC_LINES[(lineIndex + DEMO_LYRIC_LINES.length - 1) % DEMO_LYRIC_LINES.length]!;
  const current = DEMO_LYRIC_LINES[lineIndex]!;
  const next = DEMO_LYRIC_LINES[(lineIndex + 1) % DEMO_LYRIC_LINES.length]!;
  const label = LYRIC_REVEAL_EFFECTS.find((e) => e.value === effect)?.label ?? effect;

  return (
    <div
      className={`overflow-hidden rounded-[14px] border ${
        isRetro
          ? 'retro-lcd-well border-(--retro-bevel)'
          : 'border-white/12 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--keyColor,#fa243c)_20%,transparent),rgba(10,12,18,0.82)_68%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] uppercase ${
          isRetro
            ? 'retro-ipod-topbar border-[#0c4fb8]'
            : 'border-white/[0.08] bg-white/[0.03] text-white/75'
        }`}
      >
        <div className="flex items-center gap-1.5 truncate">
          <span
            className={`size-1.5 shrink-0 rounded-full ${
              isRetro
                ? playing
                  ? 'bg-white animate-pulse'
                  : 'bg-white/60'
                : playing
                  ? 'bg-key animate-pulse'
                  : 'bg-white/40'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">Live Demo • {label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setManualReplay((n) => n + 1)}
            aria-label="Replay animation"
            title="Replay animation"
            className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-semibold normal-case tracking-normal transition-colors ${
              isRetro
                ? 'bg-white/18 text-white hover:bg-white/28'
                : 'border border-white/12 bg-white/8 text-white/85 hover:bg-white/16'
            }`}
          >
            <RotateCcw size={11} aria-hidden />
            <span>Replay</span>
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause demo' : 'Play demo'}
            title={playing ? 'Pause demo' : 'Play demo'}
            className={`grid size-6 cursor-pointer place-items-center rounded-full transition-colors ${
              isRetro
                ? 'bg-white/18 text-white hover:bg-white/28'
                : 'border border-white/12 bg-white/8 text-white/85 hover:bg-white/16'
            }`}
          >
            {playing ? <Pause size={11} aria-hidden /> : <Play size={11} className="translate-x-[0.5px]" aria-hidden />}
          </button>
        </div>
      </div>

      <div className="flex min-h-[126px] flex-col justify-center gap-1.5 px-4 py-3.5 max-sm:px-3">
        <p className={`truncate text-[13px] font-medium transition-opacity duration-300 ${isRetro ? 'text-secondary/55' : 'text-white/35'}`}>
          {prev}
        </p>
        <div className="min-h-[34px] flex items-center">
          <span
            key={`${effect}-${lineIndex}-${replayKey}-${manualReplay}`}
            data-effect={effect}
            className={`lyric-demo-active text-[19px] leading-[1.25] font-bold tracking-[-0.02em] max-sm:text-[16px] ${
              isRetro
                ? 'rounded-[9px] border border-[#146ef5]/30 bg-gradient-to-b from-[#5bb0ff]/30 to-[#146ef5]/16 px-2.5 py-1 text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                : 'text-white'
            }`}
          >
            {current}
          </span>
        </div>
        <p className={`truncate text-[13px] font-medium transition-opacity duration-300 ${isRetro ? 'text-secondary/65' : 'text-white/42'}`}>
          {next}
        </p>
      </div>
    </div>
  );
}

function VisualizerSettingsSection() {
  const visualizerMode = useUi((s) => s.visualizerMode);
  const setVisualizerMode = useUi((s) => s.setVisualizerMode);
  const enabled = visualizerMode !== 'off';

  return (
    <>
      <h2 className={settingsUi.sectionHeader}>Visualizer</h2>
      <section className={settingsUi.group}>
        <Toggle
          label="Beat-Synced Rainbow Visualizer"
          detail="Show live beat-reactive spectrum animations in the Full-Screen Player and Mini Player."
          checked={enabled}
          onChange={(on) => setVisualizerMode(on ? (visualizerMode === 'off' ? 'bars' : visualizerMode) : 'off')}
        />
        <div className="grid grid-cols-2 gap-2.5 px-4 py-3.5 sm:grid-cols-3 md:grid-cols-4 hairline-[16px]">
          {VISUALIZER_PREVIEWS.map((item) => {
            const active = visualizerMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setVisualizerMode(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1.5 rounded-[10px] border px-2.5 py-2.5 text-center transition-all ${
                  active
                    ? 'border-key bg-key/15 text-primary shadow-xs'
                    : 'border-white/10 bg-quaternary/50 text-secondary hover:bg-quaternary hover:text-primary'
                }`}
              >
                <VisualizerPreviewGlyph mode={item.id} />
                <span className="text-[11px] font-semibold leading-tight">{item.label}</span>
                {active && (
                  <span className="absolute top-1.5 right-1.5 grid size-4 place-items-center rounded-full bg-key text-white">
                    <Check size={10} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

/**
 * Settings (SettingsSheet on the phone): the account and its integrations,
 * Listen Together, playback and lyrics, in the same grouped rows.
 */
function OfflineCacheSection() {
  const tracks = useOfflineCache((s) => s.tracks);
  const busyIds = useOfflineCache((s) => s.busyIds);
  const { cacheTrack, removeTrack, clearAll } = useOfflineCache.getState();
  const activeTrack = usePlayer((s) => s.queue[s.index]?.track ?? null);

  const totalBytes = tracks.reduce((sum, t) => sum + t.sizeBytes, 0);
  const isCurrentBusy = activeTrack ? !!busyIds[activeTrack.videoId] : false;
  const isCurrentCached = activeTrack ? tracks.some((t) => t.videoId === activeTrack.videoId) : false;

  return (
    <>
      <h2 className={settingsUi.sectionHeader}>Offline Cache Manager</h2>
      <section className={settingsUi.group}>
        <div className={settingsUi.controlRow}>
          <div className="min-w-0 pr-3">
            <div className="type-callout-medium text-primary">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} saved • {formatBytes(totalBytes)}
            </div>
            <div className="type-caption-2 text-tertiary">
              Save songs for quick offline access &amp; manage cached storage.
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {activeTrack && (
              <button
                type="button"
                disabled={isCurrentBusy || isCurrentCached}
                onClick={() => void cacheTrack(activeTrack, getActiveAudioUrl())}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-key px-3 py-1.5 type-caption-2 font-semibold text-white transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Download size={13} />
                <span>{isCurrentBusy ? 'Saving…' : isCurrentCached ? 'Saved' : 'Save Current'}</span>
              </button>
            )}
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={() => void clearAll()}
                className="inline-flex items-center gap-1 rounded-[8px] bg-quinary px-2.5 py-1.5 type-caption-2 font-semibold text-secondary hover:text-primary cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {tracks.length > 0 && (
          <div className="max-h-56 divide-y divide-divider overflow-y-auto px-4">
            {tracks.map((item) => (
              <div key={item.videoId} className="flex items-center justify-between gap-2.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate type-callout text-primary">{item.title}</div>
                  <div className="flex items-center gap-1.5 truncate type-caption-2 text-secondary">
                    <span className="truncate">{item.artist}</span>
                    <span aria-hidden="true">•</span>
                    <span className={item.sizeBytes > 0 ? 'font-semibold text-key' : ''}>
                      {item.sizeBytes > 0 ? `${formatBytes(item.sizeBytes)} audio` : 'Metadata only'}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Play ${item.title}`}
                    onClick={() =>
                      usePlayer.getState().playTracks(
                        [
                          {
                            videoId: item.videoId,
                            title: item.title,
                            artists: [{ name: item.artist, id: null }],
                            album: null,
                            durationSec: item.durationSec,
                            thumbnail: item.thumbnail,
                            explicit: false,
                            index: null,
                            plays: null,
                          },
                        ],
                        0,
                        { title: 'Offline Cache', type: 'library', id: 'offline-cache' },
                      )
                    }
                    className="grid size-7 place-items-center rounded-[6px] bg-key/15 text-key hover:bg-key/25 cursor-pointer"
                  >
                    <Play size={12} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeTrack(item.videoId)}
                    aria-label={`Remove ${item.title} from offline cache`}
                    className="grid size-7 place-items-center rounded-[6px] bg-quinary text-secondary hover:text-primary cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default function SettingsPage() {
  const extension = useExtension();
  const yt = useYtAuth();
  const party = useParty();
  const autoplay = usePlayer((s) => s.autoplay);
  const crossfadeSec = usePlayer((s) => s.crossfadeSec);
  const loudnessNormalize = useEqualizer((s) => s.loudnessNormalize);
  const setLoudnessNormalize = useEqualizer((s) => s.setLoudnessNormalize);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const favoritesCount = useLocalLibrary((s) => s.favorites.length);
  const playlistsCount = useLocalLibrary((s) => s.playlists.length);

  const handleExportBackup = () => {
    const json = useLocalLibrary.getState().exportLibraryBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isopod-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupFeedback({ ok: true, message: 'Library backup downloaded (.json).' });
  };

  const handleImportBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = useLocalLibrary.getState().importLibraryBackup(String(reader.result ?? ''));
      setBackupFeedback({ ok: res.ok, message: res.message });
    };
    reader.readAsText(file);
  };
  const shareHistory = useHistorySettings((s) => s.share);
  const setShareHistory = useHistorySettings((s) => s.setShare);
  const { setAutoplay, setCrossfade } = usePlayer.getState();
  const [lyrics, setLyrics] = useState(false);
  const revealAnimationsEnabled = useLyricsSettings((s) => s.revealAnimationsEnabled);
  const revealEffect = useLyricsSettings((s) => s.revealEffect);
  const focusCurrentLine = useLyricsSettings((s) => s.focusCurrentLine);
  const setRevealAnimationsEnabled = useLyricsSettings((s) => s.setRevealAnimationsEnabled);
  const setRevealEffect = useLyricsSettings((s) => s.setRevealEffect);
  const setFocusCurrentLine = useLyricsSettings((s) => s.setFocusCurrentLine);
  const [lyricDemoReplay, setLyricDemoReplay] = useState(0);
  const present = extension.state === 'present';

  return (
    <div className={settingsUi.centered} data-settings-page>
      <PageHeader title="Settings" />
      <div className={settingsUi.body}>
        <AppearanceThemeSettings />
        <IosProxySettings />
        <AudioSourcesSettings />
        <h2 className={settingsUi.sectionHeader}>Account & Integrations</h2>
        <section className={settingsUi.group}>
          <div className={settingsUi.integration}>
            <Glyph Icon={SiYoutubemusic} color="#ffffff" ink="#ff0033" />
            <span className={settingsUi.integrationName}>YouTube Music</span>
            <span className={settingsUi.value}>{youtubeText(yt)}</span>
          </div>
          <LinkRow
            to="/extension"
            icon={<Glyph Icon={MdOutlineExtension} color="#636366" />}
            title="ISO pod Extension"
            value={present ? `v${extension.extension.info.version}` : 'Not installed'}
          />
        </section>
        <section className={`${settingsUi.group} mt-3 empty:hidden`}>
          <Toggle
            label="Share Listening Activity to YouTube"
            detail={
              present && !extension.extension.info.capabilities.includes('yt.stats')
                ? 'Update the ISO pod extension to share: this version can’t send plays to YouTube.'
                : 'Songs you play here go to your YouTube Music history and shape its recommendations.'
            }
            checked={shareHistory}
            onChange={setShareHistory}
          />
          <CanvasToggle />
        </section>

        <h2 className={settingsUi.sectionHeader}>Apple Music</h2>
        <section className={settingsUi.group}>
          <div className={settingsUi.integration}>
            <Glyph Icon={SiApplemusic} color="#fa2d48" />
            <span className={settingsUi.integrationName}>Extension Access</span>
            {present ? <AppleMusicIntegration /> : <span className={settingsUi.value}>Needs the extension</span>}
          </div>
          <AppleMusicToggles />
        </section>
        <p className={settingsUi.footer}>From Apple Music’s public pages. No Apple Music account or sign-in needed.</p>

        <h2 className={settingsUi.sectionHeader}>Listen Together</h2>
        <section className={settingsUi.group}>
          <LinkRow
            to="/settings/listen-together"
            icon={<Glyph Icon={Users} color="#fa2d48" />}
            title="Listen Together"
            value={party.code ? `In party ${party.code}` : 'Listen in sync with friends'}
          />
        </section>

        <h2 className={settingsUi.sectionHeader}>Playback</h2>
        <section className={settingsUi.group}>
          <Toggle
            label="AutoPlay"
            detail="When the queue ends, keep playing similar music."
            checked={autoplay}
            onChange={setAutoplay}
          />
          <Toggle
            label="Smart Loudness Leveler"
            detail="Smoothly balances quiet and loud tracks using Web Audio compression so you don’t have to keep adjusting volume."
            checked={loudnessNormalize}
            onChange={setLoudnessNormalize}
          />
          <div className={settingsUi.controlRow}>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span>Crossfade</span>
                <span className="type-callout font-mono text-secondary">
                  {crossfadeSec === 0 ? 'Off' : `${crossfadeSec}s`}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="12"
                step="1"
                value={crossfadeSec}
                aria-label="Crossfade seconds"
                onChange={(e) => setCrossfade(parseInt(e.target.value, 10))}
                className="mt-1.5 w-full h-1.5 touch-none appearance-none rounded-full bg-quaternary accent-key cursor-pointer"
              />
            </div>
          </div>
        </section>

        <VisualizerSettingsSection />

        <h2 className={settingsUi.sectionHeader}>Lyrics</h2>
        <section className={settingsUi.group}>
          <Toggle
            label="Current Lyric Only (Focus Mode)"
            detail="Show only the currently active lyric line and its translation, hiding past and upcoming lines."
            checked={focusCurrentLine}
            onChange={setFocusCurrentLine}
          />
          <Toggle
            label="Text Reveal Animations"
            detail="Enable smooth reveal animations on synced lyrics and preview them live below."
            checked={revealAnimationsEnabled}
            onChange={setRevealAnimationsEnabled}
          />
          {revealAnimationsEnabled && (
            <div className="space-y-3 px-4 py-3.5 hairline-[16px]">
              <LyricAnimationDemoStage effect={revealEffect} replayKey={lyricDemoReplay} />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {LYRIC_REVEAL_EFFECTS.map((opt) => {
                  const active = revealEffect === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      title={LYRIC_EFFECT_DESCRIPTIONS[opt.value]}
                      onClick={() => {
                        setRevealEffect(opt.value);
                        setLyricDemoReplay((n) => n + 1);
                      }}
                      className={`relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border px-2 py-2.5 text-center transition-all ${
                        active
                          ? 'border-key bg-key/15 text-primary shadow-xs'
                          : 'border-white/10 bg-quaternary/50 text-secondary hover:bg-quaternary hover:text-primary'
                      }`}
                    >
                      <LyricRevealPreviewGlyph effect={opt.value} />
                      <span className="text-[11px] font-semibold leading-tight">{opt.label}</span>
                      {active && (
                        <span className="absolute top-1.5 right-1.5 grid size-4 place-items-center rounded-full bg-key text-white">
                          <Check size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-secondary">{LYRIC_EFFECT_DESCRIPTIONS[revealEffect]}</p>
            </div>
          )}
          <button className={`${settingsUi.integrationPlain} ${settingsUi.linkRow}`} onClick={() => setLyrics(true)}>
            <span className={settingsUi.integrationName}>Lyric Sources</span>
            <span className={settingsUi.value}>
              Order, sources, syllable timing
              <ChevronRight size={16} />
            </span>
          </button>
          <div className={settingsUi.integrationPlain}>
            <span className={settingsUi.integrationName}>Lyric Sources Access</span>
            {present ? <LyricSourcesAccess /> : <span className={settingsUi.value}>Needs the extension</span>}
          </div>
        </section>

        <h2 className={settingsUi.sectionHeader}>Library &amp; Backup</h2>
        <section className={settingsUi.group}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="type-title-3 text-primary">Local Library Backup</p>
              <p className="type-callout text-secondary">
                {favoritesCount} favorites · {playlistsCount} playlists saved locally on this device.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] bg-key-bg px-3 text-[12px] font-semibold text-white hover:brightness-110"
              >
                <Download size={13} aria-hidden />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] bg-quaternary px-3 text-[12px] font-semibold text-primary hover:bg-quinary"
              >
                <Upload size={13} aria-hidden />
                <span>Restore</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportBackup}
                className="hidden"
                aria-label="Restore library backup JSON"
              />
            </div>
          </div>
          {backupFeedback && (
            <p className={`px-4 pb-3 type-callout ${backupFeedback.ok ? 'text-green' : 'text-key'}`}>
              {backupFeedback.message}
            </p>
          )}
        </section>

        <OfflineCacheSection />
      </div>
      {lyrics && (
        <Suspense fallback={null}>
          <LyricsSettings onClose={() => setLyrics(false)} />
        </Suspense>
      )}
    </div>
  );
}
