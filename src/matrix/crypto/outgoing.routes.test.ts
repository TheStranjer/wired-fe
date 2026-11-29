/**
 * Tests for where each request of the Olm machine goes (WFE-369): every
 * request type reaches its own endpoint wrapper with the body unchanged, and is
 * marked as sent with the raw answer. A type nobody knows is reported and left
 * unmarked. The machine and the wrappers are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { processOutgoing } from './outgoing';
import { uploadSignatures } from '../../api/matrix/crossSigning';
import { putBackedUpKeys } from '../../api/matrix/keyBackup';
import { claimKeys, queryKeys, uploadKeys } from '../../api/matrix/keys';
import { sendEventRaw } from '../../api/matrix/send';
import { sendToDevice } from '../../api/matrix/toDevice';
import { ANSWER, BODY, SESSION, machineOf } from '../../test/outgoingFakes';

vi.mock(import('../../api/matrix/keys'), () => ({
  uploadKeys: vi.fn(),
  queryKeys: vi.fn(),
  claimKeys: vi.fn(),
  getKeyChanges: vi.fn(),
}));
vi.mock(import('../../api/matrix/toDevice'), () => ({ sendToDevice: vi.fn() }));
vi.mock(import('../../api/matrix/crossSigning'), () => ({
  uploadSignatures: vi.fn(),
  uploadDeviceSigning: vi.fn(),
}));
vi.mock(import('../../api/matrix/send'), () => ({
  sendEventRaw: vi.fn(),
  sendEvent: vi.fn(),
  redactEvent: vi.fn(),
}));
vi.mock(import('../../api/matrix/keyBackup'), async (original) => ({
  ...(await original()),
  putBackedUpKeys: vi.fn(),
}));

const ROOM_MESSAGE = {
  id: 'r',
  type: 5,
  body: BODY,
  room_id: '!r:x',
  event_type: 'm.room.encrypted',
  txn_id: 't2',
};

describe('the endpoint of each request', () => {
  const report = vi.fn();

  beforeEach(() => {
    report.mockReset();
    for (const wrapper of [
      uploadKeys,
      queryKeys,
      claimKeys,
      sendToDevice,
      uploadSignatures,
      sendEventRaw,
      putBackedUpKeys,
    ]) {
      vi.mocked(wrapper).mockReset();
      vi.mocked(wrapper).mockResolvedValue(ANSWER);
    }
  });

  it.each([
    {
      name: 'a keys upload',
      request: { id: 'r', type: 0, body: BODY },
      wrapper: uploadKeys,
      args: [BODY],
    },
    {
      name: 'a keys query',
      request: { id: 'r', type: 1, body: BODY },
      wrapper: queryKeys,
      args: [BODY],
    },
    {
      name: 'a keys claim',
      request: { id: 'r', type: 2, body: BODY },
      wrapper: claimKeys,
      args: [BODY],
    },
    {
      name: 'a to-device message',
      request: { id: 'r', type: 3, body: BODY, event_type: 'm.room.encrypted', txn_id: 't1' },
      wrapper: sendToDevice,
      args: [{ eventType: 'm.room.encrypted', txnId: 't1', body: BODY }],
    },
    {
      name: 'a signature upload',
      request: { id: 'r', type: 4, body: BODY },
      wrapper: uploadSignatures,
      args: [BODY],
    },
    {
      name: 'a room message',
      request: ROOM_MESSAGE,
      wrapper: sendEventRaw,
      args: [{ roomId: '!r:x', type: 'm.room.encrypted', txnId: 't2', body: BODY }],
    },
    {
      name: 'a keys backup',
      request: { id: 'r', type: 6, body: BODY, version: '7' },
      wrapper: putBackedUpKeys,
      args: [{ version: '7', body: BODY }],
    },
  ] as const)(
    'sends $name and marks it with the raw answer',
    async ({ request, wrapper, args }) => {
      const { machine, marked } = machineOf([request]);

      await processOutgoing(machine, SESSION, report);

      expect(vi.mocked(wrapper).mock.calls).toStrictEqual([[SESSION, ...args]]);
      expect(marked).toHaveBeenCalledExactlyOnceWith('r', request.type, ANSWER.value.body);
      expect(report).not.toHaveBeenCalled();
    },
  );

  it('reports a request of a type it does not know, and does not mark it', async () => {
    const { machine, marked } = machineOf([{ id: 'a', type: 99, body: BODY }]);

    await processOutgoing(machine, SESSION, report);

    expect(marked).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledExactlyOnceWith({
      kind: 'unsupported',
      message: 'request type 99',
    });
  });
});
