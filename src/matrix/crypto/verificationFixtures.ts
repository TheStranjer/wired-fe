/**
 * Shared scaffolding of the verification tests (WFE-393): the module started
 * with a recording host over a fake machine that the owner of the machines
 * hands out, to-device events delivered the way the sync step publishes them,
 * and a way to wait for the next change of a session without waiting on time.
 * The test must mock `./machineOwner`.
 */
import { type Mock, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { publishToDeviceEvents } from './toDeviceEvents';
import {
  type VerificationHost,
  type VerificationSession,
  onSessionChange,
  startVerification,
} from './verification';

/** The account every verification test runs for. */
export const ACCOUNT = 'acct';

/** A host that records what it is asked to send; room events get the event id `$ev`. */
type RecordingHost = {
  readonly send: Mock<VerificationHost['send']>;
  readonly sendRoomEvent: Mock<VerificationHost['sendRoomEvent']>;
};

/** The started module and its host, over a fake machine. */
export type Desk<T> = T & {
  readonly host: RecordingHost;
  readonly stop: () => void;
};

/** Starts the module over {@link made}, whose `machine` the owner of the machines hands out for {@link ACCOUNT}. */
export function startDesk<T extends { readonly machine: unknown }>(made: T): Desk<T> {
  const host: RecordingHost = {
    send: vi.fn(async () => {
      await Promise.resolve();
    }),
    sendRoomEvent: vi.fn(async () => await Promise.resolve('$ev')),
  };
  vi.mocked(machineFor)
    .mockReset()
    .mockResolvedValue(made.machine as never);
  return { ...made, host, stop: startVerification(host) };
}

/** Resolves with the next session that appears or changes. */
export async function nextChange(): Promise<VerificationSession> {
  return await new Promise((resolve) => {
    const off = onSessionChange((session) => {
      off();
      resolve(session);
    });
  });
}

/** Publishes a to-device event of {@link type} from {@link sender}, as the sync step does. */
export function deliver(sender: string, type = 'm.key.verification.start'): void {
  const rawEvent = JSON.stringify({ type, sender, content: {} });
  publishToDeviceEvents(ACCOUNT, [{ rawEvent }] as never);
}
