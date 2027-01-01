import {
  Compass,
  Download,
  Home,
  Keyboard,
  Library,
  ListMusic,
  Maximize2,
  Moon,
  Palette,
  Play,
  Search,
  Settings,
  Shuffle,
  Sliders,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { useEqualizer } from '@/state/equalizer';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: 'Actions' | 'Navigate' | 'Playlists';
  icon: ReactNode;
  run: () => void;
}

/** Quick Command Palette (Ctrl/Cmd+K) for jumping across pages, playlists, audio controls, and themes. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const playlists = useLocalLibrary((s) => s.playlists);
  const favorites = useLocalLibrary((s) => s.favorites);
  const loudnessNormalize = useEqualizer((s) => s.loudnessNormalize);
  const uiMode = useUi((s) => s.uiMode);
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const isRetro = uiMode === 'retro';

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelected(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      ...(hasTrack
        ? [
            {
              id: 'toggle-play',
              label: playing ? 'Pause Playback' : 'Resume Playback',
              hint: 'Space',
              group: 'Actions' as const,
              icon: <Play size={15} />,
              run: () => usePlayer.getState().togglePlay(),
            },
            {
              id: 'fullscreen',
              label: 'Open Full-Screen Player',
              hint: 'Player',
              group: 'Actions' as const,
              icon: <Maximize2 size={15} />,
              run: () => useUi.getState().setFullScreen(true),
            },
          ]
        : []),
      ...(favorites.length > 0
        ? [
            {
              id: 'shuffle-fav',
              label: `Shuffle Favorites (${favorites.length})`,
              hint: 'Play',
              group: 'Actions' as const,
              icon: <Shuffle size={15} />,
              run: () => {
                const shuffled = [...favorites].sort(() => Math.random() - 0.5);
                usePlayer.getState().playTracks(shuffled, 0, { title: 'Favorites', type: 'library', id: 'favorites' });
              },
            },
          ]
        : []),
      {
        id: 'eq',
        label: 'Open Equalizer & Bass Boost',
        hint: 'Audio',
        group: 'Actions',
        icon: <Sliders size={15} />,
        run: () => useUi.getState().setEqualizerOpen(true),
      },
      {
        id: 'loudness',
        label: loudnessNormalize ? 'Turn Off Loudness Leveler' : 'Turn On Loudness Leveler',
        hint: loudnessNormalize ? 'Active' : 'Off',
        group: 'Actions',
        icon: <Volume2 size={15} />,
        run: () => useEqualizer.getState().setLoudnessNormalize(!loudnessNormalize),
      },
      {
        id: 'sleep',
        label: 'Open Sleep Timer',
        hint: 'Timer',
        group: 'Actions',
        icon: <Moon size={15} />,
        run: () => useUi.getState().setSleepTimerOpen(true),
      },
      {
        id: 'theme',
        label: 'Open Themes & Appearance',
        hint: isRetro ? 'Retro iPod' : 'Glassmorphism',
        group: 'Actions',
        icon: <Palette size={15} />,
        run: () => useUi.getState().setThemeModalOpen(true),
      },
      {
        id: 'switch-ui',
        label: isRetro ? 'Switch UI to Glassmorphism' : 'Switch UI to Retro iPod',
        hint: 'UI Edition',
        group: 'Actions',
        icon: <Sparkles size={15} />,
        run: () => useUi.getState().requestUiModeSwitch(isRetro ? 'primary' : 'retro'),
      },
      {
        id: 'backup',
        label: 'Export Library Backup (JSON)',
        hint: 'Backup',
        group: 'Actions',
        icon: <Download size={15} />,
        run: () => {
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
        },
      },
      {
        id: 'shortcuts',
        label: 'Keyboard Shortcuts',
        hint: '?',
        group: 'Actions',
        icon: <Keyboard size={15} />,
        run: () => useUi.getState().setShortcutsOpen(true),
      },
    ];

    const nav: CommandItem[] = [
      { id: 'nav-home', label: 'Home', hint: 'Page', group: 'Navigate', icon: <Home size={15} />, run: () => navigate('/home') },
      { id: 'nav-search', label: 'Search Music', hint: '/', group: 'Navigate', icon: <Search size={15} />, run: () => navigate('/search') },
      { id: 'nav-new', label: 'New & Explore', hint: 'Page', group: 'Navigate', icon: <Compass size={15} />, run: () => navigate('/new') },
      { id: 'nav-lib', label: 'My Library', hint: 'Page', group: 'Navigate', icon: <Library size={15} />, run: () => navigate('/library') },
      {
        id: 'nav-party',
        label: 'Listen Together',
        hint: 'Party',
        group: 'Navigate',
        icon: <Users size={15} />,
        run: () => navigate('/settings/listen-together'),
      },
      { id: 'nav-settings', label: 'Settings', hint: 'Page', group: 'Navigate', icon: <Settings size={15} />, run: () => navigate('/settings') },
    ];

    const pls: CommandItem[] = playlists.map((p) => ({
      id: `pl-${p.id}`,
      label: p.title,
      hint: `${p.tracks.length} songs`,
      group: 'Playlists',
      icon: <ListMusic size={15} />,
      run: () => navigate(`/library?playlist=${encodeURIComponent(p.id)}`),
    }));

    return [...actions, ...nav, ...pls];
  }, [favorites, hasTrack, isRetro, loudnessNormalize, navigate, playing, playlists]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  if (!open) return null;

  const runItem = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-start justify-center bg-scrim px-4 pt-[12vh] backdrop-blur-md animate-fade"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Command Palette"
        className={`flex max-h-[min(520px,74dvh)] w-[min(540px,100%)] flex-col overflow-hidden animate-spring-popup ${
          isRetro
            ? 'rounded-[14px] border-2 border-[#8e96a6] shadow-[0_24px_64px_rgba(0,0,0,0.42)]'
            : 'rounded-2xl border border-white/14 bg-page/92 shadow-glass backdrop-blur-2xl'
        }`}
        style={
          isRetro
            ? {
                background: 'linear-gradient(180deg, var(--retro-metal-hi), var(--retro-metal))',
                color: 'var(--retro-ink)',
              }
            : undefined
        }
      >
        <div
          className={`flex items-center gap-2.5 border-b px-4 py-3 ${
            isRetro ? 'retro-ipod-topbar border-[#0c4fb8]' : 'border-divider'
          }`}
        >
          <Search size={16} className={isRetro ? 'text-white' : 'text-key'} aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(filtered[selected]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Jump to a page, playlist, or action…"
            className={`min-w-0 flex-1 border-0 bg-transparent text-[14px] outline-none ${
              isRetro
                ? '!bg-transparent !border-0 !shadow-none text-white placeholder:text-white/75'
                : 'text-primary placeholder:text-tertiary'
            }`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className={`grid size-7 place-items-center rounded-full cursor-pointer ${
              isRetro ? 'bg-black/20 text-white hover:bg-black/30' : 'text-secondary hover:bg-quinary hover:text-primary'
            }`}
          >
            <X size={14} />
          </button>
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto p-2 [scrollbar-width:none]" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center type-callout text-secondary">
              No matching commands or playlists.
            </li>
          ) : (
            filtered.map((item, i) => {
              const active = i === selected;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setSelected(i)}
                    onClick={() => runItem(item)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors ${
                      active
                        ? isRetro
                          ? 'bg-gradient-to-b from-[#5bb0ff] to-[#146ef5] text-white'
                          : 'bg-key text-white'
                        : 'text-primary hover:bg-quinary'
                    }`}
                  >
                    <span className={active ? 'text-white' : 'text-key'}>{item.icon}</span>
                    <span className="min-w-0 flex-1 truncate type-callout-medium">{item.label}</span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        active ? 'bg-white/20 text-white' : 'bg-quaternary text-secondary'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div
          className={`flex items-center justify-between border-t px-4 py-2 text-[10px] font-medium ${
            isRetro ? 'border-[#8e96a6]/55 text-secondary' : 'border-divider text-tertiary'
          }`}
        >
          <span>Use ↑ ↓ to navigate · Enter to run</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
