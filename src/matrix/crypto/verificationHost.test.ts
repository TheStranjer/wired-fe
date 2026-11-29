/**
 * Tests for the app's side of the verification module: requests go out through
 * the outgoing trigger together with the machine's queue, and the room message
 * that asks another user to verify is posted as the account (and answers its
 * event id), or answers null when it cannot be. The homeserver is served by MSW.
 */
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { triggerOutgoing } from './outgoingTrigger';
import { verificationHost } from './verificationHost';
import type { OutgoingRequest } from '../../crypto/machine';
import { matrixSetup } from '../../test/matrixSession';
import { ORIGIN } from '../../test/refreshHarness';
import { server } from '../../test/server';

vi.mock(import('./outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));

const ROOM = '!dm:wired.example';
const SEND = new RegExp(`^${ORIGIN}/_matrix/client/v3/rooms/.+/send/m\\.room\\.message/wired-.+$`);

describe(verificationHost, () => {
  beforeEach(() => {
    vi.mocked(triggerOutgoing).mockReset();
  });

  it('sends requests through the outgoing trigger of the account', async () => {
    const { deps, key } = matrixSetup();
    const requests = [{ id: 'r1' }] as unknown as OutgoingRequest[];

    await verificationHost(deps).send(key, requests);

    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(deps, key, requests);
  });

  it('posts the request content as a room message and answers its event id', async () => {
    const { deps, key } = matrixSetup();
    const bodies: unknown[] = [];
    server.use(
      http.put(SEND, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ event_id: '$ask' });
      }),
    );

    const id = await verificationHost(deps).sendRoomEvent(
      key,
      ROOM,
      '{"msgtype":"m.key.verification.request","to":"@bob:x"}',
    );

    expect(id).toBe('$ask');
    expect(bodies).toStrictEqual([{ msgtype: 'm.key.verification.request', to: '@bob:x' }]);
  });

  it('answers null when the homeserver refuses the message', async () => {
    const { deps, key } = matrixSetup();
    server.use(
      http.put(SEND, () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'no' }, { status: 403 }),
      ),
    );

    await expect(verificationHost(deps).sendRoomEvent(key, ROOM, '{}')).resolves.toBeNull();
  });

  it('answers null when the content is not a JSON object', async () => {
    const { deps, key } = matrixSetup();

    await expect(verificationHost(deps).sendRoomEvent(key, ROOM, 'nope')).resolves.toBeNull();
  });

  it('answers null for an account without a Matrix session', async () => {
    const { deps } = matrixSetup(false);

    await expect(verificationHost(deps).sendRoomEvent('other', ROOM, '{}')).resolves.toBeNull();
  });
});
