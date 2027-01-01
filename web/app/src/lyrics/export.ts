import { isGap } from './model';
import { parseTtml } from './parse';

export interface ExportLyricMeta {
  title?: string;
  artist?: string;
  offsetMs?: number;
}

function formatLrcTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safe / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const centis = Math.floor((safe % 1000) / 10);
  return `[${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(centis).padStart(2, '0')}]`;
}

/** Converts TTML lyrics into standard synced `.lrc` text, honoring per-song offset. */
export function ttmlToLrc(ttml: string, meta: ExportLyricMeta = {}): string {
  const lines = parseTtml(ttml);
  const offsetMs = Math.round(meta.offsetMs ?? 0);
  const header: string[] = [];
  if (meta.title?.trim()) header.push(`[ti:${meta.title.trim()}]`);
  if (meta.artist?.trim()) header.push(`[ar:${meta.artist.trim()}]`);
  header.push('[by:ISO pod]');

  const body = lines
    .filter((line) => !isGap(line))
    .map((line) => {
      const text = line.text.replace(/\s+/g, ' ').trim();
      if (!text) return null;
      return `${formatLrcTimestamp(line.timeMs + offsetMs)}${text}`;
    })
    .filter((entry): entry is string => entry !== null);

  return `${[...header, '', ...body].join('\n').trim()}\n`;
}

/** Extracts clean plain-text lyrics (one line per sung phrase). */
export function ttmlToPlainText(ttml: string): string {
  return parseTtml(ttml)
    .filter((line) => !isGap(line))
    .map((line) => line.text.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/** Builds a filesystem-safe download name for exported lyrics across Windows, iOS & Android. */
export function buildLyricFilename(artist: string | undefined, title: string | undefined, ext = 'lrc'): string {
  const clean = (value: string) =>
    value
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64);
  const parts = [artist ? clean(artist) : '', title ? clean(title) : ''].filter(Boolean);
  const stem = parts.join(' - ') || 'isopod-lyrics';
  return `${stem}.${ext}`;
}

/** Triggers a local text file download in the browser. */
export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
