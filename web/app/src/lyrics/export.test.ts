// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { buildLyricFilename, ttmlToLrc, ttmlToPlainText } from './export';

const SAMPLE_TTML = `
<tt xmlns="http://www.w3.org/ns/ttml">
  <body>
    <div>
      <p begin="00:00:05.250" end="00:00:08.000">Hello pocket hi-fi</p>
      <p begin="00:01:02.500" end="00:01:06.000">Pure sound everywhere</p>
    </div>
  </body>
</tt>
`;

describe('lyrics export', () => {
  it('converts TTML to synced LRC with metadata and per-song offset', () => {
    const lrc = ttmlToLrc(SAMPLE_TTML, {
      title: 'Midnight Signal',
      artist: 'ISO Artist',
      offsetMs: 500,
    });
    expect(lrc).toContain('[ti:Midnight Signal]');
    expect(lrc).toContain('[ar:ISO Artist]');
    expect(lrc).toContain('[by:ISO pod]');
    expect(lrc).toContain('[00:05.75]Hello pocket hi-fi');
    expect(lrc).toContain('[01:03.00]Pure sound everywhere');
  });

  it('extracts clean plain-text lyrics without timestamps', () => {
    expect(ttmlToPlainText(SAMPLE_TTML)).toBe('Hello pocket hi-fi\nPure sound everywhere');
  });

  it('builds filesystem-safe filenames across Windows, iOS, and Android', () => {
    expect(buildLyricFilename('AC/DC', 'Back: In *Black*?', 'lrc')).toBe('ACDC - Back In Black.lrc');
    expect(buildLyricFilename(undefined, undefined, 'lrc')).toBe('isopod-lyrics.lrc');
  });
});
