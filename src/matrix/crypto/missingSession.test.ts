/**
 * Tests for the report of sessions an encrypted event waits for (WFE-398): only
 * an event still unreadable for want of a key is reported, with its room and
 * session; a listener that throws does not stop the next one; stopping works.
 */
import { describe, expect, it, vi } from 'vitest';

import { encrypted } from './decryptFakes';
import { onMissingSession, reportMissing } from './missingSession';

const SCOPE = { accountKey: 'acct', roomId: '!room:x' };

describe(reportMissing, () => {
  it('tells the listeners the room and session of an event waiting for its key', () => {
    const heard = vi.fn();
    const stop = onMissingSession(heard);

    reportMissing(SCOPE, { ...encrypted('$a', 'S1'), utd: 'waiting_key' });

    stop();

    expect(heard).toHaveBeenCalledExactlyOnceWith(SCOPE, 'S1');
  });

  it.each(['before_join', 'untrusted_device', 'other'] as const)('says nothing for %s', (utd) => {
    const heard = vi.fn();
    const stop = onMissingSession(heard);

    reportMissing(SCOPE, { ...encrypted('$a'), utd });
    reportMissing(SCOPE, encrypted('$b'));

    stop();

    expect(heard).not.toHaveBeenCalled();
  });

  it('says nothing for an event without a session id', () => {
    const heard = vi.fn();
    const stop = onMissingSession(heard);

    reportMissing(SCOPE, { ...encrypted('$a'), content: {}, utd: 'waiting_key' });

    stop();

    expect(heard).not.toHaveBeenCalled();
  });

  it('goes on to the next listener when one throws, and stops listening when told', () => {
    const heard = vi.fn();
    const stopBroken = onMissingSession(() => {
      throw new Error('broken');
    });
    const stop = onMissingSession(heard);

    reportMissing(SCOPE, { ...encrypted('$a'), utd: 'waiting_key' });
    stop();
    stopBroken();
    reportMissing(SCOPE, { ...encrypted('$a'), utd: 'waiting_key' });

    expect(heard).toHaveBeenCalledExactlyOnceWith(SCOPE, 'S1');
  });
});
