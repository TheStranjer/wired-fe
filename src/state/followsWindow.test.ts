/** Tests for the transition that opens a follow list: its ref, title and window id. */
import { describe, expect, it } from 'vitest';

import { followsWindowOpen } from './followsWindow';
import { windowId } from '../windows/model';

const SUBJECT = { id: '9', handle: 'alice@m.example' };

describe(followsWindowOpen, () => {
  it.each(['followers', 'following'] as const)('opens the %s of the account', (which) => {
    const action = followsWindowOpen(SUBJECT, 'key', which);

    expect(action).toStrictEqual({
      type: 'open',
      ref: { kind: 'follows', accountKey: 'key', target: '9', which },
      title: `${which} · @alice@m.example`,
    });
    expect(windowId(action.ref)).toBe(`follows:key:9:${which}`);
  });
});
