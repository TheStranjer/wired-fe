/**
 * Tests for sending files into an encrypted Matrix room (WFE-395): the file is
 * encrypted and uploaded as `application/octet-stream`, the event carries
 * `file` in place of `url`, and goes out as `m.room.encrypted`. The machine and
 * `fetch` are fakes; the encryption itself is real. Images and thumbnails are
 * in sendFiles.encrypted.image.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, type Seen, withMachine } from './encryptedFakes';
import { serve } from './encryptedUploadKit';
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

/** The content the first encrypted event of {@link seen} carried. */
function contentOf(seen: Seen): Record<string, unknown> {
  const parsed: unknown = JSON.parse(seen.encrypted[0]?.text ?? '{}');
  return isRecord(parsed) ? { ...parsed } : {};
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

const NOTES = new File([new Uint8Array([7, 8, 9])], 'notes.txt', { type: 'text/plain' });

describe('sending files to an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(machineStateFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uploads the ciphertext of a file as application/octet-stream', async () => {
    const { desk } = withMachine(encryptedDesk());
    const taken = serve();

    const result = await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: NOTES, description: '' }],
    });

    expect(result).toBeNull();
    expect(taken.uploads).toHaveLength(1);
    expect(taken.uploads[0]).toMatchObject({
      type: 'application/octet-stream',
      query: '?filename=encrypted',
    });
    expect(Array.from(taken.uploads[0]?.bytes ?? [])).not.toStrictEqual([7, 8, 9]);
  });

  it('puts file, not url, in the content of the encrypted event', async () => {
    const { desk, seen } = withMachine(encryptedDesk());
    const taken = serve();

    await sendFiles(desk.context(), { ...TARGET, files: [{ file: NOTES, description: '' }] });

    const content = contentOf(seen);

    expect(seen.encrypted[0]?.type).toBe('m.room.message');
    expect(content).toMatchObject({
      msgtype: 'm.file',
      body: 'notes.txt',
      info: { mimetype: 'text/plain', size: 3 },
      file: { url: 'mxc://wired.example/up1', v: 'v2' },
    });
    expect(content).not.toHaveProperty('url');
    await expect(opened(taken.uploads[0]?.bytes, content['file'])).resolves.toStrictEqual([
      7, 8, 9,
    ]);
  });

  it('sends only m.room.encrypted: nothing goes in plaintext', async () => {
    const { desk } = withMachine(encryptedDesk());
    const taken = serve();

    await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('a.bin', ''), description: '' }],
    });

    expect(taken.sends).toHaveLength(1);
    expect(taken.sends[0]).toContain('/send/m.room.encrypted/');
  });

  it('marks the echo failed when the upload is refused, and encrypts nothing', async () => {
    const { desk, seen } = withMachine(encryptedDesk());
    serve(true);

    const result = await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('a.bin', ''), description: '' }],
    });

    expect(result).toBeNull();
    expect(seen.encrypted).toStrictEqual([]);
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });
});
