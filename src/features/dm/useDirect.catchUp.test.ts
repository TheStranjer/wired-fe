/**
 * Tests for catching a DM window up (decision 21): the conversation is found
 * again, what is new in it is delivered and it is marked read; a refusal
 * prints, and an aborted job reports nothing.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { catchUpDirect, type DirectJob } from './useDirect';
import { DM_SESSION, DM_TARGET, DM_WINDOW, ORIGIN, serveDirect } from '../../test/dmWindow';
import { server } from '../../test/server';

/** A job over the DM session, with its dispatch recorded. */
function job(controller = new AbortController()) {
  const dispatch = vi.fn<DirectJob['dispatch']>();
  const direct: DirectJob = {
    withToken: async (call) => await call(DM_SESSION),
    target: DM_TARGET,
    windowId: DM_WINDOW,
    signal: controller.signal,
    dispatch,
  };
  return { direct, dispatch };
}

describe(catchUpDirect, () => {
  it('delivers the conversation, newest first, and marks it read', async () => {
    const marked = serveDirect();
    const { direct, dispatch } = job();

    await catchUpDirect(direct);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'statuses', windowId: DM_WINDOW, where: 'newer' }),
    );
    expect(marked).toStrictEqual(['c1']);
  });

  it('leaves the conversation unread for a window nobody is looking at', async () => {
    const marked = serveDirect();
    const { direct, dispatch } = job();

    await catchUpDirect({ ...direct, unseen: true });

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(marked).toStrictEqual([]);
  });

  it('delivers nothing when there is no conversation', async () => {
    serveDirect({ pages: [[]] });
    const { direct, dispatch } = job();

    await catchUpDirect(direct);

    expect(dispatch).not.toHaveBeenCalled();
  });

  it.each([{ listFail: true }, { contextFail: true }])(
    'prints one line for a refusal (%o)',
    async (serve) => {
      serveDirect(serve);
      const { direct, dispatch } = job();

      await catchUpDirect(direct);

      expect(dispatch).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ type: 'print', level: 'error' }),
      );
    },
  );

  it('reports nothing when aborted before the conversation is found', async () => {
    serveDirect();
    const controller = new AbortController();
    controller.abort();
    const { direct, dispatch } = job(controller);

    await catchUpDirect(direct);

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('reports nothing when aborted while the context is out', async () => {
    const marked = serveDirect();
    const controller = new AbortController();
    server.use(
      http.get(`${ORIGIN}/api/v1/statuses/7/context`, () => {
        controller.abort();
        return HttpResponse.json({ ancestors: [], descendants: [] });
      }),
    );
    const { direct, dispatch } = job(controller);

    await catchUpDirect(direct);

    expect(dispatch).not.toHaveBeenCalled();
    expect(marked).toStrictEqual([]);
  });
});
