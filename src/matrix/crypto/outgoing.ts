/**
 * Sends what an account's Olm machine asks to be sent (WFE-369, decision 20).
 * The machine queues requests (key uploads, queries and claims, to-device
 * messages, signature uploads, room messages, key backups); {@link processOutgoing}
 * drains them to the homeserver, up to {@link CONCURRENCY} at a time, and tells
 * the machine each answer with `markRequestAsSent`. Only one run goes at a time
 * per machine; a call during a run asks for exactly one more run after it, which
 * picks up whatever the first one's answers queued. A request that fails is left
 * unmarked, so the machine offers it again next run; each kind of failure is
 * reported once for as long as the machine lives.
 */
import { type Sent, sendRequest } from './outgoingSenders';
import type { ApiError } from '../../api/errors';
import type { MatrixSession } from '../../api/matrix/request';
import type { OlmMachine, OutgoingRequest } from '../../crypto/machine';

/** How many requests are in flight at once. */
const CONCURRENCY = 4;

/** Why a request or a run did not get through: an API error, or a fault of the machine itself. */
export type OutgoingFailure =
  | ApiError
  | { readonly kind: 'machine'; readonly message: string }
  | { readonly kind: 'unsupported'; readonly message: string };

/** Hears a failure; called once per kind of failure per machine. */
type OutgoingReport = (failure: OutgoingFailure) => void;

/** The state of one machine's runs. */
type Runs = {
  /** Settles when the runs in progress, follow-up included, are over; null between runs. */
  current: Promise<void> | null;
  /** True when a call came in during a run. */
  again: boolean;
  /** The failure kinds already reported. */
  readonly reported: Set<string>;
};

/** The runs of every machine; a machine that is dropped takes its state with it. */
const RUNS = new WeakMap<OlmMachine, Runs>();

/** The runs of {@link machine}, made on first use. */
function runsOf(machine: OlmMachine): Runs {
  const known = RUNS.get(machine);
  if (known !== undefined) {
    return known;
  }
  const made: Runs = { current: null, again: false, reported: new Set() };
  RUNS.set(machine, made);
  return made;
}

/** A fault of the machine, as a failure. */
function fault(error: unknown): OutgoingFailure {
  return { kind: 'machine', message: String(error) };
}

/** Tells the machine that {@link request} was answered with {@link body}; the failure when it would not take it. */
async function mark(
  machine: OlmMachine,
  request: OutgoingRequest,
  body: string,
): Promise<OutgoingFailure | null> {
  if (request.id === undefined) {
    return { kind: 'unsupported', message: `request without id, type ${String(request.type)}` };
  }
  try {
    await machine.markRequestAsSent(request.id, request.type, body);
    return null;
  } catch (error: unknown) {
    return fault(error);
  }
}

/** What went wrong with {@link request}, given how sending it ended; null when it went right and was marked. */
async function settle(
  machine: OlmMachine,
  request: OutgoingRequest,
  sent: Sent | null,
): Promise<OutgoingFailure | null> {
  if (sent === null) {
    return { kind: 'unsupported', message: `request type ${String(request.type)}` };
  }
  return sent.ok ? await mark(machine, request, sent.value.body) : sent.error;
}

/** A report that passes on only the first failure of each kind of {@link runs}. */
function reporterOf(runs: Runs, report: OutgoingReport): OutgoingReport {
  return (failure) => {
    if (!runs.reported.has(failure.kind)) {
      runs.reported.add(failure.kind);
      report(failure);
    }
  };
}

/** Everything {@link sendAll} works with. */
type Work = {
  readonly machine: OlmMachine;
  readonly session: MatrixSession;
  readonly fail: OutgoingReport;
};

/** Sends one request and marks it; a failure is reported and the request stays unmarked. */
async function sendOne(work: Work, request: OutgoingRequest): Promise<void> {
  const sent = await sendRequest(work.session, request);
  const failure = await settle(work.machine, request, sent);
  if (failure !== null) {
    work.fail(failure);
  }
}

/** A worker: takes requests off {@link queue} until it is empty. */
async function drain(queue: OutgoingRequest[], work: Work): Promise<void> {
  const next = queue.shift();
  if (next !== undefined) {
    await sendOne(work, next);
    await drain(queue, work);
  }
}

/** Sends {@link requests} with up to {@link CONCURRENCY} workers. */
async function sendAll(requests: readonly OutgoingRequest[], work: Work): Promise<void> {
  const queue = [...requests];
  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    await drain(queue, work);
  });
  await Promise.all(workers);
}

/** One run: asks the machine what is queued and sends it. */
async function runOnce(work: Work): Promise<void> {
  try {
    await sendAll(await work.machine.outgoingRequests(), work);
  } catch (error: unknown) {
    work.fail(fault(error));
  }
}

/**
 * Sends every request {@link machine} has queued to {@link session}'s
 * homeserver and marks each answered one as sent. Resolves once the run it
 * belongs to, and the follow-up run it may have asked for, are over. Never
 * rejects; {@link report} hears the first failure of each kind.
 */
export async function processOutgoing(
  machine: OlmMachine,
  session: MatrixSession,
  report: OutgoingReport,
): Promise<void> {
  const runs = runsOf(machine);
  if (runs.current !== null) {
    runs.again = true;
    await runs.current;
    return;
  }
  const fail = reporterOf(runs, report);
  const asked = (): boolean => runs.again;
  const loop = async (): Promise<void> => {
    try {
      do {
        runs.again = false;
        await runOnce({ machine, session, fail });
      } while (asked());
    } finally {
      runs.current = null;
    }
  };
  const running = loop();
  runs.current = running;
  await running;
}

/** The machine and the session {@link sendRequests} works for. */
type Target = { readonly machine: OlmMachine; readonly session: MatrixSession };

/**
 * Sends {@link requests} that a call of the machine handed back (verification
 * steps return the request to send instead of only queuing it) and marks each
 * answered one as sent. Failures are reported like those of
 * {@link processOutgoing}.
 */
export async function sendRequests(
  target: Target,
  requests: readonly OutgoingRequest[],
  report: OutgoingReport,
): Promise<void> {
  const fail = reporterOf(runsOf(target.machine), report);
  await sendAll(requests, { ...target, fail });
}
