/** Tests for opening a listens window (decision 23). */
import { describe, expect, it } from 'vitest';

import { listensHandle, listensWindowOpen } from './listensWindow';

describe(listensWindowOpen, () => {
  it('targets the account, read through the viewer, titled ♪ @handle', () => {
    const open = listensWindowOpen({ id: '9', handle: 'alice@host.example' }, 'viewer');

    expect(open).toStrictEqual({
      type: 'open',
      ref: { kind: 'listens', accountKey: 'viewer', target: '9' },
      title: '♪ @alice@host.example',
    });
    expect(listensHandle(open.title)).toBe('alice@host.example');
  });
});
