/**
 * What the form and `/scrobble` share around a post: a `local` draft's
 * refusal, the success line, and what a refused post says and drops.
 */
import { describe, expect, it, vi } from 'vitest';

import { listenCall, listenRefused, nowPlaying } from './scrobblePost';
import type { ApiError } from '../api/errors';
import { withoutFeature } from '../capabilities/capabilities';
import type { ProfileStorage } from '../capabilities/profileCache';
import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { err } from '../lib/result';
import { SCROBBLE_ORIGIN, scrobbleState, serveScrobble } from '../test/scrobble';

const SESSION = { origin: SCROBBLE_ORIGIN, token: 'token' };

/** What refusing {@link error} says, and what it asks of the state and the cache. */
function refused(error: ApiError, state = scrobbleState(WIRED_CAPABILITIES)) {
  const dispatch = vi.fn();
  const remove = vi.fn();
  const profiles: ProfileStorage = { get: () => undefined, set: () => true, remove };
  const message = listenRefused({ state, dispatch, profiles }, SCROBBLE_ORIGIN, error);
  return { message, dispatch, remove };
}

describe(listenCall, () => {
  it('words the refusal of a local listen without a request', async () => {
    const result = await listenCall({ title: 'Duvet', visibility: 'local' })(SESSION);

    expect(result).toStrictEqual(
      err({ kind: 'http', status: 422, message: "A listen can't be local-only." }),
    );
  });

  it('passes the server’s refusal on', async () => {
    serveScrobble({ error: 'Title is too long' }, 422);

    const result = await listenCall({ title: 'Duvet' })(SESSION);

    expect(result).toMatchObject({ ok: false, error: { status: 422 } });
  });
});

describe(nowPlaying, () => {
  it('names the artist when there is one', () => {
    expect(nowPlaying({ title: 'Duvet', artist: 'bôa' })).toBe('♪ Now playing: bôa — Duvet');
  });

  it.each([{ title: 'Duvet' }, { title: 'Duvet', artist: '' }])(
    'names the title alone for %j',
    (draft) => {
      expect(nowPlaying(draft)).toBe('♪ Now playing: Duvet');
    },
  );
});

describe(listenRefused, () => {
  it('says a 422 in the server’s own words and drops nothing', () => {
    const { message, dispatch, remove } = refused({
      kind: 'http',
      status: 422,
      message: 'Title is too long',
    });

    expect(message).toBe('Title is too long');
    expect(dispatch).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('describes any other refusal', () => {
    expect(refused({ kind: 'http', status: 500, message: 'Boom' }).message).toBe('HTTP 500: Boom');
  });

  it.each([404, 501])('drops the scrobbles flag and the cached profile on a %i', (status) => {
    const state = scrobbleState(WIRED_CAPABILITIES);
    const { dispatch, remove } = refused({ kind: 'http', status, message: 'Not found' }, state);

    expect(remove).toHaveBeenCalledExactlyOnceWith(SCROBBLE_ORIGIN);
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'profile',
      profile: {
        ...state.profiles.get(SCROBBLE_ORIGIN),
        capabilities: withoutFeature(WIRED_CAPABILITIES, 'scrobbles'),
      },
    });
  });

  it('only forgets the cache of an instance the state has no profile of', () => {
    const { dispatch, remove } = refused(
      { kind: 'http', status: 404, message: 'Not found' },
      scrobbleState(null),
    );

    expect(remove).toHaveBeenCalledExactlyOnceWith(SCROBBLE_ORIGIN);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
