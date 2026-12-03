/**
 * `/upgrade [version] [confirm]` (WFE-413, decision 6): replace the Matrix room
 * of the focused window with a new one of another room version (default: the
 * server's) and open the replacement. The old room gets a tombstone. It
 * cannot be undone, so the command first checks the power levels (a user who
 * may not send `m.room.tombstone` sends nothing), then says what it will do
 * and waits for the same line ending in `confirm`. `M_UNSUPPORTED_ROOM_VERSION`
 * and `M_FORBIDDEN` print one line of their own. It exists only for an account
 * whose instance has the `matrix` capability.
 */

import { type ApiError, describeApiError } from '../../api/errors';
import { getDefaultRoomVersion } from '../../api/matrix/roomVersions';
import { upgradeRoom } from '../../api/matrix/upgrade';
import { t } from '../../i18n/translate';
import { type Result, ok } from '../../lib/result';
import { roomAwaited } from '../../state/matrixPending';
import { sendRefusal } from '../../state/matrixRoomPower';
import { roomWindowOpen } from '../../state/roomsWindow';
import { placedRun } from '../openWindowRun';
import { OK, fail } from '../outcome';
import { describeRefusal, describeRoomFailure } from '../roomRefusal';
import { type RoomTarget, resolveRoomTarget } from '../roomTarget';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { confirmLine, parseUpgradeArgs } from '../upgradeArgs';

/** The state event type the upgrade sends into the old room. */
const TOMBSTONE_EVENT = 'm.room.tombstone';

/** The one line for a failed upgrade: an unsupported version has its own. */
function describeFailure(error: ApiError): string {
  return error.kind === 'matrix' && error.error.errcode === 'M_UNSUPPORTED_ROOM_VERSION'
    ? t('commands.room.unsupported_version', { message: error.error.message })
    : describeRoomFailure('upgrade', error);
}

/** {@link version}, or the room version the server of {@link target} uses by default. */
async function versionOf(
  target: RoomTarget,
  version: string | null,
): Promise<Result<string, ApiError>> {
  return version === null ? await getDefaultRoomVersion(target.session) : ok(version);
}

/** Upgrade the room of {@link target} to {@link version} (the server's default for null) and open the replacement. */
async function upgrade(
  target: RoomTarget,
  version: string | null,
  context: CommandContext,
): Promise<CommandOutcome> {
  const { session, roomId, accountKey } = target;
  const newVersion = await versionOf(target, version);
  if (!newVersion.ok) {
    return fail(describeApiError(newVersion.error));
  }
  const answer = await upgradeRoom(session, { roomId, newVersion: newVersion.value });
  if (!answer.ok) {
    return fail(describeFailure(answer.error));
  }
  context.dispatch(roomAwaited(accountKey, answer.value));
  context.dispatchWindows(roomWindowOpen(accountKey, answer.value, answer.value));
  return OK;
}

/** Check the power levels, then either ask for the confirmation or upgrade. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const parsed = parseUpgradeArgs(args, t('commands.defs.upgrade.usage'));
  if (!parsed.ok) {
    return fail(parsed.error);
  }
  const target = resolveRoomTarget(context);
  if (!target.ok) {
    return fail(target.error);
  }
  const { room, userId } = target.value;
  const refusal = sendRefusal(room.state, userId, { eventType: TOMBSTONE_EVENT, isState: true });
  if (refusal !== null) {
    return fail(describeRefusal('upgrade', refusal, ''));
  }
  const { version, confirmed } = parsed.value;
  if (!confirmed) {
    context.print(t('commands.defs.upgrade.confirm', { line: confirmLine(version) }), 'warn');
    return OK;
  }
  return await upgrade(target.value, version, context);
}

/** The `/upgrade` definition. */
export const command: CommandDefinition = {
  name: 'upgrade',
  get usage(): string {
    return t('commands.defs.upgrade.usage');
  },
  get summary(): string {
    return t('commands.defs.upgrade.summary');
  },
  requires: 'matrix',
  run: placedRun(handle),
};
