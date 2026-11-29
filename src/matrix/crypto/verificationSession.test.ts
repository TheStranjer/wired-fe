/**
 * Tests for reading a verification session off the library's request (WFE-393):
 * each phase number and the state of the SAS it turned into, the emoji only
 * while they matter, the other device, and where a cancel reason comes from.
 * The request is a fake whose state a test sets.
 */
import { describe, expect, it } from 'vitest';

import {
  type VerificationPhase,
  isTerminal,
  phaseOf,
  sasOf,
  snapshot,
} from './verificationSession';
import type { VerificationRequest } from '../../crypto/machine';
import { EMOJI, fakeRequest, fakeSas } from '../../test/verificationFakes';

/** The request of a fake, as the module sees it. */
function asRequest(fake: ReturnType<typeof fakeRequest>): VerificationRequest {
  return fake as unknown as VerificationRequest;
}

/** A request at {@link phase}. */
function requestAt(phase: number) {
  return fakeRequest({ flowId: 'F', user: '@bob:x', weStarted: false, phase });
}

const CONTEXT = { id: 'a|F', direction: 'incoming', reason: null } as const;

describe(phaseOf, () => {
  it.each([
    [0, 'requested'],
    [1, 'requested'],
    [2, 'ready'],
    [4, 'done'],
    [5, 'cancelled'],
  ] as const)('reads request phase %d as %s', (number, phase) => {
    expect(phaseOf(asRequest(requestAt(number)))).toBe(phase);
  });

  it('reads a transition without a SAS yet as started', () => {
    expect(phaseOf(asRequest(requestAt(3)))).toBe('started');
  });

  it('reads a transition into something that is not a SAS as started', () => {
    const request = requestAt(3);
    request.getVerification = () => ({ generateQr: true }) as never;

    expect(phaseOf(asRequest(request))).toBe('started');
    expect(sasOf(asRequest(request))).toBeUndefined();
  });

  it.each([
    ['started', (): ReturnType<typeof fakeSas> => fakeSas(true), 'started'],
    [
      'showing the emoji',
      () => {
        const sas = fakeSas(true);
        sas.state.presentable = true;
        return sas;
      },
      'showingEmoji',
    ],
    [
      'confirmed by us',
      () => {
        const sas = fakeSas(true);
        sas.state.presentable = true;
        sas.state.confirmed = true;
        return sas;
      },
      'confirmed',
    ],
    [
      'done',
      () => {
        const sas = fakeSas(true);
        sas.state.done = true;
        return sas;
      },
      'done',
    ],
    [
      'cancelled',
      () => {
        const sas = fakeSas(true);
        sas.state.cancelCode = 'm.user';
        return sas;
      },
      'cancelled',
    ],
  ] as const)('reads a SAS that is %s', (_name, make, phase: VerificationPhase) => {
    const request = requestAt(3);
    request.state.sas = make();

    expect(phaseOf(asRequest(request))).toBe(phase);
  });
});

describe(snapshot, () => {
  it('is the bare session of a request with nothing more to say', () => {
    expect(snapshot(asRequest(requestAt(1)), CONTEXT)).toStrictEqual({
      id: 'a|F',
      otherUser: '@bob:x',
      direction: 'incoming',
      phase: 'requested',
    });
  });

  it('names the other device once it is known', () => {
    const request = fakeRequest({ flowId: 'F', user: '@me:x', device: 'DEV', weStarted: true });

    expect(snapshot(asRequest(request), CONTEXT)).toMatchObject({ otherDevice: 'DEV' });
  });

  it('shows the emoji while they are on screen and after we confirmed, as plain objects', () => {
    const request = requestAt(3);
    const sas = fakeSas(true);
    sas.state.presentable = true;
    request.state.sas = sas;

    expect(snapshot(asRequest(request), CONTEXT).emoji).toStrictEqual(EMOJI);

    sas.state.confirmed = true;

    expect(snapshot(asRequest(request), CONTEXT).emoji).toStrictEqual(EMOJI);
  });

  it('shows no emoji before they can be shown or after the end', () => {
    const request = requestAt(3);
    const sas = fakeSas(true);
    request.state.sas = sas;

    expect(snapshot(asRequest(request), CONTEXT)).not.toHaveProperty('emoji');

    sas.state.presentable = true;
    sas.state.done = true;

    expect(snapshot(asRequest(request), CONTEXT)).not.toHaveProperty('emoji');
  });

  it('shows no emoji when the SAS has none to give', () => {
    const request = requestAt(3);
    const sas = fakeSas(true);
    sas.state.presentable = true;
    sas.emoji = () => undefined;
    request.state.sas = sas;

    expect(snapshot(asRequest(request), CONTEXT)).not.toHaveProperty('emoji');
  });

  it('takes the cancel reason from the request, from the SAS, or from what we decided', () => {
    const cancelled = requestAt(5);
    cancelled.state.cancelCode = 'm.accepted';

    expect(snapshot(asRequest(cancelled), CONTEXT).cancelReason).toBe('m.accepted');
    expect(snapshot(asRequest(cancelled), { ...CONTEXT, reason: 'm.timeout' }).cancelReason).toBe(
      'm.timeout',
    );

    const viaSas = requestAt(3);
    const sas = fakeSas(true);
    sas.state.cancelCode = 'm.mismatched_sas';
    viaSas.state.sas = sas;

    expect(snapshot(asRequest(viaSas), CONTEXT).cancelReason).toBe('m.mismatched_sas');
  });

  it('has no cancel reason for a cancelled request that gave none, or a request that is not cancelled', () => {
    expect(snapshot(asRequest(requestAt(5)), CONTEXT)).not.toHaveProperty('cancelReason');
    expect(
      snapshot(asRequest(requestAt(1)), { ...CONTEXT, reason: 'm.timeout' }),
    ).not.toHaveProperty('cancelReason');
  });
});

describe(isTerminal, () => {
  it.each([
    ['done', true],
    ['cancelled', true],
    ['requested', false],
    ['confirmed', false],
  ] as const)('is %s: %s', (phase, terminal) => {
    expect(isTerminal(phase)).toBe(terminal);
  });
});
