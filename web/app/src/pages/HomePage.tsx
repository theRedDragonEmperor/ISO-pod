import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, Pause, Play, Shuffle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { PrefetchLink } from '@/components/PrefetchLink';
import { Shelves } from '@/components/music/ShelfView';
import { LoadError, LoadMoreError } from '@/components/music/States';
import { LogoMark } from '@/components/icons/LogoMark';
import { buildMoodMixTracks, MOOD_MIXES, type MoodMixId } from '@/data/music/genreRadio';
import { useOfflineCache } from '@/data/music/offlineCache';
import { useHome, useLibrary, useYouTubeReady } from '@/data/music/queries';
import { useLocalLibrary } from '@/data/music/localLibrary';
import type { Shelf, Track } from '@/data/music/types';
import { buildMultiSourceHomeShelves } from '@/data/sources/homeRecommendations';
import { sizedArtwork } from '@/lib/artwork';
import { HomeSkeleton } from '@/skeletons/PageSkeletons';
import { ShelfSkeleton } from '@/skeletons/ShelfSkeleton';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

const RECENT_TITLE = 'Recently Played';
const RECENT_LIMIT = 20;

/**
 * The account's listening history, newest first, one row per song
 * (YtMusicRepository.recentlyPlayed): the first 20, signed in only. The same
 * query as Library's Recently Played, so either page warms the other.
 */
function useRecentlyPlayed(): Track[] {
  const history = useLibrary('recent');
  const localRecent = useLocalLibrary((s) => s.recentTracks);
  const remote = history.data?.pages[0]?.data.tracks ?? [];
  const merged = [...localRecent, ...remote];
  const seen = new Set<string>();
  return merged.filter((t) => !seen.has(t.videoId) && seen.add(t.videoId)).slice(0, RECENT_LIMIT);
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 22) return 'Good Evening';
  return 'Late Night Mix';
}

/** Multi-source Home feed: Quick Hub, personalized history, Audius, iTunes & YouTube Music shelves. */
export default function HomePage() {
  const { missing } = useYouTubeReady();
  const home = useHome();
  const recent = useRecentlyPlayed();
  const favorites = useLocalLibrary((s) => s.favorites);
  const playlists = useLocalLibrary((s) => s.playlists);
  const offlineCount = useOfflineCache((s) => s.tracks.length);
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const isPlaying = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const sentinel = useRef<HTMLDivElement>(null);
  const [loadingMood, setLoadingMood] = useState<MoodMixId | null>(null);

  const handlePlayMoodMix = async (moodId: MoodMixId) => {
    if (loadingMood) return;
    setLoadingMood(moodId);
    try {
      const { title, tracks } = await buildMoodMixTracks(moodId);
      if (tracks.length > 0) {
        usePlayer.getState().playTracks(tracks, 0, { title, type: 'library', id: `mood-${moodId}` });
      }
    } finally {
      setLoadingMood(null);
    }
  };

  const handleShuffleFavorites = () => {
    if (!favorites.length) return;
    const shuffled = [...favorites];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    usePlayer.getState().playTracks(shuffled, 0, { title: 'Shuffled Favorites', type: 'library', id: 'favorites-shuffle' });
  };

  const resumeTrack = recent[0] ?? null;

  const uiMode = useUi((s) => s.uiMode);
  const isRetro = uiMode === 'retro';

  const quickHub = (
    <div className="mx-(--body-gutter) mt-3 mb-2 space-y-3" aria-label="Quick Hub & Mood Mixes">
      <div className="ui-hero-card grid gap-4 p-5 max-sm:p-4 [@media(orientation:landscape)_and_(max-height:580px)]:p-3.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0 space-y-2.5">
          <div>
            <h2 className="type-title-1-emphasized tracking-[-0.025em] text-primary [@media(orientation:landscape)_and_(max-height:580px)]:type-title-2-emphasized">
              {getGreeting()}
            </h2>
            <p className="mt-0.5 type-callout text-secondary">
              Pure Sound. Pocket Hi-Fi. Pick a mood or jump straight back into your library.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            {favorites.length > 0 && (
              <button
                type="button"
                onClick={handleShuffleFavorites}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-white shadow-sm transition-all hover:brightness-110 active:scale-95 ${
                  isRetro
                    ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                    : 'bg-key shadow-[0_4px_14px_color-mix(in_srgb,var(--keyColor)_36%,transparent)]'
                }`}
              >
                <Shuffle size={12} aria-hidden />
                <span>Shuffle Favorites ({favorites.length})</span>
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-pill px-3 py-1.5 text-secondary ${
                isRetro
                  ? 'border border-(--retro-bevel) bg-black/[0.06] shadow-inner'
                  : 'border border-white/12 bg-white/[0.07]'
              }`}
            >
              {playlists.length} Playlists
            </span>
            {offlineCount > 0 && (
              <PrefetchLink
                to="/settings"
                className="inline-flex items-center gap-1 rounded-pill border border-key/30 bg-key/12 px-3 py-1.5 text-key transition-colors hover:bg-key/20"
              >
                <Download size={11} aria-hidden />
                <span>{offlineCount} Saved</span>
              </PrefetchLink>
            )}
          </div>
        </div>

        {(nowPlaying || resumeTrack) && (
          <div
            className={`flex w-full items-center gap-3 p-2.5 lg:w-[300px] ${
              isRetro
                ? 'retro-lcd-well rounded-[10px]'
                : 'rounded-[16px] border border-white/14 bg-black/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (nowPlaying) useUi.getState().setFullScreen(true);
                else if (resumeTrack) {
                  usePlayer.getState().playTracks(recent, 0, { title: 'Recently Played', type: 'library', id: 'recent' });
                }
              }}
              className={`relative size-12 shrink-0 cursor-pointer overflow-hidden bg-joe ${
                isRetro ? 'rounded-[6px] border border-(--retro-bevel)' : 'rounded-[10px] shadow-md'
              }`}
              aria-label={nowPlaying ? `Open ${nowPlaying.title}` : `Resume ${resumeTrack?.title}`}
            >
              {(nowPlaying?.artworkUrl || resumeTrack?.thumbnail) ? (
                <img
                  src={sizedArtwork(nowPlaying?.artworkUrl ?? resumeTrack?.thumbnail ?? '', 96)}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-tertiary">
                  <LogoMark size={20} />
                </span>
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold tracking-[0.1em] text-key uppercase">
                {nowPlaying ? (isPlaying ? 'Now Playing' : 'Paused') : 'Continue Listening'}
              </div>
              <div className="truncate type-callout-emphasized text-primary">
                {nowPlaying?.title ?? resumeTrack?.title}
              </div>
              <div className="truncate type-caption text-secondary">
                {nowPlaying?.artist ?? resumeTrack?.artists.map((a) => a.name).join(', ')}
              </div>
            </div>
            <button
              type="button"
              aria-label={nowPlaying ? (isPlaying ? 'Pause' : 'Play') : 'Resume playback'}
              onClick={() => {
                if (nowPlaying) usePlayer.getState().togglePlay();
                else if (resumeTrack) {
                  usePlayer.getState().playTracks(recent, 0, { title: 'Recently Played', type: 'library', id: 'recent' });
                }
              }}
              className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white transition-transform hover:scale-105 active:scale-92 ${
                isRetro
                  ? 'border border-[#0c4fb8] bg-gradient-to-b from-[#5bb0ff] via-[#146ef5] to-[#0c4fb8] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_2px_6px_rgba(0,0,0,0.28)]'
                  : 'bg-key shadow-[0_6px_18px_color-mix(in_srgb,var(--keyColor)_42%,transparent)]'
              }`}
            >
              {nowPlaying && isPlaying ? (
                <Pause size={17} fill="currentColor" />
              ) : (
                <Play size={17} fill="currentColor" className="translate-x-[1px]" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Mood Mixes pill strip cleanly outside the hero card (zero double box!) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {MOOD_MIXES.map((m) => {
          const busy = loadingMood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={loadingMood !== null}
              onClick={() => void handlePlayMoodMix(m.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-pill px-4 py-2 type-callout-emphasized text-primary transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 ${
                isRetro
                  ? 'retro-hw-btn'
                  : 'border border-white/12 bg-white/[0.06] backdrop-blur-md hover:border-key/45 hover:bg-white/[0.12] hover:shadow-md'
              }`}
            >
              <span aria-hidden>{m.emoji}</span>
              <span>{m.label}</span>
              {busy ? (
                <Loader2 size={13} className="animate-spin text-key" aria-hidden />
              ) : (
                <Play size={11} fill="currentColor" className="text-key" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const recentSeed = recent[0]?.videoId ?? 'none';
  const multiSource = useQuery({
    queryKey: ['home', 'multi-source', recentSeed],
    queryFn: () => buildMultiSourceHomeShelves({ recentTracks: recent, favorites, playlists }),
    staleTime: 5 * 60_000,
  });

  // Loads the next shelves before the bottom comes into view; after a failed
  // page it waits for Try Again rather than retrying on every scroll.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !home.hasNextPage || home.isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !home.isFetchingNextPage) void home.fetchNextPage();
      },
      { root: document.getElementById('scrollable-page'), rootMargin: '600px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [home.hasNextPage, home.isFetchingNextPage, home.isFetchNextPageError, home.fetchNextPage]);

  const externalShelves = multiSource.data ?? [];

  // Even without the YouTube extension, render multi-source Audius & iTunes recommendations.
  if (missing) {
    if (multiSource.isLoading && externalShelves.length === 0) return <HomeSkeleton />;
    return (
      <>
        <PageHeader title="Home" />
        {quickHub}
        <Shelves shelves={externalShelves} />
      </>
    );
  }

  // Only a failed first page replaces the feed if external shelves also failed to load.
  if (home.isError && !home.data && externalShelves.length === 0) {
    return (
      <>
        <PageHeader title="Home" />
        <LoadError error={home.error} onRetry={() => void home.refetch()} />
      </>
    );
  }
  if (!home.data && externalShelves.length === 0) return <HomeSkeleton />;

  // Keep Recently Played off the Home screen (still available in Library).
  const ytShelves = (home.data?.pages ?? [])
    .flatMap((page) => page.data)
    .filter((shelf) => shelf.title.trim().toLowerCase() !== RECENT_TITLE.toLowerCase());

  // Interleave multi-source Audius/iTunes recommendations with YouTube Music shelves for variety.
  const mergedShelves: Shelf[] = [];
  if (externalShelves[0]) mergedShelves.push(externalShelves[0]);
  if (ytShelves.length > 0) {
    mergedShelves.push(ytShelves[0]!);
    mergedShelves.push(...externalShelves.slice(1));
    mergedShelves.push(...ytShelves.slice(1));
  } else {
    mergedShelves.push(...externalShelves.slice(1));
  }

  return (
    <>
      <PageHeader title="Home" />
      {quickHub}
      <Shelves shelves={mergedShelves} />
      <div ref={sentinel} />
      {home.isFetchingNextPage && <ShelfSkeleton kind="square" />}
      {home.isFetchNextPageError && <LoadMoreError onRetry={() => void home.fetchNextPage()} />}
    </>
  );
}
