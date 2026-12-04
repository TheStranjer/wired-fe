/**
 * Tests for sending images into an encrypted Matrix room (WFE-395): the image
 * is encrypted like any file, and the thumbnail of a big one is encrypted too
 * and named `thumbnail_file` in the `info`, never `thumbnail_url`. The machine,
 * the image probe and `fetch` are fakes; the encryption itself is real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, type Seen, withMachine } from './encryptedFakes';
import { serve } from './encryptedUploadKit';
import { probeImage } from './imageProbe';
import { sendFiles } from './sendFiles';
import { readEncryptedFile } from '../crypto/attachmentFile';
import { decryptAttachment } from '../crypto/attachments';
import { isRecord } from '../lib/guards';
import { encryptedDesk } from '../test/matrixEncryptedRoom';
import { fileOf } from '../test/matrixFiles';
import { TARGET } from '../test/matrixSend';

vi.mock(import('../crypto/load'), () => ({
  loadCrypto: async () => await Promise.resolve(FAKE_LIB as never),
}));
vi.mock(import('./crypto/machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./crypto/tracking'), async (original) => ({
  ...(await original()),
  ensureFullMembers: vi.fn(),
  trackMembers: vi.fn(),
}));
vi.mock(import('./imageProbe'), () => ({ probeImage: vi.fn() }));

/** The content the first encrypted event of {@link seen} carried. */
function contentOf(seen: Seen): Record<string, unknown> {
  const parsed: unknown = JSON.parse(seen.encrypted[0]?.text ?? '{}');
  return isRecord(parsed) ? { ...parsed } : {};
}

/** The `info` of {@link content}, empty when it has none. */
function infoOf(content: Record<string, unknown>): Record<string, unknown> {
  const info = content['info'];
  return isRecord(info) ? { ...info } : {};
}

/** The bytes {@link bytes} decrypt to under the `file` object {@link file}, as numbers; null when it cannot be read. */
async function opened(bytes: Uint8Array | undefined, file: unknown): Promise<number[] | null> {
  const ref = readEncryptedFile(file);
  const result =
    ref === null || bytes === undefined
      ? null
      : await decryptAttachment(new Uint8Array(bytes), ref);
  return result?.ok === true ? Array.from(result.value) : null;
}

const THUMB = new Blob([new Uint8Array([5, 6])], { type: 'image/jpeg' });

/** Sends a big image whose thumbnail is {@link THUMB} to a fresh encrypted room. */
async function sendBig(): Promise<ReturnType<typeof serve> & { content: Record<string, unknown> }> {
  const { desk, seen } = withMachine(encryptedDesk());
  const taken = serve();
  vi.mocked(probeImage).mockResolvedValue({
    w: 1600,
    h: 800,
    thumbnail: { blob: THUMB, w: 800, h: 400 },
  });

  await sendFiles(desk.context(), {
    ...TARGET,
    files: [{ file: fileOf('big.png', 'image/png'), description: '' }],
  });

  return { ...taken, content: contentOf(seen) };
}

describe('sending images to an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(machineStateFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
    vi.mocked(probeImage).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('encrypts an image like a file, with its size in the info', async () => {
    const { desk, seen } = withMachine(encryptedDesk());
    const taken = serve();
    vi.mocked(probeImage).mockResolvedValue({ w: 64, h: 32, thumbnail: null });

    await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('cat.png', 'image/png'), description: 'a cat' }],
    });

    const content = contentOf(seen);

    expect(content).toMatchObject({
      msgtype: 'm.image',
      body: 'a cat',
      filename: 'cat.png',
      info: { mimetype: 'image/png', size: 4, w: 64, h: 32 },
      file: { url: 'mxc://wired.example/up1' },
    });
    expect(content).not.toHaveProperty('url');
    await expect(opened(taken.uploads[0]?.bytes, content['file'])).resolves.toStrictEqual([
      0, 0, 0, 0,
    ]);
  });

  it('uploads the image and its thumbnail as ciphertext', async () => {
    const { uploads, content } = await sendBig();

    expect(uploads.map((upload) => upload.type)).toStrictEqual([
      'application/octet-stream',
      'application/octet-stream',
    ]);
    expect(content).toMatchObject({ file: { url: 'mxc://wired.example/up1' } });
  });

  it('names the encrypted thumbnail thumbnail_file, with its info', async () => {
    const { uploads, content } = await sendBig();
    const info = infoOf(content);

    expect(info).toMatchObject({
      w: 1600,
      h: 800,
      thumbnail_file: { url: 'mxc://wired.example/up2', v: 'v2' },
      thumbnail_info: { w: 800, h: 400, mimetype: 'image/jpeg', size: 2 },
    });
    expect(info).not.toHaveProperty('thumbnail_url');
    await expect(opened(uploads[1]?.bytes, info['thumbnail_file'])).resolves.toStrictEqual([5, 6]);
  });
});
