import { describe, expect, it } from 'vitest';
import { buildM3uFilename, buildM3uPlaylist } from './m3u';
import type { Track } from './types';

function makeTrack(videoId: string, title: string, artist: string, durationSec: number | null): Track {
  return {
    videoId,
    title,
    artists: [{ name: artist, id: null }],
    album: null,
    durationSec,
    thumbnail: null,
    explicit: false,
    index: null,
    plays: null,
  };
}

describe('m3u playlist export', () => {
  it('formats EXTM3U header, metadata, and canonical watch URLs', () => {
    const out = buildM3uPlaylist({
      title: 'Late Night\nDrive',
      tracks: [
        makeTrack('abc123', 'Midnight City', 'M83', 243.6),
        makeTrack('xyz 456', 'Intro', 'The xx', null),
      ],
    });
    expect(out).toBe(
      [
        '#EXTM3U',
        '#PLAYLIST:Late Night Drive',
        '#EXTINF:244,M83 - Midnight City',
        'https://music.youtube.com/watch?v=abc123',
        '#EXTINF:-1,The xx - Intro',
        'https://music.youtube.com/watch?v=xyz%20456',
        '',
      ].join('\n'),
    );
  });

  it('generates safe filenames', () => {
    expect(buildM3uFilename('Chill & Lo-Fi Beats!')).toBe('chill-lo-fi-beats.m3u8');
    expect(buildM3uFilename('   ')).toBe('isopod-playlist.m3u8');
  });
});
