/**
 * Tests for the device lists of the recipients being fetched before a room key
 * is shared (WFE-424): the order track, key query, claim, share, encrypt; a run
 * of outgoing requests that is already going; and a key query that fails. The
 * machine, the library and `fetch` are fakes that write into one log.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { processOutgoing } from './outgoing';
import { encryptForRoom } from './roomEncrypt';
import { ensureFullMembers } from './tracking';
import type { AppAction } from '../../state/reducer';
import { BOB, EVE, LAIN, encryptedDesk } from '../../test/matrixEncryptedRoom';
import { SESSION } from '../../test/outgoingFakes';
import { statusLines } from '../../test/refreshHarness';
import { ACCOUNT, ROOM_ID } from '../../test/roomWindow';
import { type Behaviour, FAKE_LIB, type Log, fakeMachine, logFetch } from '../encryptedFakes';

vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: async () => await Promise.resolve(FAKE_LIB as never),
}));
vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./tracking'), async (original) => ({
  ...(await original()),
  ensureFullMembers: vi.fn(),
}));

const EVERYONE = [LAIN, BOB, EVE];

/** A fake machine that does not know bob's devices yet, in a room with bob, and what happens. */
function setup(behaviour: Behaviour = {}, failing = '') {
  const log: Log = [];
  const { machine, seen } = fakeMachine(log, { unqueried: [BOB], ...behaviour });
  vi.mocked(machineFor).mockResolvedValue(machine);
  logFetch(log, failing);
  const desk = encryptedDesk();
  const actions: AppAction[] = [];
  const dispatch = (action: AppAction): void => {
    actions.push(action);
    desk.dispatch(action);
  };
  const deps = { refresher: null, dispatch, getState: desk.state };
  const encrypt = async () =>
    await encryptForRoom(deps, {
      accountKey: ACCOUNT.key,
      roomId: ROOM_ID,
      content: { body: 'x' },
    });
  return { machine, seen, log, actions, encrypt };
}

describe('the device lists of an encrypted send', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("fetches the recipients' devices before it claims keys and shares the room key", async () => {
    const { seen, log, encrypt } = setup();

    const result = await encrypt();

    expect(result).toMatchObject({ ok: true });
    expect(log).toStrictEqual([
      'track',
      'POST keys/query',
      'mark query-1',
      'claim',
      'POST keys/claim',
      'mark claim-1',
      'share',
      'PUT sendToDevice',
      'mark to-1',
      'encrypt',
    ]);
    expect(seen.tracked).toStrictEqual([EVERYONE]);
    expect(seen.known).toStrictEqual([EVERYONE, EVERYONE]);
  });

  it('waits for a run already going, and for the one that follows it', async () => {
    vi.useFakeTimers();
    let open = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const { machine, seen, log, encrypt } = setup({
      holdFirstRun: async () => {
        await gate;
      },
    });

    const running = processOutgoing(machine, SESSION, vi.fn());
    const sending = encrypt();
    await vi.advanceTimersByTimeAsync(0);

    expect(log).toStrictEqual(['track']);

    open();
    await Promise.all([running, sending]);

    expect(log.slice(0, 4)).toStrictEqual(['track', 'POST keys/query', 'mark query-1', 'claim']);
    expect(seen.known[0]).toStrictEqual(EVERYONE);
  });

  it('encrypts for the known devices when the key query fails, and says so once', async () => {
    const { seen, log, actions, encrypt } = setup({}, 'POST keys/query');

    const first = await encrypt();
    const second = await encrypt();

    expect([first.ok, second.ok]).toStrictEqual([true, true]);
    // Asked again by the second send, and never marked as sent.
    expect(log.filter((entry) => entry.includes('query'))).toStrictEqual([
      'POST keys/query',
      'POST keys/query',
    ]);
    expect(seen.known[0]).toStrictEqual([LAIN, EVE]);
    expect(log.at(-1)).toBe('encrypt');
    expect(statusLines(actions)).toStrictEqual([expect.stringContaining('could not be sent')]);
  });
});
