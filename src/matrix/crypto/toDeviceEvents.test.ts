/**
 * Tests for the to-device subscriber API: a listener gets every non-empty batch
 * with its account, can unsubscribe, and one that throws neither stops the
 * others nor the publisher.
 */
import { describe, expect, it, vi } from 'vitest';

import { onToDeviceEvents, publishToDeviceEvents } from './toDeviceEvents';
import type { ToDeviceEvents } from './toDeviceEvents';

const EVENTS = [{ type: 'm.key.verification.request' }] as unknown as ToDeviceEvents;

describe(onToDeviceEvents, () => {
  it('hands a listener the events of a batch with their account', () => {
    const listener = vi.fn();
    const off = onToDeviceEvents(listener);

    publishToDeviceEvents('acct', EVENTS);
    off();

    expect(listener).toHaveBeenCalledExactlyOnceWith({ accountKey: 'acct', events: EVENTS });
  });

  it('stops calling a listener that unsubscribed', () => {
    const listener = vi.fn();
    onToDeviceEvents(listener)();

    publishToDeviceEvents('acct', EVENTS);

    expect(listener).not.toHaveBeenCalled();
  });

  it('does not call a listener for an empty batch', () => {
    const listener = vi.fn();
    const off = onToDeviceEvents(listener);

    publishToDeviceEvents('acct', []);
    off();

    expect(listener).not.toHaveBeenCalled();
  });

  it('skips a listener that throws and still calls the others', () => {
    const after = vi.fn();
    const offBroken = onToDeviceEvents(() => {
      throw new Error('boom');
    });
    const offAfter = onToDeviceEvents(after);

    publishToDeviceEvents('acct', EVENTS);
    offBroken();
    offAfter();

    expect(after).toHaveBeenCalledExactlyOnceWith({ accountKey: 'acct', events: EVENTS });
  });
});
