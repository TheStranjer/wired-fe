/**
 * Tests for draining the Olm machine's requests (WFE-369): at most four go at
 * once, a call during a run schedules one follow-up instead of overlapping, and
 * a failed request is left unmarked and reported once per kind. The machine and
 * the sending of one request (./outgoingSenders) are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type OutgoingFailure, processOutgoing, sendRequests } from './outgoing';
import { sendRequest } from './outgoingSenders';
import type { OutgoingRequest } from '../../crypto/machine';
import { ANSWER, BODY, SESSION, gate, machineOf } from '../../test/outgoingFakes';

vi.mock(import('./outgoingSenders'), () => ({ sendRequest: vi.fn() }));

const NETWORK = { ok: false, error: { kind: 'network', message: 'down' } } as const;
const HTTP = { ok: false, error: { kind: 'http', status: 500, message: 'oops' } } as const;
/** What each request type answers in the failure test; the others succeed. */
const FAILING = new Map<number, typeof NETWORK | typeof HTTP>([
  [0, NETWORK],
  [1, HTTP],
]);

describe(processOutgoing, () => {
  const report = vi.fn<(failure: OutgoingFailure) => void>();

  beforeEach(() => {
    report.mockReset();
    vi.mocked(sendRequest).mockReset();
    vi.mocked(sendRequest).mockResolvedValue(ANSWER);
  });

  it('sends nothing when nothing is queued', async () => {
    const { machine, marked } = machineOf();

    await processOutgoing(machine, SESSION, report);

    expect(sendRequest).not.toHaveBeenCalled();
    expect(marked).not.toHaveBeenCalled();
  });

  it('keeps at most four requests in flight', async () => {
    const { machine, marked } = machineOf(
      Array.from({ length: 6 }, (_, index) => ({ id: `r${String(index)}`, type: 0, body: BODY })),
    );
    const held = gate();
    vi.mocked(sendRequest).mockImplementation(async () => {
      await held.enter();
      return ANSWER;
    });

    const run = processOutgoing(machine, SESSION, report);
    await held.held(4);
    held.release();
    await held.held(2);
    held.release();
    await run;

    expect(held.peak()).toBe(4);
    expect(marked).toHaveBeenCalledTimes(6);
  });

  it('runs once more instead of overlapping when called during a run', async () => {
    const { machine, outgoing, marked } = machineOf(
      [{ id: 'a', type: 0, body: BODY }],
      [{ id: 'b', type: 1, body: BODY }],
    );
    const held = gate();
    vi.mocked(sendRequest).mockImplementationOnce(async () => {
      await held.enter();
      return ANSWER;
    });

    const first = processOutgoing(machine, SESSION, report);
    await held.held(1);
    const second = processOutgoing(machine, SESSION, report);
    const third = processOutgoing(machine, SESSION, report);

    expect(outgoing).toHaveBeenCalledTimes(1);

    held.release();
    await Promise.all([first, second, third]);

    expect(outgoing).toHaveBeenCalledTimes(2);
    expect(marked.mock.calls.map(([id]) => id)).toStrictEqual(['a', 'b']);
  });

  it('starts a new run once the last one is over', async () => {
    const { machine, outgoing } = machineOf();

    await processOutgoing(machine, SESSION, report);
    await processOutgoing(machine, SESSION, report);

    expect(outgoing).toHaveBeenCalledTimes(2);
  });

  it('leaves a failed request unmarked and reports each kind of failure once', async () => {
    const { machine, marked } = machineOf([
      { id: 'a', type: 0, body: BODY },
      { id: 'b', type: 0, body: BODY },
      { id: 'c', type: 1, body: BODY },
      { id: 'd', type: 2, body: BODY },
    ]);
    vi.mocked(sendRequest).mockImplementation(async (_session, request) => {
      await Promise.resolve();
      return FAILING.get(request.type) ?? ANSWER;
    });

    await processOutgoing(machine, SESSION, report);

    expect(marked.mock.calls.map(([id]) => id)).toStrictEqual(['d']);
    expect(report.mock.calls.map(([failure]) => failure)).toStrictEqual([
      NETWORK.error,
      HTTP.error,
    ]);
  });

  it('reports a kind of failure once for the life of the machine', async () => {
    const { machine } = machineOf(
      [{ id: 'a', type: 0, body: BODY }],
      [{ id: 'a', type: 0, body: BODY }],
    );
    vi.mocked(sendRequest).mockResolvedValue({ ok: false, error: { kind: 'aborted' } });

    await processOutgoing(machine, SESSION, report);
    await processOutgoing(machine, SESSION, report);

    expect(report).toHaveBeenCalledExactlyOnceWith({ kind: 'aborted' });
  });

  it('reports a request without an id, and does not mark it', async () => {
    const { machine, marked } = machineOf([{ id: undefined, type: 4, body: BODY }]);

    await processOutgoing(machine, SESSION, report);

    expect(marked).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledExactlyOnceWith({
      kind: 'unsupported',
      message: 'request without id, type 4',
    });
  });

  it('reports a machine that will not take the answer', async () => {
    const { machine, marked } = machineOf([{ id: 'a', type: 0, body: BODY }]);
    marked.mockRejectedValue(new Error('refused'));

    await processOutgoing(machine, SESSION, report);

    expect(report).toHaveBeenCalledExactlyOnceWith({ kind: 'machine', message: 'Error: refused' });
  });

  it('reports a machine that will not say what is queued, and still resolves', async () => {
    const { machine, outgoing } = machineOf();
    outgoing.mockRejectedValue(new Error('closed'));

    await processOutgoing(machine, SESSION, report);

    expect(report).toHaveBeenCalledExactlyOnceWith({ kind: 'machine', message: 'Error: closed' });
  });
});

describe(sendRequests, () => {
  const report = vi.fn<(failure: OutgoingFailure) => void>();

  beforeEach(() => {
    report.mockReset();
    vi.mocked(sendRequest).mockReset();
    vi.mocked(sendRequest).mockResolvedValue(ANSWER);
  });

  it('sends the requests it is given and marks each, without asking for the queue', async () => {
    const { machine, outgoing, marked } = machineOf();
    const requests = [
      { id: 'a', type: 3, body: BODY },
      { id: 'b', type: 5, body: BODY },
    ] as unknown as OutgoingRequest[];

    await sendRequests({ machine, session: SESSION }, requests, report);

    expect(marked.mock.calls.map(([id]) => id)).toStrictEqual(['a', 'b']);
    expect(outgoing).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
  });

  it('does nothing for no requests', async () => {
    const { machine, marked } = machineOf();

    await sendRequests({ machine, session: SESSION }, [], report);

    expect(sendRequest).not.toHaveBeenCalled();
    expect(marked).not.toHaveBeenCalled();
  });

  it('reports a failure once per kind, like a run does', async () => {
    const { machine, marked } = machineOf();
    vi.mocked(sendRequest).mockResolvedValue(NETWORK);
    const requests = [{ id: 'a', type: 3, body: BODY }] as unknown as OutgoingRequest[];

    await sendRequests({ machine, session: SESSION }, requests, report);
    await sendRequests({ machine, session: SESSION }, requests, report);

    expect(marked).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledExactlyOnceWith(NETWORK.error);
  });
});
