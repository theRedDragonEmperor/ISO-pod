import { party, useParty } from '@/party/listenTogether';
import { GripVertical, Infinity as InfinityIcon, MoreHorizontal, Shuffle, Trash2, X } from 'lucide-react';
import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
import { Artwork } from '@/components/music/Artwork';
import { formatDuration } from '@/components/music/links';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { triggerTactileFeedback } from '@/lib/haptics';
import { autoplaySectionStart, upcomingUserQueueIndices, type QueueEntry } from '@/playback/queue/timeline';
import { CROSSFADE_CHOICES, usePlayer } from '@/state/player';

const square = 'grid size-7 place-items-center rounded-[6px] text-secondary hover:bg-quinary aria-pressed:text-key';
const list = 'flex flex-col';

/** Queue row with pointer-based drag-to-reorder handle + swipe-left-to-remove (works on iOS, Android & Windows). */
function Row({
  entry,
  at,
  onDragStart,
  onDropAt,
  dragging,
  onPointerDragMove,
  onPointerDragEnd,
}: {
  entry: QueueEntry;
  at: number;
  onDragStart: (at: number) => void;
  onDropAt: (at: number) => void;
  dragging: boolean;
  onPointerDragMove: (clientY: number) => void;
  onPointerDragEnd: () => void;
}) {
  const { jumpTo, removeAt, playNext } = usePlayer.getState();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [over, setOver] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number; locked: 'x' | 'y' | null } | null>(null);
  const close = useCallback(() => setAnchor(null), []);
  const { track } = entry;

  const onRowPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, locked: null };
  };

  const onRowPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      start.locked = Math.abs(dx) > Math.abs(dy) && dx < 0 ? 'x' : 'y';
    }
    if (start.locked === 'x') {
      setSwipeX(Math.max(-92, Math.min(0, dx)));
    }
  };

  const onRowPointerEnd = () => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (start?.locked === 'x' && swipeX <= -64) {
      triggerTactileFeedback('swipe');
      removeAt(at);
    }
    setSwipeX(0);
  };

  return (
    <li
      data-queue-index={at}
      className="group/row relative overflow-hidden rounded-row data-dragging:opacity-45 data-over:before:absolute data-over:before:inset-x-2.5 data-over:before:top-0 data-over:before:z-10 data-over:before:border-t-2 data-over:before:border-t-key"
      data-over={over || undefined}
      data-dragging={dragging || undefined}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(at);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDropAt(at);
      }}
    >
      {/* Swipe-to-remove background reveal */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 flex w-24 items-center justify-end bg-key/90 pr-4 text-white transition-opacity ${
          swipeX < -6 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <Trash2 size={16} />
      </div>

      <div
        className={`relative grid h-[56px] grid-cols-[18px_40px_minmax(0,1fr)_40px] items-center gap-x-2.5 rounded-row px-1.5 touch-pan-y transition-[background-color,transform] hover:bg-quinary ${
          swipeX === 0 ? 'duration-200' : 'duration-0'
        }`}
        style={swipeX !== 0 ? { transform: `translate3d(${swipeX}px, 0, 0)` } : undefined}
        onPointerDown={onRowPointerDown}
        onPointerMove={onRowPointerMove}
        onPointerUp={onRowPointerEnd}
        onPointerCancel={onRowPointerEnd}
        onDoubleClick={() => jumpTo(at)}
      >
        {/* Touch-friendly drag handle (works on iOS Safari, Android Chrome, and Windows) */}
        <button
          type="button"
          aria-label={`Reorder ${track.title}`}
          title="Drag to reorder"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            triggerTactileFeedback('tick');
            onDragStart(at);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            e.preventDefault();
            onPointerDragMove(e.clientY);
          }}
          onPointerUp={(e) => {
            if (!dragging) return;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            onPointerDragEnd();
          }}
          onPointerCancel={onPointerDragEnd}
          className="grid h-10 w-4 cursor-grab touch-none place-items-center text-tertiary hover:text-primary active:cursor-grabbing"
        >
          <GripVertical size={14} aria-hidden />
        </button>

        <div className="relative size-10">
          <Artwork src={track.thumbnail} displayWidth={40} radius="var(--radius-artwork-small)" />
          <button
            className="absolute -top-1.5 -left-1.5 hidden size-[22px] place-items-center rounded-full bg-thick-material text-primary shadow-[0_1px_3px_#0004] [backdrop-filter:blur(10px)] group-hover/row:grid"
            aria-label={`Remove ${track.title}`}
            onClick={() => removeAt(at)}
          >
            <X size={12} strokeWidth={3} />
          </button>
        </div>

        <button className="flex min-w-0 flex-col text-start" onClick={() => jumpTo(at)} aria-label={`Play ${track.title}`}>
          <span className="truncate type-body text-primary">{track.title}</span>
          <span className="truncate type-body text-secondary">{track.artists.map((a) => a.name).join(', ')}</span>
        </button>

        <div className="relative grid items-center justify-items-end">
          <span className="type-body tabular-nums text-secondary group-hover/row:invisible group-has-[[data-open]]/row:invisible">
            {formatDuration(track.durationSec)}
          </span>
          <button
            className="absolute inset-y-0 right-0 my-auto hidden size-7 place-items-center rounded-full text-key group-hover/row:grid data-open:grid"
            aria-label={`More options for ${track.title}`}
            aria-haspopup="menu"
            data-open={anchor !== null || undefined}
            onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>

      {anchor && (
        <Menu anchor={anchor} onClose={close} label={track.title}>
          <MenuItem onSelect={() => (close(), jumpTo(at))}>Play Now</MenuItem>
          <MenuItem
            onSelect={() => {
              close();
              removeAt(at);
              playNext([track], entry.source);
            }}
          >
            Play Next
          </MenuItem>
          <MenuSeparator />
          <MenuItem destructive onSelect={() => (close(), removeAt(at))}>
            Remove from Up Next
          </MenuItem>
        </Menu>
      )}
    </li>
  );
}

/** Up Next queue panel with touch drag-to-reorder, swipe-left-to-remove, smart shuffle, and save-to-playlist. */
export function UpNext({ inPanel = false }: { inPanel?: boolean }) {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const localAutoplay = usePlayer((s) => s.autoplay);
  const inParty = useParty((s) => !!s.code);
  const partyAutoplay = useParty((s) => s.playback.autoplayEnabled);
  const autoplay = inParty ? partyAutoplay : localAutoplay;
  const repeat = usePlayer((s) => s.repeat);
  const crossfadeSec = usePlayer((s) => s.crossfadeSec);
  const tiers = queue.map((e) => e.tier);
  const {
    setAutoplay,
    setCrossfade,
    clearUpNext,
    move,
    smartShuffleQueue,
    deduplicateQueue,
    sortUpcomingQueue,
  } = usePlayer.getState();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const pointerTargetRef = useRef<number | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  const handleSaveQueueAsPlaylist = () => {
    close();
    const tracksToSave = queue.slice(Math.max(0, index)).map((e) => e.track);
    if (tracksToSave.length === 0) return;
    const baseName = `Queue ${new Date().toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
    const created = useLocalLibrary.getState().createPlaylist(baseName, tracksToSave);
    if (!created) return;
    setSavedNotice(`Saved “${created.title}” (${tracksToSave.length} songs)`);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handlePointerDragMove = (clientY: number) => {
    const el = document.elementFromPoint(window.innerWidth / 2, clientY) as HTMLElement | null;
    const li = el?.closest<HTMLElement>('[data-queue-index]');
    if (!li) return;
    const targetIdx = Number(li.dataset.queueIndex);
    if (Number.isInteger(targetIdx) && targetIdx >= 0) {
      pointerTargetRef.current = targetIdx;
    }
  };

  const handlePointerDragEnd = () => {
    if (dragFrom !== null && pointerTargetRef.current !== null && pointerTargetRef.current !== dragFrom) {
      move(dragFrom, pointerTargetRef.current);
      triggerTactileFeedback('tap');
    }
    pointerTargetRef.current = null;
    setDragFrom(null);
  };

  const upcoming = queue.slice(index + 1);
  const playingFrom = queue[index]?.source?.title;
  const autoplayAt = autoplaySectionStart(tiers, index);
  const beforeAutoplay = autoplayAt === null ? upcoming : queue.slice(index + 1, autoplayAt);
  const afterAutoplay = autoplayAt === null ? [] : queue.slice(Math.max(autoplayAt, index + 1));
  const canClear = upcomingUserQueueIndices(tiers, index).length > 0;

  const rows = (entries: QueueEntry[]) =>
    entries.map((entry) => {
      const at = queue.indexOf(entry, index + 1);
      return (
        <Row
          key={`${entry.track.videoId}-${at}`}
          entry={entry}
          at={at}
          dragging={dragFrom === at}
          onDragStart={setDragFrom}
          onDropAt={(to) => {
            if (dragFrom !== null) move(dragFrom, to);
            setDragFrom(null);
          }}
          onPointerDragMove={handlePointerDragMove}
          onPointerDragEnd={handlePointerDragEnd}
        />
      );
    });

  return (
    <>
      <div
        className={`flex items-center gap-1.5 px-5 pt-4 pb-3 ${
          inPanel ? 'max-md:pr-14 md:[@media(orientation:landscape)]:pr-12' : 'pt-3 px-4'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h3 className="type-title-2-emphasized">Up Next</h3>
          {upcoming.length > 0 && (
            <span className="rounded-full bg-quinary px-2 py-0.5 text-[11px] font-semibold tabular-nums text-secondary">
              {upcoming.length}
            </span>
          )}
        </div>
        {upcoming.length > 1 && (
          <button
            type="button"
            className={square}
            aria-label="Smart Shuffle Queue"
            title="Smart Shuffle Upcoming Queue"
            onClick={smartShuffleQueue}
          >
            <Shuffle size={14} strokeWidth={2.2} />
          </button>
        )}
        {canClear && (
          <button
            className="mr-0.5 rounded-full bg-quinary px-2.5 py-1 text-[11px] font-semibold text-key transition hover:bg-quaternary active:scale-95 cursor-pointer"
            onClick={clearUpNext}
          >
            Clear
          </button>
        )}
        <button
          className={square}
          aria-label="AutoPlay"
          title="AutoPlay: keep playing similar music when the queue ends"
          aria-pressed={autoplay}
          onClick={() => (inParty ? party.setAutoplay(!autoplay) : setAutoplay(!autoplay))}
        >
          <InfinityIcon size={16} strokeWidth={2.4} />
        </button>
        <button className={square} aria-label="Playback options" aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>
          <MoreHorizontal size={16} />
        </button>
        {anchor && (
          <Menu anchor={anchor} onClose={close} label="Playback options">
            <MenuHeader>Crossfade</MenuHeader>
            {CROSSFADE_CHOICES.map((seconds) => (
              <MenuItem key={seconds} checked={crossfadeSec === seconds} onSelect={() => (close(), setCrossfade(seconds))}>
                {seconds === 0 ? 'Off' : `${seconds} seconds`}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuHeader>Queue Tools</MenuHeader>
            <MenuItem onSelect={() => (close(), smartShuffleQueue())}>Smart Shuffle (Space Artists)</MenuItem>
            <MenuItem onSelect={() => (close(), deduplicateQueue())}>Remove Duplicates</MenuItem>
            <MenuItem onSelect={() => (close(), sortUpcomingQueue('title'))}>Sort by Title</MenuItem>
            <MenuItem onSelect={() => (close(), sortUpcomingQueue('artist'))}>Sort by Artist</MenuItem>
            <MenuItem onSelect={() => (close(), sortUpcomingQueue('duration'))}>Sort by Duration</MenuItem>
            {queue.length > 0 && (
              <>
                <MenuSeparator />
                <MenuItem onSelect={handleSaveQueueAsPlaylist}>Save Queue as Playlist</MenuItem>
              </>
            )}
          </Menu>
        )}
      </div>
      {savedNotice && (
        <p className="mx-5 mb-2 rounded-[8px] bg-[#30d158]/15 px-3 py-1.5 type-caption font-medium text-[#30d158]">
          {savedNotice}
        </p>
      )}
      {playingFrom && <p className="truncate px-5 pb-2 type-callout text-secondary">Playing from {playingFrom}</p>}

      {upcoming.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-20 text-center type-callout text-secondary">
          <p className="type-callout-emphasized">Nothing in Up Next</p>
          <p>
            {autoplay && repeat === 'off' && index >= 0
              ? 'Endless Radio is finding similar music.'
              : 'Songs you play next appear here.'}
          </p>
          {index >= 0 && !autoplay && (
            <button
              type="button"
              onClick={() => setAutoplay(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-key px-3.5 py-1.5 type-caption font-semibold text-white transition hover:brightness-110 cursor-pointer"
            >
              <InfinityIcon size={14} strokeWidth={2.4} />
              <span>Enable Endless Radio</span>
            </button>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[120px] [scrollbar-width:none]">
          <ol className={list}>{rows(beforeAutoplay)}</ol>
          {afterAutoplay.length > 0 && (
            <>
              <h4 className="mx-2.5 mt-[18px] mb-0.5 flex items-center gap-1.5 type-callout-emphasized">
                <InfinityIcon size={14} strokeWidth={2.4} /> AutoPlay
              </h4>
              <p className="mx-2.5 mb-2 type-callout text-secondary">Similar music, from YouTube Music’s radio.</p>
              <ol className={list}>{rows(afterAutoplay)}</ol>
            </>
          )}
        </div>
      )}
    </>
  );
}
