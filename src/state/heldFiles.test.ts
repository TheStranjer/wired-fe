/**
 * Tests for the files held for a Matrix room (WFE-388): the line that holds a
 * file, which windows hold files, which ids the next post carries, and how
 * the draft takes the held files in place of their keys.
 */
import { describe, expect, it } from 'vitest';

import { uploadingMedia } from './composerMedia';
import { heldFile, holdsFiles, pendingFor, withHeldFiles } from './heldFiles';

const FILE = new File([new Uint8Array(2)], 'lain.png', { type: 'image/png' });
const HELD = heldFile('k1', FILE, 'a girl');
const UPLOADED = { ...uploadingMedia('k2', 'other.png'), status: 'ready', mediaId: 'm7' } as const;

describe(heldFile, () => {
  it('is a ready line with the file itself and no instance id', () => {
    expect(HELD).toStrictEqual({
      key: 'k1',
      name: 'lain.png',
      status: 'ready',
      mediaId: null,
      previewUrl: null,
      description: 'a girl',
      file: FILE,
      error: '',
    });
  });
});

describe(holdsFiles, () => {
  it('is true for a Matrix room only', () => {
    expect([holdsFiles('room'), holdsFiles('home'), holdsFiles('thread')]).toStrictEqual([
      true,
      false,
      false,
    ]);
  });
});

describe(pendingFor, () => {
  it('lists the keys of held files besides instance ids in a room', () => {
    expect(pendingFor([UPLOADED, HELD], 'room')).toStrictEqual(['m7', 'k1']);
  });

  it('lists only instance ids elsewhere', () => {
    expect(pendingFor([UPLOADED, HELD], 'home')).toStrictEqual(['m7']);
  });
});

describe(withHeldFiles, () => {
  it('is the same draft when no file is held', () => {
    const draft = { text: 'hi', mediaIds: ['m7'] };

    expect(withHeldFiles(draft, [UPLOADED])).toBe(draft);
  });

  it('moves the held files from the ids into files, with trimmed alt text', () => {
    const padded = { ...HELD, description: '  a girl ' };

    expect(withHeldFiles({ text: 'hi', mediaIds: ['k1'] }, [padded])).toStrictEqual({
      text: 'hi',
      files: [{ file: FILE, description: 'a girl' }],
    });
  });

  it('keeps the ids that are not held files', () => {
    expect(withHeldFiles({ text: '', mediaIds: ['m7', 'k1'] }, [UPLOADED, HELD])).toStrictEqual({
      text: '',
      mediaIds: ['m7'],
      files: [{ file: FILE, description: 'a girl' }],
    });
  });

  it('has no ids at all when the draft carried none', () => {
    expect(withHeldFiles({ text: '' }, [HELD])).toStrictEqual({
      text: '',
      files: [{ file: FILE, description: 'a girl' }],
    });
  });
});
