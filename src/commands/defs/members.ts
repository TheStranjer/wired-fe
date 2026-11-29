/**
 * `/members` (WFE-379, decision 6, decision 13): who is in the Matrix room the
 * active window shows, as a `roomMembers` window of its own, grouped by power
 * and with the invited last. It works in a room window (or in the members
 * window of one, which it shows again) and refuses anywhere else. A trailing
 * `--in <placement>`, or a per-kind `openIn.roomMembers` setting, places the
 * window. The command exists only for an account whose instance has the
 * `matrix` capability (`requires`, decision 5).
 */

import { t } from '../../i18n/translate';
import { roomMembersOpen, roomOfWindow } from '../../state/roomMembersWindow';
import { activeWindow } from '../../windows/model';
import { placedRun } from '../openWindowRun';
import { OK, contextRun, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Open the members window of the room the active window is about, or say that it is about none. */
function handle(context: CommandContext): CommandOutcome {
  const room = roomOfWindow(activeWindow(context.windows));
  if (room === null) {
    return fail(t('commands.defs.members.not_in_room'));
  }
  context.dispatchWindows(roomMembersOpen(context.state, room));
  return OK;
}

/** The `/members` definition. */
export const command: CommandDefinition = {
  name: 'members',
  usage: '/members',
  get summary(): string {
    return t('commands.defs.members.summary');
  },
  requires: 'matrix',
  run: placedRun(contextRun(handle)),
};
