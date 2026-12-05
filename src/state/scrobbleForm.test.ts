/**
 * The scrobble forms in the app state: edits land only on scrobble windows, a
 * closed window's form is dropped, and a listen is never `local`.
 */
import { describe, expect, it } from 'vitest';

import { appReducer } from './reducer';
import { scrobbleAudience, scrobbleForm } from './scrobbleForm';
import { scrobblingAccount } from './scrobbleWindow';
import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { LISTENER, SCROBBLE_WINDOW, scrobbleState } from '../test/scrobble';
import { STATUS_WINDOW_ID, activeWindow, initialWindowsState } from '../windows/model';

const BASE = scrobbleState(WIRED_CAPABILITIES);

describe('the scrobble forms', () => {
  it('start empty and keep what is typed', () => {
    expect(scrobbleForm(BASE, SCROBBLE_WINDOW)).toStrictEqual({
      link: '',
      title: '',
      artist: '',
      album: '',
      length: '',
      sending: false,
      error: null,
    });

    const typed = appReducer(BASE, {
      type: 'scrobbleEdit',
      windowId: SCROBBLE_WINDOW,
      patch: { title: 'Duvet' },
    });

    expect(scrobbleForm(typed, SCROBBLE_WINDOW).title).toBe('Duvet');
  });

  it('ignore an edit of a window that is no scrobble window', () => {
    const edited = appReducer(BASE, {
      type: 'scrobbleEdit',
      windowId: STATUS_WINDOW_ID,
      patch: { title: 'Duvet' },
    });

    expect(edited).toBe(BASE);
  });

  it('forget the form of a closed window', () => {
    const typed = appReducer(BASE, {
      type: 'scrobbleEdit',
      windowId: SCROBBLE_WINDOW,
      patch: { title: 'Duvet' },
    });
    const closed = appReducer(typed, {
      type: 'windows',
      action: { type: 'close', id: SCROBBLE_WINDOW },
    });

    expect(closed.scrobbles.size).toBe(0);
  });

  it.each([
    ['local', 'public'],
    ['public', 'public'],
    ['unlisted', 'unlisted'],
    ['private', 'private'],
    ['direct', 'direct'],
  ] as const)('give a %s default the audience %s', (chosen, audience) => {
    expect(scrobbleAudience(chosen)).toBe(audience);
  });

  it('post as the window’s account, and as nobody while signed out', () => {
    expect(scrobblingAccount(BASE, activeWindow(BASE.windows))).toStrictEqual(LISTENER);
    expect(
      scrobblingAccount({ ...BASE, accounts: [] }, activeWindow(initialWindowsState())),
    ).toBeNull();
  });
});
