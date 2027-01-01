import { ChevronDown, ListMusic, Pause, Play, Search, Settings, Smartphone, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MdOutlineExtension } from 'react-icons/md';
import { PrefetchLink, PrefetchNavLink } from '@/components/PrefetchLink';
import { LogoMark } from '@/components/icons/LogoMark';
import {
  AlbumsIcon,
  AllPlaylistsIcon,
  ArtistsIcon,
  HomeIcon,
  MadeForYouIcon,
  NewIcon,
  RecentlyAddedIcon,
  SearchIcon,
  SongsIcon,
  type NavIconProps,
} from '@/components/icons/NavIcons';
import { hrefFor } from '@/components/music/links';
import { LIBRARY_SECTIONS, type LibrarySection } from '@/data/music/library';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { useLibraryPlaylists, useSignedIn } from '@/data/music/queries';
import { useExtensionUpdate } from '@/extension/useExtensionUpdate';
import { sizedArtwork } from '@/lib/artwork';
import { getPlatformLabel, isIosDevice, isPhoneBrowser } from '@/lib/platform';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { AccountButton } from './AccountButton';

interface NavItem {
  to: string;
  label: string;
  Icon: (props: NavIconProps) => React.ReactNode;
}

const PRIMARY: NavItem[] = [
  { to: '/home', label: 'Home', Icon: HomeIcon },
  { to: '/search', label: 'Search', Icon: SearchIcon },
  { to: '/new', label: 'New', Icon: NewIcon },
  { to: '/library', label: 'Library', Icon: AllPlaylistsIcon },
];

const LIBRARY_ICONS: Record<Exclude<LibrarySection, 'playlists'>, NavItem['Icon']> = {
  recent: RecentlyAddedIcon,
  artists: ArtistsIcon,
  albums: AlbumsIcon,
  songs: SongsIcon,
  'made-for-you': MadeForYouIcon,
};

const LIBRARY: NavItem[] = (Object.keys(LIBRARY_ICONS) as (keyof typeof LIBRARY_ICONS)[]).map((section) => ({
  to: `/library/${section}`,
  label: LIBRARY_SECTIONS[section].title,
  Icon: LIBRARY_ICONS[section],
}));

const navItem =
  'group flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-[13.5px] leading-none font-medium text-primary/88 transition-[background-color,color,box-shadow,transform] duration-150 hover:bg-quinary hover:text-primary active:scale-[0.985] aria-[current=page]:font-semibold aria-[current=page]:text-primary';
const navIcon = 'inline-grid size-5 flex-none place-items-center text-secondary transition-colors group-hover:text-primary group-aria-[current=page]:text-key';
const navLabel = 'min-w-0 flex-1 truncate';
const sectionHeader = 'mt-5 mb-1.5 px-2.5 text-[10px] font-bold tracking-[0.12em] text-tertiary uppercase';
const list = 'flex flex-col gap-0.5';

function SidebarNowPlaying({ onOpen }: { onOpen: () => void }) {
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const isPlaying = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const togglePlay = usePlayer((s) => s.togglePlay);
  if (!nowPlaying) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        onOpen();
        useUi.getState().setFullScreen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
          useUi.getState().setFullScreen(true);
        }
      }}
      title="Open Full-Screen Player"
      className={`group flex w-full cursor-pointer items-center gap-2.5 p-2 transition-all active:scale-[0.985] ${
        isRetro
          ? 'retro-lcd-well rounded-[10px]'
          : 'rounded-[14px] border border-white/10 bg-white/[0.045] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-white/18 hover:bg-white/[0.08]'
      }`}
    >
      <div
        className={`relative size-10 shrink-0 overflow-hidden bg-black/25 ${
          isRetro ? 'rounded-[6px] border border-(--retro-bevel)' : 'rounded-[8px] shadow-sm'
        }`}
      >
        {nowPlaying.artworkUrl ? (
          <img
            src={sizedArtwork(nowPlaying.artworkUrl, 80)}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center text-tertiary">
            <LogoMark size={16} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {isPlaying && (
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full animate-pulse ${
                isRetro ? 'bg-[#146ef5]' : 'bg-key'
              }`}
            />
          )}
          <span className="truncate text-[12px] leading-tight font-semibold text-primary">
            {nowPlaying.title}
          </span>
        </div>
        <div className="mt-0.5 truncate text-[10.5px] leading-tight text-secondary">
          {nowPlaying.artist}
        </div>
      </div>

      <button
        type="button"
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={(e) => {
          e.stopPropagation();
          togglePlay();
        }}
        className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-transform hover:scale-106 active:scale-90 ${
          isRetro
            ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] to-[#146ef5] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
            : 'bg-white/12 text-white hover:bg-key'
        }`}
      >
        {isPlaying ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" className="translate-x-[0.5px]" />}
      </button>
    </div>
  );
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  return (
    <ul className={list}>
      {items.map(({ to, label, Icon }) => (
        <li key={to}>
          <PrefetchNavLink to={to} className={navItem} onClick={onNavigate}>
            <Icon size={20} className={navIcon} />
            <span className={navLabel}>{label}</span>
          </PrefetchNavLink>
        </li>
      ))}
    </ul>
  );
}

function LibraryNav({ signedIn, onNavigate }: { signedIn: boolean; onNavigate: () => void }) {
  const playlists = useLibraryPlaylists();
  const localPlaylists = useLocalLibrary((s) => s.playlists);
  const quickItems = signedIn
    ? LIBRARY
    : LIBRARY.filter((entry) => entry.to === '/library/recent' || entry.to === '/library/songs');

  return (
    <>
      <h2 className={sectionHeader}>Collection</h2>
      <NavList items={quickItems} onNavigate={onNavigate} />

      <h2 className={sectionHeader}>Playlists</h2>
      <ul className={list}>
        <li>
          <PrefetchNavLink to="/library/playlists" className={navItem} onClick={onNavigate}>
            <AllPlaylistsIcon size={20} className={navIcon} />
            <span className={navLabel}>{LIBRARY_SECTIONS.playlists.title}</span>
          </PrefetchNavLink>
        </li>
        {localPlaylists.map((playlist) => (
          <li key={playlist.id}>
            <PrefetchNavLink
              to={`/library?playlist=${encodeURIComponent(playlist.id)}`}
              className={navItem}
              onClick={onNavigate}
            >
              <span className={navIcon}>
                <ListMusic size={16} strokeWidth={1.9} />
              </span>
              <span className={navLabel}>{playlist.title}</span>
            </PrefetchNavLink>
          </li>
        ))}
        {signedIn &&
          playlists.data?.map((playlist) => (
            <li key={playlist.id}>
              <PrefetchNavLink to={hrefFor(playlist) ?? '/library/playlists'} className={navItem} onClick={onNavigate}>
                <span className={navIcon}>
                  <ListMusic size={16} strokeWidth={1.9} />
                </span>
                <span className={navLabel}>{playlist.title}</span>
              </PrefetchNavLink>
            </li>
          ))}
      </ul>
    </>
  );
}

const ios = isIosDevice();
const mobile = isPhoneBrowser();
const platformLabel = getPlatformLabel();

/** Dual-edition left navigation sidebar (slide-in drawer below 768px). */
export function Sidebar() {
  const drawerOpen = useUi((s) => s.drawerOpen);
  const setDrawerOpen = useUi((s) => s.setDrawerOpen);
  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';
  const update = useExtensionUpdate();
  const [moreOpen, setMoreOpen] = useState(false);
  const signedIn = useSignedIn();
  const close = () => setDrawerOpen(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  return (
    <>
      <nav
        id="main-nav-drawer"
        className="absolute inset-y-0 left-0 z-(--z-web-chrome) flex w-[calc(var(--web-navigation-width)+var(--safe-left))] flex-col pt-(--safe-top) glass-material max-md:w-[min(300px,82vw)] max-md:-translate-x-full max-md:shadow-glass max-md:transition-transform max-md:duration-(--duration-panel) max-md:ease-panel max-md:data-[open=true]:translate-none"
        data-open={drawerOpen}
        aria-label="Main"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
          touchStartX.current = null;
          if (dx < -56) close();
        }}
      >
        {/* Brand Header */}
        <div
          className="flex h-[68px] shrink-0 items-center justify-between pr-3.5 [@media(orientation:landscape)_and_(max-height:580px)]:h-12"
          style={{ paddingLeft: 'max(16px, var(--safe-left))' }}
        >
          <PrefetchLink
            to="/home"
            className="group inline-flex min-w-0 items-center gap-2.5 rounded-[10px] py-1 pr-2 transition-opacity hover:opacity-90"
            aria-label="ISO pod, Home"
            onClick={close}
          >
            <span
              className={`grid size-8.5 shrink-0 place-items-center ${
                isRetro
                  ? 'retro-hw-btn rounded-[9px]'
                  : 'rounded-[10px] border border-white/14 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
              }`}
            >
              <LogoMark size={20} className="text-primary" />
            </span>
            <span className="flex min-w-0 flex-col leading-none">
              <span className="text-[17px] leading-[19px] font-bold tracking-[-0.025em] text-primary">
                ISO pod
              </span>
              <span className="mt-0.5 truncate text-[9.5px] font-semibold tracking-[0.11em] text-tertiary uppercase">
                Pocket Hi-Fi
              </span>
            </span>
          </PrefetchLink>

          <button
            type="button"
            className="hidden size-10 place-items-center rounded-full text-secondary hover:bg-quinary hover:text-primary max-md:grid"
            aria-label="Close menu"
            onClick={close}
          >
            <X size={19} strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable nav region */}
        <div
          className="min-h-0 flex-1 overflow-y-auto pr-3.5 [scrollbar-width:none]"
          style={{ paddingLeft: 'max(16px, var(--safe-left))' }}
        >
          <button
            type="button"
            onClick={() => {
              close();
              useUi.getState().setCommandPaletteOpen(true);
            }}
            className={`mb-3 flex h-8.5 w-full cursor-pointer items-center justify-between gap-2 px-2.5 text-[12px] font-medium transition-colors max-md:hidden ${
              isRetro
                ? 'retro-lcd-well rounded-[8px] text-secondary hover:text-primary'
                : 'rounded-[10px] border border-white/[0.08] bg-white/[0.04] text-secondary hover:border-white/15 hover:bg-white/[0.08] hover:text-primary'
            }`}
            title="Open Quick Command Palette (Ctrl+K)"
          >
            <span className="flex items-center gap-2 truncate">
              <Search size={13} aria-hidden className="shrink-0 opacity-75" />
              <span>Quick jump…</span>
            </span>
            <kbd
              className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                isRetro
                  ? 'border border-(--retro-bevel)/70 bg-white/55 text-secondary'
                  : 'bg-white/[0.08] text-tertiary'
              }`}
            >
              Ctrl K
            </kbd>
          </button>

          <NavList items={PRIMARY} onNavigate={close} />
          <LibraryNav signedIn={signedIn} onNavigate={close} />
        </div>

        {/* Bottom Dock */}
        <div
          className={`flex shrink-0 flex-col gap-2 border-t pt-2.5 pr-3.5 pb-[max(14px,var(--safe-bottom))] [@media(orientation:landscape)_and_(max-height:580px)]:gap-1.5 [@media(orientation:landscape)_and_(max-height:580px)]:pt-2 [@media(orientation:landscape)_and_(max-height:580px)]:pb-[max(10px,var(--safe-bottom))] ${
            isRetro ? 'border-(--retro-bevel)/60' : 'border-white/[0.07]'
          }`}
          style={{ paddingLeft: 'max(16px, var(--safe-left))' }}
        >
          <div>
            <button
              type="button"
              className={`${navItem} h-8 text-[12.5px]`}
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
            >
              <span className={navIcon}>
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}
                />
              </span>
              <span className={navLabel}>Account &amp; More</span>
              {update.state === 'available' && (
                <span className="size-2 shrink-0 rounded-full bg-key" title={`Version ${update.latest.version} is available`} />
              )}
            </button>

            {moreOpen && (
              <div
                className={`mt-1.5 flex flex-col gap-1 p-1.5 ${
                  isRetro
                    ? 'retro-lcd-well rounded-[10px]'
                    : 'rounded-[12px] border border-white/10 bg-white/[0.035]'
                }`}
              >
                {ios || mobile ? (
                  <PrefetchNavLink to="/settings" className={navItem} onClick={close}>
                    <span className={navIcon}>
                      <Smartphone size={16} />
                    </span>
                    <span className={navLabel}>{ios ? 'iOS Setup & Proxy' : 'Mobile Setup & Proxy'}</span>
                  </PrefetchNavLink>
                ) : (
                  <PrefetchNavLink to="/extension" className={navItem} onClick={close}>
                    <span className={navIcon}>
                      <MdOutlineExtension size={17} />
                    </span>
                    <span className={navLabel}>ISO pod Extension</span>
                    {update.state === 'available' && (
                      <span
                        className="ml-auto rounded-full bg-key px-1.5 py-0.5 text-[9.5px] font-bold text-white"
                        title={`Version ${update.latest.version} is available`}
                      >
                        Update
                      </span>
                    )}
                  </PrefetchNavLink>
                )}
                <div className="px-1 pt-0.5">
                  <AccountButton />
                </div>
              </div>
            )}
          </div>

          <SidebarNowPlaying onOpen={close} />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span
              className={`truncate rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.04em] ${
                isRetro
                  ? 'border border-(--retro-bevel)/70 bg-black/[0.06] text-secondary'
                  : 'bg-white/[0.05] text-tertiary'
              }`}
            >
              {platformLabel}
            </span>
            <PrefetchNavLink
              to="/settings"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-2 text-[12px] font-medium text-secondary transition-colors hover:bg-quinary hover:text-primary aria-[current=page]:bg-quinary aria-[current=page]:text-primary"
              aria-label="Settings"
              title="Settings"
              onClick={close}
            >
              <Settings size={15} strokeWidth={1.9} />
              <span>Settings</span>
            </PrefetchNavLink>
          </div>
        </div>
      </nav>
      {drawerOpen && (
        <div
          className="absolute inset-0 z-[calc(var(--z-web-chrome)-1)] hidden bg-scrim max-md:block"
          onClick={close}
          aria-hidden="true"
        />
      )}
    </>
  );
}
