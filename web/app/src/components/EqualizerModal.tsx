import {
  Check,
  Download,
  FileText,
  Plus,
  RotateCcw,
  Sliders,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDacAudio } from '@/state/dacAudio';
import {
  FREQ_LABELS,
  POPULAR_PRESETS,
  SHORT_FREQ_LABELS,
  resumeAudioContext,
  syncEqualizerForDacMode,
  useEqualizer,
} from '@/state/equalizer';
import { syncDacVolume, usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

interface EqualizerModalProps {
  open: boolean;
  onClose: () => void;
}

/** Crisp pill switch matching both Liquid Glass and Retro iPod Aqua. */
function PillSwitch({
  checked,
  onChange,
  label,
  isRetro,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  isRetro: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-all duration-200 ${
        checked
          ? isRetro
            ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] to-[#146ef5] shadow-inner'
            : 'bg-key shadow-[0_0_14px_color-mix(in_srgb,var(--keyColor)_45%,transparent)]'
          : isRetro
            ? 'border border-[#8e96a6] bg-black/15 shadow-inner'
            : 'bg-white/15'
      }`}
    >
      <span
        className={`size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

/** Horizontal studio slider with crisp filled track (identical on Windows, Android & iOS). */
function StudioSlider({
  value,
  min,
  max,
  step,
  label,
  isRetro,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  isRetro: boolean;
  onChange: (val: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="relative flex h-5 w-full items-center">
      <div
        className={`pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full ${
          isRetro ? 'border border-[#8e96a6]/55 bg-black/15 shadow-inner' : 'bg-white/12'
        }`}
      >
        <div
          className={`h-full rounded-full ${
            isRetro ? 'bg-gradient-to-r from-[#0c4fb8] via-[#146ef5] to-[#5bb0ff]' : 'bg-key'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onPointerDown={() => resumeAudioContext()}
        onInput={(e) => onChange(parseFloat((e.target as HTMLInputElement).value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="eq-range relative z-10 w-full touch-none"
      />
    </div>
  );
}

export function EqualizerModal({ open, onClose }: EqualizerModalProps) {
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';
  const enabled = useEqualizer((s) => s.enabled);
  const preset = useEqualizer((s) => s.preset);
  const gains = useEqualizer((s) => s.gains);
  const bassBoost = useEqualizer((s) => s.bassBoost);
  const bassBoostEnabled = useEqualizer((s) => s.bassBoostEnabled);
  const customPresets = useEqualizer((s) => s.customPresets);
  const dacDirectMode = useDacAudio((s) => s.dacDirectMode);
  const setDacDirectMode = useDacAudio((s) => s.setDacDirectMode);
  const isEmbedStream = usePlayer((s) => s.nowPlaying?.stream?.itag === 'embed');

  const setEnabled = useEqualizer((s) => s.setEnabled);
  const setPreset = useEqualizer((s) => s.setPreset);
  const setBandGain = useEqualizer((s) => s.setBandGain);
  const setBassBoost = useEqualizer((s) => s.setBassBoost);
  const setBassBoostEnabled = useEqualizer((s) => s.setBassBoostEnabled);
  const resetEq = useEqualizer((s) => s.resetEq);
  const playbackRate = useEqualizer((s) => s.playbackRate);
  const reverbLevel = useEqualizer((s) => s.reverbLevel);
  const preservePitch = useEqualizer((s) => s.preservePitch);
  const loudnessNormalize = useEqualizer((s) => s.loudnessNormalize);
  const vibe = useEqualizer((s) => s.vibe);
  const setPlaybackRate = useEqualizer((s) => s.setPlaybackRate);
  const setReverbLevel = useEqualizer((s) => s.setReverbLevel);
  const setPreservePitch = useEqualizer((s) => s.setPreservePitch);
  const setLoudnessNormalize = useEqualizer((s) => s.setLoudnessNormalize);
  const applyAudioVibe = useEqualizer((s) => s.applyAudioVibe);
  const saveCustomPreset = useEqualizer((s) => s.saveCustomPreset);
  const deleteCustomPreset = useEqualizer((s) => s.deleteCustomPreset);
  const importCustomPreset = useEqualizer((s) => s.importCustomPreset);
  const exportPreset = useEqualizer((s) => s.exportPreset);
  const crossfadeSec = usePlayer((s) => s.crossfadeSec);
  const { setCrossfade } = usePlayer.getState();

  const [savingName, setSavingName] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importStatus, setImportStatus] = useState<{ success?: boolean; message?: string } | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const gradientId = useId();

  useEffect(() => {
    if (!open) return;
    resumeAudioContext();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (importOpen) setImportOpen(false);
        else if (savingName) setSavingName(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, importOpen, savingName]);

  if (!open) return null;

  // Build smooth SVG frequency response curve
  const svgWidth = 440;
  const paddingX = 20;
  const stepX = (svgWidth - paddingX * 2) / (gains.length - 1);
  const points = gains.map((g, i) => ({
    x: paddingX + i * stepX,
    y: 48 - (g / 12) * 34,
  }));

  let curveD = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const mx = (p0.x + p1.x) / 2;
    curveD += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const areaD = `${curveD} L ${points[points.length - 1]!.x} 90 L ${points[0]!.x} 90 Z`;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        const res = importCustomPreset(content);
        setImportStatus(res);
        if (res.success) {
          setTimeout(() => {
            setImportOpen(false);
            setImportStatus(null);
            setImportJsonText('');
          }, 1200);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTextImport = () => {
    if (!importJsonText.trim()) return;
    const res = importCustomPreset(importJsonText);
    setImportStatus(res);
    if (res.success) {
      setTimeout(() => {
        setImportOpen(false);
        setImportStatus(null);
        setImportJsonText('');
      }, 1200);
    }
  };

  const handleExport = () => {
    const json = exportPreset();
    void navigator.clipboard?.writeText(json);
    setCopiedExport(true);
    setTimeout(() => setCopiedExport(false), 2000);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `isopod-eq-${preset}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const handleSaveCustom = () => {
    if (!presetNameInput.trim()) return;
    saveCustomPreset(presetNameInput.trim());
    setPresetNameInput('');
    setSavingName(false);
  };

  const cardClass = isRetro
    ? 'rounded-[12px] border border-[#8e96a6]/65 bg-black/8 shadow-inner'
    : 'rounded-[14px] border border-white/10 bg-white/[0.04]';
  const accentColor = isRetro ? '#146ef5' : 'var(--keyColor, #fa243c)';

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) grid animate-fade place-items-center bg-scrim p-3 pb-[max(12px,var(--safe-bottom))] backdrop-blur-md sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`relative flex max-h-[min(820px,calc(100dvh-24px))] w-[min(580px,100%)] animate-spring-popup flex-col overflow-hidden ${
          isRetro
            ? 'rounded-[16px] border-2 border-[#8e96a6] shadow-[0_24px_64px_rgba(0,0,0,0.45)]'
            : 'rounded-[22px] border border-divider bg-page/92 shadow-glass backdrop-blur-2xl'
        }`}
        style={
          isRetro
            ? {
                background: 'linear-gradient(180deg, var(--retro-metal-hi), var(--retro-metal))',
                color: 'var(--retro-ink)',
              }
            : undefined
        }
        role="dialog"
        aria-modal="true"
        aria-label="Sound Equalizer"
      >
        {/* Header */}
        <header
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5 ${
            isRetro ? 'retro-ipod-topbar border-[#0c4fb8]' : 'border-divider bg-white/[0.02]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`grid size-9 shrink-0 place-items-center rounded-[11px] ${
                isRetro ? 'bg-black/20 text-white' : 'bg-key/16 text-key'
              }`}
            >
              <Sliders size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`text-[17px] font-bold leading-tight ${isRetro ? 'text-white' : 'text-primary'}`}>
                  Sound Equalizer
                </h2>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase ${
                    isRetro ? 'bg-black/22 text-white' : 'bg-quaternary text-secondary'
                  }`}
                >
                  {enabled && (
                    <span
                      className={`size-1.5 rounded-full animate-pulse ${isRetro ? 'bg-white' : 'bg-emerald-400'}`}
                    />
                  )}
                  10-Band DSP
                </span>
              </div>
              <p className={`text-[11px] ${isRetro ? 'text-white/80' : 'text-tertiary'}`}>
                Studio acoustics, presets &amp; dynamics
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span
              className={`hidden text-[11px] font-semibold sm:inline ${
                isRetro ? 'text-white' : enabled ? 'text-key' : 'text-secondary'
              }`}
            >
              {enabled ? 'Active' : 'Bypass'}
            </span>
            <PillSwitch
              checked={enabled}
              onChange={setEnabled}
              label="Toggle Equalizer"
              isRetro={isRetro}
            />
            <button
              type="button"
              className={`grid size-8 place-items-center rounded-full transition-all active:scale-95 cursor-pointer ${
                isRetro
                  ? 'bg-black/20 text-white hover:bg-black/30'
                  : 'bg-quinary text-secondary hover:bg-quaternary hover:text-primary'
              }`}
              aria-label="Close"
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div
          className={`flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-5 transition-opacity ${
            enabled ? '' : 'opacity-45 pointer-events-none'
          }`}
        >
          {/* Presets & Profiles */}
          <div className="flex shrink-0 flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold tracking-[0.12em] text-tertiary uppercase">
                Presets &amp; Profiles
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSavingName(true)}
                  className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full bg-quinary px-2.5 text-[11px] font-medium text-secondary hover:bg-quaternary hover:text-primary"
                >
                  <Plus size={11} /> Save
                </button>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full bg-quinary px-2.5 text-[11px] font-medium text-secondary hover:bg-quaternary hover:text-primary"
                >
                  <Upload size={11} /> Import
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full bg-quinary px-2.5 text-[11px] font-medium text-secondary hover:bg-quaternary hover:text-primary"
                >
                  {copiedExport ? <Check size={11} className="text-key" /> : <Download size={11} />}
                  {copiedExport ? 'Copied' : 'Export'}
                </button>
                <button
                  type="button"
                  onClick={resetEq}
                  className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full bg-quinary px-2.5 text-[11px] font-medium text-secondary hover:bg-quaternary hover:text-primary"
                >
                  <RotateCcw size={11} /> Reset
                </button>
              </div>
            </div>

            {savingName && (
              <div className="flex items-center gap-2 rounded-[10px] border border-divider bg-quinary p-2">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveCustom()}
                  placeholder="Preset name…"
                  autoFocus
                  className="min-w-0 flex-1 rounded-[7px] border border-divider bg-page px-2.5 py-1 text-xs text-primary outline-none focus:border-key"
                />
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="rounded-[7px] bg-key px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setSavingName(false)}
                  className="rounded-[7px] bg-quaternary px-2.5 py-1 text-xs text-secondary cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [mask-image:linear-gradient(90deg,#000_92%,transparent)]">
              {POPULAR_PRESETS.map((p) => {
                const isSelected = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? isRetro
                          ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                          : 'bg-key text-white shadow-[0_2px_10px_color-mix(in_srgb,var(--keyColor)_40%,transparent)]'
                        : 'bg-quinary text-secondary hover:bg-quaternary hover:text-primary'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}

              {customPresets.map((cp) => {
                const isSelected = preset === cp.id;
                return (
                  <div
                    key={cp.id}
                    className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                      isSelected
                        ? isRetro
                          ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                          : 'bg-key text-white'
                        : 'bg-quinary text-secondary hover:bg-quaternary hover:text-primary'
                    }`}
                  >
                    <button type="button" onClick={() => setPreset(cp.id)} className="cursor-pointer">
                      ★ {cp.name}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCustomPreset(cp.id);
                      }}
                      className="ml-0.5 opacity-65 hover:opacity-100 cursor-pointer"
                      title="Delete preset"
                      aria-label={`Delete ${cp.name}`}
                    >
                      <X size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {dacDirectMode && (
            <div className="flex shrink-0 items-center justify-between gap-2 rounded-[10px] border border-[#ff9f0a]/40 bg-[#ff9f0a]/12 px-3 py-2 text-xs">
              <span className="text-primary">
                <strong>Direct Mode</strong> is bypassing EQ &amp; Bass Boost.
              </span>
              <button
                type="button"
                onClick={() => {
                  setDacDirectMode(false);
                  syncEqualizerForDacMode();
                  syncDacVolume();
                }}
                className="shrink-0 rounded-[7px] bg-[#ff9f0a] px-2.5 py-1 text-[11px] font-semibold text-black cursor-pointer"
              >
                Resume EQ
              </button>
            </div>
          )}

          {isEmbedStream && (
            <div className="shrink-0 rounded-[10px] border border-divider bg-quinary/70 px-3 py-1.5 text-[11px] text-secondary">
              YouTube Embed fallback bypasses browser Web Audio EQ; direct &amp; MP3 streams apply full 10-band DSP.
            </div>
          )}

          {/* Frequency Response Curve + 10-Band Vertical Studio Faders */}
          <div className={`shrink-0 overflow-hidden p-3 sm:p-4 ${cardClass}`}>
            {/* Guaranteed-height SVG Curve */}
            <div className="relative mb-3 h-22 w-full">
              <div className="pointer-events-none absolute inset-y-1 left-0 flex flex-col justify-between font-mono text-[9px] font-semibold text-tertiary">
                <span>+12</span>
                <span>0</span>
                <span>-12</span>
              </div>
              <svg viewBox={`0 0 ${svgWidth} 96`} className="h-full w-full overflow-visible pl-6" preserveAspectRatio="none">
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accentColor} stopOpacity="0.42" />
                    <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <line x1={paddingX} y1="48" x2={svgWidth - paddingX} y2="48" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 3" />
                <line x1={paddingX} y1="24" x2={svgWidth - paddingX} y2="24" stroke="currentColor" strokeOpacity="0.08" />
                <line x1={paddingX} y1="72" x2={svgWidth - paddingX} y2="72" stroke="currentColor" strokeOpacity="0.08" />
                <path d={areaD} fill={`url(#${gradientId})`} />
                <path d={curveD} fill="none" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
                {points.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill="#ffffff"
                    stroke={accentColor}
                    strokeWidth="2"
                  />
                ))}
              </svg>
            </div>

            {/* 10-Band Custom Vertical Faders (pixel-perfect on Windows, iOS & Android) */}
            <div className="grid grid-cols-10 gap-1 pt-1 sm:gap-1.5">
              {gains.map((gain, index) => {
                const fullLabel = FREQ_LABELS[index]!;
                const shortLabel = SHORT_FREQ_LABELS[index]!;
                const formattedGain = gain > 0 ? `+${gain}` : `${gain}`;
                // Map -12..+12 to percentage from bottom (0..100%)
                const pct = ((gain + 12) / 24) * 100;
                const fillBottom = Math.min(50, pct);
                const fillHeight = Math.abs(pct - 50);

                return (
                  <div key={fullLabel} className="flex min-w-0 flex-col items-center gap-1.5" title={fullLabel}>
                    <span
                      className={`font-mono text-[10px] font-semibold tabular-nums sm:text-[11px] ${
                        gain === 0 ? 'text-tertiary' : isRetro ? 'text-[#146ef5]' : 'text-primary'
                      }`}
                    >
                      {formattedGain}
                    </span>

                    <div className="relative flex h-32 w-full items-center justify-center">
                      {/* Slim vertical track */}
                      <div
                        className={`pointer-events-none absolute inset-y-1.5 left-1/2 w-1.5 -translate-x-1/2 overflow-hidden rounded-full ${
                          isRetro ? 'border border-[#8e96a6]/60 bg-black/15 shadow-inner' : 'bg-white/12'
                        }`}
                      />
                      {/* Bipolar filled meter radiating from 0 dB center */}
                      <div
                        className="pointer-events-none absolute left-1/2 w-1.5 -translate-x-1/2 rounded-full"
                        style={{
                          bottom: `calc(6px + ${fillBottom}% * (100% - 12px) / 100%)`,
                          height: `calc(${fillHeight}% * (100% - 12px) / 100%)`,
                          background: isRetro
                            ? 'linear-gradient(180deg, #5bb0ff, #146ef5)'
                            : accentColor,
                          boxShadow: isRetro ? 'none' : '0 0 8px color-mix(in srgb, var(--keyColor) 55%, transparent)',
                        }}
                      />
                      {/* 0 dB center reference notch */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 bg-white/30"
                      />
                      {/* Crisp circular thumb */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-[0_2px_7px_rgba(0,0,0,0.4)] transition-[bottom] duration-75"
                        style={{
                          bottom: `calc(8px + ${pct}% * (100% - 16px) / 100%)`,
                          border: `2px solid ${isRetro ? '#0c4fb8' : accentColor}`,
                        }}
                      />
                      {/* Native accessible vertical range input invisible on top */}
                      <input
                        type="range"
                        min="-12"
                        max="12"
                        step="0.5"
                        value={gain}
                        aria-label={`${fullLabel} gain`}
                        onPointerDown={() => resumeAudioContext()}
                        onInput={(e) => setBandGain(index, parseFloat((e.target as HTMLInputElement).value))}
                        onChange={(e) => setBandGain(index, parseFloat(e.target.value))}
                        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 touch-none [writing-mode:vertical-lr] [direction:rtl]"
                      />
                    </div>

                    <span className="w-full truncate text-center font-mono text-[10px] font-medium text-tertiary">
                      {shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sub-Bass Booster */}
          <div className={`shrink-0 p-3.5 ${cardClass}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap size={14} className={bassBoostEnabled && bassBoost > 0 ? 'text-key' : 'text-tertiary'} />
                <span className="text-xs font-semibold text-primary">Sub-Bass Booster (80 Hz)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] font-bold tabular-nums text-key">
                  {bassBoostEnabled && bassBoost > 0 ? `+${bassBoost} dB` : 'Off'}
                </span>
                <PillSwitch
                  checked={bassBoostEnabled && bassBoost > 0}
                  onChange={setBassBoostEnabled}
                  label="Toggle Sub-Bass Booster"
                  isRetro={isRetro}
                />
              </div>
            </div>
            <StudioSlider
              value={bassBoostEnabled ? bassBoost : 0}
              min={0}
              max={12}
              step={1}
              label="Sub-Bass Booster gain"
              isRetro={isRetro}
              onChange={(val) => setBassBoost(Math.round(val))}
            />
          </div>

          {/* Speed, Reverb, Crossfade & Loudness */}
          <div className={`shrink-0 space-y-3 p-3.5 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-primary">Speed, Reverb &amp; Loudness</div>
                <div className="text-[11px] text-tertiary">Vibe presets &amp; balanced track volume</div>
              </div>
              <div className="flex items-center gap-1 rounded-[10px] bg-quaternary p-0.5">
                {(
                  [
                    { id: 'normal', label: 'Normal' },
                    { id: 'slowed-reverb', label: 'Slowed' },
                    { id: 'nightcore', label: 'Nightcore' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={vibe === item.id}
                    onClick={() => applyAudioVibe(item.id)}
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      vibe === item.id
                        ? isRetro
                          ? 'retro-ipod-topbar border border-[#0c4fb8] text-white'
                          : 'bg-key text-white'
                        : 'text-secondary hover:text-primary'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-secondary">Speed</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">{playbackRate.toFixed(2)}×</span>
                </div>
                <StudioSlider
                  value={playbackRate}
                  min={0.7}
                  max={1.5}
                  step={0.01}
                  label="Playback speed"
                  isRetro={isRetro}
                  onChange={setPlaybackRate}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-secondary">Reverb</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">{Math.round(reverbLevel * 100)}%</span>
                </div>
                <StudioSlider
                  value={reverbLevel}
                  min={0}
                  max={0.8}
                  step={0.02}
                  label="Studio reverb amount"
                  isRetro={isRetro}
                  onChange={setReverbLevel}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-secondary">Crossfade</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">
                    {crossfadeSec === 0 ? 'Off' : `${crossfadeSec}s`}
                  </span>
                </div>
                <StudioSlider
                  value={crossfadeSec}
                  min={0}
                  max={12}
                  step={1}
                  label="Crossfade duration in seconds"
                  isRetro={isRetro}
                  onChange={(val) => setCrossfade(Math.round(val))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-2.5">
              <div className="flex items-center gap-2.5">
                <PillSwitch
                  checked={preservePitch}
                  onChange={setPreservePitch}
                  label="Preserve Vocal Pitch"
                  isRetro={isRetro}
                />
                <span className="text-xs font-medium text-primary">Preserve Vocal Pitch</span>
              </div>
              <div className="flex items-center gap-2.5">
                <PillSwitch
                  checked={loudnessNormalize}
                  onChange={setLoudnessNormalize}
                  label="Smart Volume Leveling"
                  isRetro={isRetro}
                />
                <span className="text-xs font-medium text-primary">Smart Volume Leveling</span>
              </div>
            </div>
          </div>
        </div>

        {/* Import Modal Overlay */}
        {importOpen && (
          <div className="absolute inset-0 z-20 flex flex-col bg-page/96 p-5 backdrop-blur-2xl animate-fade">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <div className="flex items-center gap-2">
                <Upload size={18} className="text-key" />
                <h3 className="type-title-3 text-primary">Import EQ Preset</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setImportStatus(null);
                }}
                className="grid size-7 place-items-center rounded-full bg-quinary text-secondary hover:text-primary cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
              <p className="type-callout text-secondary">
                Upload a preset <code className="rounded bg-quinary px-1.5 py-0.5 font-mono text-xs text-primary">.json</code> file or paste JSON below:
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-divider p-4 hover:border-key/60 hover:bg-quinary/40"
              >
                <FileText size={20} className="text-secondary" />
                <span className="type-callout-medium text-primary">Choose .JSON File</span>
              </button>
              <textarea
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{"name": "Heavy Bass", "gains": [8, 7, 5, 2, 0, 0, 0, 0, 1, 2], "bassBoost": 5}'
                rows={4}
                className="w-full flex-1 rounded-[10px] border border-divider bg-quinary p-3 font-mono text-xs text-primary placeholder:text-tertiary outline-none focus:border-key"
              />
              {importStatus && (
                <div
                  className={`rounded-[8px] p-2.5 text-xs font-medium ${
                    importStatus.success ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'
                  }`}
                >
                  {importStatus.message}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-divider pt-3">
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setImportStatus(null);
                }}
                className="rounded-[8px] bg-quaternary px-3 py-1.5 text-xs font-medium text-secondary hover:text-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleTextImport}
                disabled={!importJsonText.trim()}
                className="rounded-[8px] bg-key px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                Import &amp; Apply
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer
          className={`flex shrink-0 items-center justify-between border-t px-5 py-3 ${
            isRetro ? 'border-[#8e96a6]/60 bg-black/8' : 'border-divider bg-white/[0.02]'
          }`}
        >
          <span className="text-[11px] text-tertiary">
            Real-time Web Audio Biquad Filter Chain
          </span>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-full px-5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer ${
              isRetro ? 'retro-ipod-topbar border border-[#0c4fb8]' : 'bg-key'
            }`}
          >
            Done
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
