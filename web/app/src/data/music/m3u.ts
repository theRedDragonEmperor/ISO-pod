import type { LocalPlaylist } from './localLibrary';

/** Builds a portable UTF-8 `.m3u8` playlist file (compatible with VLC, Foobar, Windows Media Player, Android players). */
export function buildM3uPlaylist(playlist: Pick<LocalPlaylist, 'title' | 'tracks'>): string {
  const safeTitle = playlist.title.replace(/[\r\n]+/g, ' ').trim() || 'ISO pod Playlist';
  const lines: string[] = ['#EXTM3U', `#PLAYLIST:${safeTitle}`];
  for (const track of playlist.tracks) {
    const duration =
      typeof track.durationSec === 'number' && Number.isFinite(track.durationSec) && track.durationSec > 0
        ? Math.round(track.durationSec)
        : -1;
    const artist = track.artists
      .map((a) => a.name.trim())
      .filter(Boolean)
      .join(', ');
    const title = track.title.replace(/[\r\n]+/g, ' ').trim();
    const label = artist ? `${artist} - ${title}` : title;
    lines.push(`#EXTINF:${duration},${label}`);
    lines.push(`https://music.youtube.com/watch?v=${encodeURIComponent(track.videoId)}`);
  }
  return `${lines.join('\n')}\n`;
}

export function buildM3uFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'isopod-playlist'}.m3u8`;
}

export function downloadM3uPlaylist(playlist: Pick<LocalPlaylist, 'title' | 'tracks'>): void {
  const content = buildM3uPlaylist(playlist);
  const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildM3uFilename(playlist.title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
