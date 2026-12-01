/**
 * The display name of a Matrix room (spec: "Calculating the display name for
 * a room"): `m.room.name`, then `m.room.canonical_alias`, then the heroes of
 * the summary, then "Empty room".
 */
import { type MatrixRoomState, stateContent, stateEvent, stringField } from './matrixRoom';
import { displayNames, memberCounts } from './matrixRoomMembers';
import { t } from '../i18n/translate';

/** The room's own name, else its canonical alias, when either is non-empty. */
function explicitName(room: MatrixRoomState): string | undefined {
  const name = stringField(stateContent(room, 'm.room.name'), 'name');
  const alias = stringField(stateContent(room, 'm.room.canonical_alias'), 'alias');
  return [name, alias].find((candidate) => candidate !== undefined && candidate !== '');
}

/** Every name of the list: "A", "A and B", "A, B and C". */
function listNames(names: readonly string[]): string {
  const [first = '', second = ''] = names;
  if (names.length < 3) {
    return names.length < 2 ? first : t('state.room_name_two', { first, second });
  }
  return t('state.room_name_many', {
    names: names.slice(0, -1).join(', '),
    last: names.slice(-1).join(''),
  });
}

/** The names, then how many others the room has: "A, B and 3 others". */
function namesAndOthers(names: readonly string[], others: number): string {
  return t('state.room_name_others', { names: names.join(', '), count: others });
}

/** The name of a room with no name or alias, composed from its heroes. */
function composedName(room: MatrixRoomState, me: string): string {
  const heroes = room.summary.heroes.filter((hero) => hero !== me);
  const names = displayNames(room, heroes);
  const { joined, invited } = memberCounts(room);
  const others = joined + invited - 1;
  if (names.length === 0) {
    return t('state.room_empty');
  }
  if (others < 1) {
    return t('state.room_empty_was', { names: listNames(names) });
  }
  return heroes.length >= others ? listNames(names) : namesAndOthers(names, others - heroes.length);
}

/** The name to show for {@link room} to the user {@link me}. */
export function roomName(room: MatrixRoomState, me: string): string {
  return explicitName(room) ?? composedName(room, me);
}

/** The name of the user who sent {@link me}'s invite: a display name from the stripped member event, else the localpart. */
function inviterName(room: MatrixRoomState, me: string): string | undefined {
  const inviter = stateEvent(room, 'm.room.member', me)?.sender;
  return inviter === undefined ? undefined : displayNames(room, [inviter])[0];
}

/**
 * The name to show for the invite {@link room} to the user {@link me}: its
 * name or alias, else the inviter (an invite has no heroes), else the usual
 * composed name.
 */
export function inviteName(room: MatrixRoomState, me: string): string {
  return explicitName(room) ?? inviterName(room, me) ?? composedName(room, me);
}
