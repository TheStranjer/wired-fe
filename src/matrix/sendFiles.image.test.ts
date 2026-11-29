/**
 * Tests for the `info` of a sent image (WFE-388): its pixel size, the
 * thumbnail of a big image uploaded and named by `thumbnail_url` with its
 * `thumbnail_info`, and the image sent without a thumbnail when that upload
 * fails or the browser cannot decode the image. The probe is faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { probeImage } from './imageProbe';
import { sendFiles } from './sendFiles';
import { isRecord } from '../lib/guards';
import { answerFiles, fileOf, uploaded } from '../test/matrixFiles';
import { TARGET, broken, sendDesk, sent } from '../test/matrixSend';
import { roomSync } from '../test/roomWindow';

vi.mock(import('./imageProbe'), () => ({ probeImage: vi.fn() }));

const FILES = [{ file: fileOf('big.png', 'image/png'), description: '' }];
const THUMB = { blob: new Blob([new Uint8Array(2)], { type: 'image/jpeg' }), w: 800, h: 400 };

/** The content the one send of a run carried. */
async function contentOf(answers: Parameters<typeof answerFiles>[0]): Promise<unknown> {
  const desk = sendDesk(roomSync({}));
  const calls = answerFiles(answers);
  await sendFiles(desk.context(), { ...TARGET, files: FILES });
  return calls.find((call) => call.kind === 'send')?.body;
}

/** The keys of the `info` of {@link content}. */
function keysOfInfo(content: unknown): string[] {
  return isRecord(content) && isRecord(content['info']) ? Object.keys(content['info']) : [];
}

describe('the info of a sent image', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('has its size in pixels', async () => {
    vi.mocked(probeImage).mockResolvedValue({ w: 640, h: 480, thumbnail: null });

    const content = await contentOf({ uploads: [uploaded('a')], sends: [sent()] });

    expect(content).toMatchObject({ info: { mimetype: 'image/png', size: 4, w: 640, h: 480 } });
  });

  it('has an uploaded thumbnail when the image is big', async () => {
    vi.mocked(probeImage).mockResolvedValue({ w: 1600, h: 800, thumbnail: THUMB });

    const content = await contentOf({
      uploads: [uploaded('full'), uploaded('thumb')],
      sends: [sent()],
    });

    expect(content).toStrictEqual({
      msgtype: 'm.image',
      body: 'big.png',
      url: 'mxc://wired.example/full',
      info: {
        mimetype: 'image/png',
        size: 4,
        w: 1600,
        h: 800,
        thumbnail_url: 'mxc://wired.example/thumb',
        thumbnail_info: { w: 800, h: 400, mimetype: 'image/jpeg', size: 2 },
      },
    });
  });

  it('goes without the thumbnail when its upload fails', async () => {
    vi.mocked(probeImage).mockResolvedValue({ w: 1600, h: 800, thumbnail: THUMB });

    const content = await contentOf({ uploads: [uploaded('full'), broken()], sends: [sent()] });

    expect(content).toMatchObject({ info: { w: 1600, h: 800 } });
    expect(keysOfInfo(content)).not.toContain('thumbnail_url');
  });

  it('has no size in pixels when the browser cannot decode it', async () => {
    vi.mocked(probeImage).mockResolvedValue(null);

    const content = await contentOf({ uploads: [uploaded('a')], sends: [sent()] });

    expect(content).toMatchObject({ info: { mimetype: 'image/png', size: 4 } });
    expect(keysOfInfo(content)).toStrictEqual(['mimetype', 'size']);
  });
});
