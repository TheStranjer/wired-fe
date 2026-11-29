/**
 * Tests for interactive device verification by emoji (WFE-393): an incoming
 * request played through to done, an outgoing one likewise, and a mismatch
 * cancelling (cancelling otherwise is in verification.cancel.test.ts). The
 * machine, its requests and the wasm module are fakes whose state a test
 * moves by hand to play the other side.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type VerificationSession,
  accept,
  confirmMatch,
  onIncoming,
  reportMismatch,
  requestOwnDevice,
  sessionOf,
  startEmoji,
} from './verification';
import { ACCOUNT, type Desk, deliver, nextChange, startDesk } from './verificationFixtures';
import {
  EMOJI,
  OwnUserIdentity,
  fakeRequest,
  fakeSas,
  out,
  sasIn,
} from '../../test/verificationFakes';
import { fakeMachine } from '../../test/verificationMachine';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('../../crypto/load'), async () => {
  const { CRYPTO } = await import('../../test/verificationMachine');
  return { loadCrypto: vi.fn(async () => await Promise.resolve(CRYPTO as never)) };
});

/** The sessions the incoming listener heard of, and the way to hear the next one. */
async function listenIncoming(): Promise<VerificationSession> {
  return await new Promise((resolve) => {
    const off = onIncoming(ACCOUNT, (session) => {
      off();
      resolve(session);
    });
  });
}

/** The ids of the requests each send of the host was given, in order. */
function sentIds(desk: Desk<ReturnType<typeof fakeMachine>>): readonly (readonly unknown[])[] {
  return desk.host.send.mock.calls.map(([, requests]) => requests.map(({ id }) => id));
}

describe('verification', () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;
  /** What each step of a flow left the session in, as `step:phase`. */
  let steps: string[];

  /** Notes the phase {@link session} is in after {@link step}. */
  function note(step: string, session: VerificationSession | null): void {
    steps.push(`${step}:${session?.phase ?? 'none'}`);
  }

  beforeEach(() => {
    desk = startDesk(fakeMachine());
    steps = [];
  });

  afterEach(() => {
    desk.stop();
  });

  it('takes an incoming request through to done', async () => {
    const request = fakeRequest({ flowId: 'F1', user: '@bob:x', weStarted: false });
    desk.requests.push(request);
    const heard = listenIncoming();
    deliver('@bob:x', 'm.key.verification.request');
    const incoming = await heard;
    note('request', incoming);
    note('accept', await accept(incoming.id));

    const sas = fakeSas(false);
    request.state.phase = 3;
    request.state.sas = sas;
    const started = nextChange();
    deliver('@bob:x');
    note('start', await started);

    sas.state.presentable = true;
    const showing = nextChange();
    deliver('@bob:x', 'm.key.verification.key');
    const shown = await showing;
    note('key', shown);
    note('confirm', await confirmMatch(incoming.id));

    request.state.phase = 4;
    const done = nextChange();
    deliver('@bob:x', 'm.key.verification.done');
    note('done', await done);

    expect(incoming).toStrictEqual({
      id: 'acct|F1',
      otherUser: '@bob:x',
      direction: 'incoming',
      phase: 'requested',
    });
    expect(steps).toStrictEqual([
      'request:requested',
      'accept:ready',
      'start:started',
      'key:showingEmoji',
      'confirm:confirmed',
      'done:done',
    ]);
    expect(shown.emoji).toStrictEqual(EMOJI);
    expect(sentIds(desk)).toStrictEqual([['accept'], ['sas-accept'], ['sas-mac']]);
    expect(sessionOf(incoming.id)?.phase).toBe('done');
  });

  it('takes an outgoing request through to done', async () => {
    const request = fakeRequest({ flowId: 'F2', user: '@me:x', weStarted: true, phase: 0 });
    desk.requests.push(request);
    desk.identities.set('@me:x', new OwnUserIdentity([request, out('ask')]));
    const asked = await requestOwnDevice(ACCOUNT);
    note('ask', asked);

    request.state.phase = 2;
    const ready = nextChange();
    deliver('@me:x', 'm.key.verification.ready');
    note('ready', await ready);
    note('emoji', await startEmoji('acct|F2'));
    const accepted = sasIn(request).accept.mock.calls.length;

    sasIn(request).state.presentable = true;
    const showing = nextChange();
    deliver('@me:x', 'm.key.verification.key');
    const shown = await showing;
    note('key', shown);
    note('confirm', await confirmMatch('acct|F2'));

    request.state.phase = 4;
    const done = nextChange();
    deliver('@me:x', 'm.key.verification.done');
    note('done', await done);

    expect(asked).toStrictEqual({
      id: 'acct|F2',
      otherUser: '@me:x',
      direction: 'outgoing',
      phase: 'requested',
    });
    expect(steps).toStrictEqual([
      'ask:requested',
      'ready:ready',
      'emoji:started',
      'key:showingEmoji',
      'confirm:confirmed',
      'done:done',
    ]);
    expect(shown.emoji).toStrictEqual(EMOJI);
    expect(sentIds(desk)).toStrictEqual([['ask'], ['start'], ['sas-mac']]);
    expect(accepted).toBe(0);
  });

  it('cancels with a mismatch when the emoji differ', async () => {
    const request = fakeRequest({ flowId: 'F3', user: '@bob:x', weStarted: false, phase: 3 });
    const sas = fakeSas(true);
    sas.state.presentable = true;
    request.state.sas = sas;
    desk.requests.push(request);
    const heard = listenIncoming();
    deliver('@bob:x');
    const { id } = await heard;

    const session = await reportMismatch(id);

    expect(sas.cancelWithCode).toHaveBeenCalledExactlyOnceWith('m.mismatched_sas');
    expect(session).toMatchObject({ phase: 'cancelled', cancelReason: 'm.mismatched_sas' });
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, [out('cancel-m.mismatched_sas')]);
  });
});
