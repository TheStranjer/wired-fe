/**
 * The guess type has no behaviour; this pins that the cleaning rules produce
 * what its fields take.
 */
import { describe, expect, it } from 'vitest';

import type { TrackGuess } from './trackGuess';
import { parseLength } from './trackLength';
import { cleanChannel, cleanTitle } from './trackTitle';

describe('track guess', () => {
  it('holds cleaned service data', () => {
    const guess: TrackGuess = {
      title: cleanTitle('One More Time (Official Video)'),
      artist: cleanChannel('Daft Punk - Topic'),
      album: null,
      lengthMs: parseLength('5:20'),
      externalLink: 'https://youtu.be/example',
      artistGuessed: true,
      source: 'youtube',
    };

    expect(guess).toMatchObject({ title: 'One More Time', artist: 'Daft Punk', lengthMs: 320_000 });
  });
});
