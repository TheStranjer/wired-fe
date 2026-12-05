/**
 * Tests that `/vsplit profile … <tab>` of a window already open shows it and
 * still gives it the tab asked for.
 */
import { describe, expect, it } from 'vitest';

import { command as vsplit } from './defs/vsplit';
import { OK } from './outcome';
import { LAIN, desk, stub } from '../test/splitDesk';
import { type WindowRef, windowId } from '../windows/model';

const REF: WindowRef = { kind: 'profile', accountKey: LAIN.key, target: '7' };

describe('/vsplit of an open profile with a tab', () => {
  it('sets the tab on that window', async () => {
    const whois = stub('whois', OK, (args, dispatchWindows) => {
      const open = { type: 'open', ref: REF, title: '@x' } as const;
      dispatchWindows(args === 'media' ? { ...open, tab: 'media' } : open);
    });
    const session = desk([LAIN], [whois]);
    await session.run(vsplit, 'profile');

    await expect(session.run(vsplit, 'profile media')).resolves.toStrictEqual(OK);

    const win = session.state().windows.windows.find((each) => each.id === windowId(REF));

    expect(win?.tab).toBe('media');
  });
});
