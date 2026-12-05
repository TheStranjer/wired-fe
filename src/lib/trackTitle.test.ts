/**
 * Tests for the title cleaning rules: every tag, tail, remaster and quote
 * form, the artist split and the channel suffixes.
 */
import { describe, expect, it } from 'vitest';

import { cleanChannel, cleanTitle, splitArtist } from './trackTitle';

describe(cleanTitle, () => {
  it.each([
    'Song (Official Music Video)',
    'Song (Official Video)',
    'Song (Music Video)',
    'Song (Lyric Video)',
    'Song (Official Lyric Video)',
    'Song (Official Audio)',
    'Song (Visualizer)',
    'Song [Visualiser]',
    'Song (Lyrics)',
    'Song (Lyric)',
    'Song [HD]',
    'Song [HQ]',
    'Song (4K)',
    'Song (MV)',
    'Song [M/V]',
    'Song (Explicit)',
    'Song (HD Video)',
    'Song (OFFICIAL VIDEO) [hd]',
  ])('removes the upload tag from %s', (raw) => {
    expect(cleanTitle(raw)).toBe('Song');
  });

  it.each([
    'Song | Official Release',
    'Song // New Video',
    'Song ｜ Audio Only',
    'Song | with LYRICS on screen',
  ])('removes the upload tail from %s', (raw) => {
    expect(cleanTitle(raw)).toBe('Song');
  });

  it.each([
    'Song - Remastered 2011',
    'Song - Remaster',
    'Song (2011 Remaster)',
    'Song (4K Remaster)',
    'Song [HD Remastered]',
    'Song (Remastered)',
    'Song (Remastered Version)',
    'Song - 2009 remastered version ',
  ])('removes the remaster suffix from %s', (raw) => {
    expect(cleanTitle(raw)).toBe('Song');
  });

  it.each(['"Song"', '“Song”', "'Song'", '‘Song’', '" Song "', '"Song" (Official Video)'])(
    'strips the quotes around %s',
    (raw) => {
      expect(cleanTitle(raw)).toBe('Song');
    },
  );

  it('strips only one pair of quotes', () => {
    expect(cleanTitle('""Song""')).toBe('"Song"');
  });

  it('collapses runs of whitespace and trims', () => {
    expect(cleanTitle('  Around \t the\n\n World  ')).toBe('Around the World');
  });

  it.each([
    'Around the World',
    'Song (Live)',
    'Song | Part Two',
    'Remastered Dreams',
    'The "Best" Song',
  ])('leaves %s unchanged', (raw) => {
    expect(cleanTitle(raw)).toBe(raw);
  });

  it('leaves nothing of a title that is only noise', () => {
    expect(cleanTitle(' (Official Video) [HD] ')).toBe('');
  });
});

describe(splitArtist, () => {
  it.each([' - ', ' – ', ' — ', ' -- '])('splits at "%s"', (separator) => {
    expect(splitArtist(`Artist${separator}Song`)).toStrictEqual({
      artist: 'Artist',
      title: 'Song',
    });
  });

  it.each([
    ['A - B – C', 'A', 'B – C'],
    ['A – B - C', 'A', 'B - C'],
    ['A — B -- C', 'A', 'B -- C'],
    ['A -- B — C', 'A', 'B — C'],
  ])('splits %s at the earliest separator', (raw, artist, title) => {
    expect(splitArtist(raw)).toStrictEqual({ artist, title });
  });

  it('cleans both sides', () => {
    expect(splitArtist('"Daft  Punk" - One More Time (Official Video)')).toStrictEqual({
      artist: 'Daft Punk',
      title: 'One More Time',
    });
  });

  it.each([' - Song', 'Artist - ', '[HD] - Song', 'Artist - (Official Video)'])(
    'is null when a side of "%s" is blank',
    (raw) => {
      expect(splitArtist(raw)).toBeNull();
    },
  );

  it.each(['Song', 'Spider-Man', ''])('is null without a separator in "%s"', (raw) => {
    expect(splitArtist(raw)).toBeNull();
  });
});

describe(cleanChannel, () => {
  it.each([
    ['Daft Punk - Topic', 'Daft Punk'],
    ['DaftPunkVEVO', 'DaftPunk'],
    ['Daft Punk Official', 'Daft Punk'],
    ['Daft Punk Official Channel', 'Daft Punk'],
    ['  Daft Punk - Topic  ', 'Daft Punk'],
    ['Daft Punk VEVO', 'Daft Punk'],
  ])('reads "%s" as %s', (raw, expected) => {
    expect(cleanChannel(raw)).toBe(expected);
  });

  it.each(['Daft Punk', 'Daft Punk - topic', 'DaftPunkvevo', 'Official Daft Punk'])(
    'leaves "%s" unchanged',
    (raw) => {
      expect(cleanChannel(raw)).toBe(raw);
    },
  );
});
